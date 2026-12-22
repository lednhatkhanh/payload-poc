#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
TF_DIR="${REPO_ROOT}/infra/terraform"
IMAGE_TAG="${IMAGE_TAG:-$(git -C "${REPO_ROOT}" rev-parse --short HEAD)}"
IMAGE_PLATFORM="${IMAGE_PLATFORM:-linux/amd64}"
AUTO_APPROVE="${AUTO_APPROVE:-false}"
FORCE_ROTATE_SECRETS="${FORCE_ROTATE_SECRETS:-false}"
UPDATE_DATABASE_URL="${UPDATE_DATABASE_URL:-false}"
SKIP_SEED="${SKIP_SEED:-false}"

if [ -d /opt/homebrew/share/google-cloud-sdk/bin ]; then
  export PATH="/opt/homebrew/share/google-cloud-sdk/bin:${PATH}"
fi

for cmd in terraform gcloud docker openssl pnpm curl; do
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "ERROR: Required command '${cmd}' is not installed." >&2
    exit 1
  fi
done

tf_apply() {
  if [ "${AUTO_APPROVE}" = "true" ]; then
    terraform -chdir="${TF_DIR}" apply -auto-approve "$@"
  else
    terraform -chdir="${TF_DIR}" apply "$@"
  fi
}

ensure_secret_version() {
  local secret_id="$1"
  local secret_value="$2"
  local force="$3"

  local existing
  existing="$(gcloud secrets versions list "${secret_id}" \
    --project="${PROJECT_ID}" \
    --filter="state=ENABLED" \
    --limit=1 \
    --format="value(name)" \
    --quiet 2>/dev/null || true)"

  if [ -n "${existing}" ] && [ "${force}" != "true" ]; then
    echo "Secret '${secret_id}' already has an enabled version; preserving."
    return 0
  fi

  if [ -z "${secret_value}" ]; then
    echo "ERROR: Secret '${secret_id}' has no enabled version and no value was provided." >&2
    exit 1
  fi

  printf '%s' "${secret_value}" | gcloud secrets versions add "${secret_id}" \
    --data-file=- \
    --project="${PROJECT_ID}" \
    --quiet >/dev/null
  echo "Added new version to secret '${secret_id}'."
}

echo "==> Step 1: Bootstrap base GCP infrastructure with Terraform"
terraform -chdir="${TF_DIR}" init
tf_apply -var="deploy_services=false"

PROJECT_ID="$(terraform -chdir="${TF_DIR}" output -raw project_id)"
REGION="$(terraform -chdir="${TF_DIR}" output -raw region)"
AR_URL="$(terraform -chdir="${TF_DIR}" output -raw artifact_registry_repository_url)"
GCS_BUCKET="$(terraform -chdir="${TF_DIR}" output -raw gcs_bucket_name)"
GCS_PUBLIC_BASE_URL="$(terraform -chdir="${TF_DIR}" output -raw gcs_public_base_url)"
CMS_DETERMINISTIC_URL="$(terraform -chdir="${TF_DIR}" output -raw cms_deterministic_url)"
WEB_DETERMINISTIC_URL="$(terraform -chdir="${TF_DIR}" output -raw web_deterministic_url)"
CMS_PUBLIC_URL="$(terraform -chdir="${TF_DIR}" output -raw cms_public_url)"
WEB_PUBLIC_URL="$(terraform -chdir="${TF_DIR}" output -raw web_public_url)"
DB_URL_SECRET_ID="$(terraform -chdir="${TF_DIR}" output -raw database_url_secret_id)"
PAYLOAD_SECRET_ID="$(terraform -chdir="${TF_DIR}" output -raw payload_secret_id)"
DRAFT_PREVIEW_SECRET_ID="$(terraform -chdir="${TF_DIR}" output -raw draft_preview_secret_id)"
REVALIDATION_SECRET_ID="$(terraform -chdir="${TF_DIR}" output -raw revalidation_secret_id)"

REGISTRY_HOST="${REGION}-docker.pkg.dev"
CMS_IMAGE="${AR_URL}/cms:${IMAGE_TAG}"
WEB_IMAGE="${AR_URL}/web:${IMAGE_TAG}"

echo "==> Step 2: Ensure Secret Manager secret versions"
ensure_secret_version "${DB_URL_SECRET_ID}" "${DATABASE_URL:-}" "${UPDATE_DATABASE_URL}"
ensure_secret_version "${PAYLOAD_SECRET_ID}" "${PAYLOAD_SECRET:-$(openssl rand -hex 32)}" "${FORCE_ROTATE_SECRETS}"
ensure_secret_version "${DRAFT_PREVIEW_SECRET_ID}" "${DRAFT_PREVIEW_SECRET:-$(openssl rand -hex 32)}" "${FORCE_ROTATE_SECRETS}"
ensure_secret_version "${REVALIDATION_SECRET_ID}" "${REVALIDATION_SECRET:-$(openssl rand -hex 32)}" "${FORCE_ROTATE_SECRETS}"

echo "==> Step 3: Build and push container images (${IMAGE_PLATFORM})"
gcloud auth configure-docker "${REGISTRY_HOST}" --quiet

docker buildx build \
  --platform "${IMAGE_PLATFORM}" \
  -f "${REPO_ROOT}/apps/cms/Dockerfile" \
  -t "${CMS_IMAGE}" \
  --push \
  "${REPO_ROOT}"

docker buildx build \
  --platform "${IMAGE_PLATFORM}" \
  --build-arg "NEXT_PUBLIC_CMS_URL=${CMS_PUBLIC_URL}" \
  -f "${REPO_ROOT}/apps/web/Dockerfile" \
  -t "${WEB_IMAGE}" \
  --push \
  "${REPO_ROOT}"

if [ "${SKIP_SEED}" != "true" ] && [ -n "${DATABASE_URL:-}" ]; then
  echo "==> Step 4: Run database migrations and seed demo data to Neon + GCS"
  MIGRATE_DB_URL="${DATABASE_URL_UNPOOLED:-${DATABASE_URL}}"

  NODE_ENV=production \
    DATABASE_URL="${MIGRATE_DB_URL}" \
    pnpm --filter cms migrate

  NODE_ENV=production \
    DATABASE_URL="${DATABASE_URL}" \
    GCS_BUCKET="${GCS_BUCKET}" \
    GCS_PROJECT_ID="${PROJECT_ID}" \
    GCS_PUBLIC_BASE_URL="${GCS_PUBLIC_BASE_URL}" \
    GOOGLE_CLOUD_QUOTA_PROJECT="${PROJECT_ID}" \
    pnpm --filter cms seed
else
  echo "==> Step 4: Skipping migrations and seed (SKIP_SEED=${SKIP_SEED})"
fi

echo "==> Step 5: Deploy Cloud Run services with Terraform"
tf_apply \
  -var="deploy_services=true" \
  -var="cms_image=${CMS_IMAGE}" \
  -var="web_image=${WEB_IMAGE}"

CMS_URL="$(terraform -chdir="${TF_DIR}" output -raw cms_service_url)"
WEB_URL="$(terraform -chdir="${TF_DIR}" output -raw web_service_url)"

HAS_CUSTOM_CMS_URL=false
HAS_CUSTOM_WEB_URL=false
if [ "${CMS_PUBLIC_URL}" != "${CMS_DETERMINISTIC_URL}" ]; then
  HAS_CUSTOM_CMS_URL=true
fi
if [ "${WEB_PUBLIC_URL}" != "${WEB_DETERMINISTIC_URL}" ]; then
  HAS_CUSTOM_WEB_URL=true
fi

EFFECTIVE_CMS_URL="${CMS_PUBLIC_URL}"
EFFECTIVE_WEB_URL="${WEB_PUBLIC_URL}"
RECONCILE_VARS=()

if [ "${HAS_CUSTOM_CMS_URL}" = "false" ] && [ "${CMS_URL}" != "${CMS_DETERMINISTIC_URL}" ]; then
  EFFECTIVE_CMS_URL="${CMS_URL}"
  RECONCILE_VARS+=(-var="cms_url=${CMS_URL}")
fi

if [ "${HAS_CUSTOM_WEB_URL}" = "false" ] && [ "${WEB_URL}" != "${WEB_DETERMINISTIC_URL}" ]; then
  EFFECTIVE_WEB_URL="${WEB_URL}"
  RECONCILE_VARS+=(-var="web_url=${WEB_URL}")
fi

if [ "${#RECONCILE_VARS[@]}" -gt 0 ]; then
  echo "==> Reconciling Cloud Run URLs with live service URIs"
  if [ "${HAS_CUSTOM_CMS_URL}" = "false" ] && [ "${CMS_URL}" != "${CMS_DETERMINISTIC_URL}" ]; then
    docker buildx build \
      --platform "${IMAGE_PLATFORM}" \
      --build-arg "NEXT_PUBLIC_CMS_URL=${CMS_URL}" \
      -f "${REPO_ROOT}/apps/web/Dockerfile" \
      -t "${WEB_IMAGE}" \
      --push \
      "${REPO_ROOT}"
  fi

  tf_apply \
    -var="deploy_services=true" \
    -var="cms_image=${CMS_IMAGE}" \
    -var="web_image=${WEB_IMAGE}" \
    "${RECONCILE_VARS[@]}"
fi

echo "==> Step 6: Verify Cloud Run health endpoints"
curl -fsS "${EFFECTIVE_CMS_URL}/api/health"
echo ""
curl -fsS "${EFFECTIVE_WEB_URL}/api/health"
echo ""

echo "==> Deployment complete"
echo "Storefront URL: ${EFFECTIVE_WEB_URL}/en"
echo "CMS Admin URL:  ${EFFECTIVE_CMS_URL}/admin"
echo "GCS Media URL:  ${GCS_PUBLIC_BASE_URL}"
