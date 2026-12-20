#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
TF_DIR="${REPO_ROOT}/infra/terraform"
K8S_DIR="${REPO_ROOT}/infra/k8s"
IMAGE_TAG="${IMAGE_TAG:-$(git -C "${REPO_ROOT}" rev-parse --short HEAD)}"
IMAGE_PLATFORM="${IMAGE_PLATFORM:-linux/amd64}"
AUTO_APPROVE="${AUTO_APPROVE:-false}"

if [ -d /opt/homebrew/share/google-cloud-sdk/bin ]; then
  export PATH="/opt/homebrew/share/google-cloud-sdk/bin:${PATH}"
fi

for cmd in terraform gcloud docker kubectl openssl sed; do
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "ERROR: Required command '${cmd}' is not installed." >&2
    exit 1
  fi
done

echo "==> Step 1: Provision GCP infrastructure with Terraform"
terraform -chdir="${TF_DIR}" init
if [ "${AUTO_APPROVE}" = "true" ]; then
  terraform -chdir="${TF_DIR}" apply -auto-approve
else
  terraform -chdir="${TF_DIR}" apply
fi

PROJECT_ID="$(terraform -chdir="${TF_DIR}" output -raw gke_workload_pool | sed 's/\.svc\.id\.goog$//')"
REGION="$(terraform -chdir="${TF_DIR}" output -raw gke_region)"
CLUSTER_NAME="$(terraform -chdir="${TF_DIR}" output -raw gke_cluster_name)"
AR_URL="$(terraform -chdir="${TF_DIR}" output -raw artifact_registry_repository_url)"
SQL_CONN="$(terraform -chdir="${TF_DIR}" output -raw cloud_sql_connection_name)"
DB_NAME="$(terraform -chdir="${TF_DIR}" output -raw cloud_sql_database_name)"
DB_USER="$(terraform -chdir="${TF_DIR}" output -raw cloud_sql_database_user)"
DB_PASS="$(terraform -chdir="${TF_DIR}" output -raw cloud_sql_database_password)"
GCS_BUCKET="$(terraform -chdir="${TF_DIR}" output -raw gcs_bucket_name)"
GCS_PUBLIC_BASE_URL="$(terraform -chdir="${TF_DIR}" output -raw gcs_public_base_url)"
CMS_SA_EMAIL="$(terraform -chdir="${TF_DIR}" output -raw cms_service_account_email)"

REGISTRY_HOST="${REGION}-docker.pkg.dev"
CMS_IMAGE="${AR_URL}/cms:${IMAGE_TAG}"
WEB_IMAGE="${AR_URL}/web:${IMAGE_TAG}"

echo "==> Step 2: Build and push container images (${IMAGE_PLATFORM})"
gcloud auth configure-docker "${REGISTRY_HOST}" --quiet

docker buildx build \
  --platform "${IMAGE_PLATFORM}" \
  -f "${REPO_ROOT}/apps/cms/Dockerfile" \
  -t "${CMS_IMAGE}" \
  --push \
  "${REPO_ROOT}"

WEB_HOST="${WEB_HOST:-REPLACE_WITH_WEB_HOST}"
CMS_HOST="${CMS_HOST:-REPLACE_WITH_CMS_HOST}"
SSL_CERT_NAME="${SSL_CERT_NAME:-payload-poc-ssl-cert}"

docker buildx build \
  --platform "${IMAGE_PLATFORM}" \
  --build-arg "NEXT_PUBLIC_CMS_URL=https://${CMS_HOST}" \
  -f "${REPO_ROOT}/apps/web/Dockerfile" \
  -t "${WEB_IMAGE}" \
  --push \
  "${REPO_ROOT}"

echo "==> Step 3: Fetch GKE Autopilot credentials"
gcloud container clusters get-credentials "${CLUSTER_NAME}" \
  --region "${REGION}" \
  --project "${PROJECT_ID}"

NAMESPACE="payload-poc"
TMP_K8S="$(mktemp -d)"
trap 'rm -rf "${TMP_K8S}"' EXIT
cp -R "${K8S_DIR}/." "${TMP_K8S}/"

# Replace placeholders in temporary copy so tracked manifests stay clean.
sed -i.bak \
  -e "s|REPLACE_WITH_CMS_SA_EMAIL|${CMS_SA_EMAIL}|g" \
  "${TMP_K8S}/serviceaccount.yaml"

sed -i.bak \
  -e "s|REPLACE_WITH_CLOUD_SQL_CONNECTION_NAME|${SQL_CONN}|g" \
  -e "s|REPLACE_WITH_GCS_BUCKET_NAME|${GCS_BUCKET}|g" \
  -e "s|REPLACE_WITH_GCP_PROJECT_ID|${PROJECT_ID}|g" \
  -e "s|REPLACE_WITH_WEB_HOST|${WEB_HOST}|g" \
  -e "s|REPLACE_WITH_CMS_HOST|${CMS_HOST}|g" \
  "${TMP_K8S}/configmap.yaml"

sed -i.bak \
  -e "s|REPLACE_WITH_SSL_CERT_NAME|${SSL_CERT_NAME}|g" \
  "${TMP_K8S}/gateway.yaml"

sed -i.bak \
  -e "s|REPLACE_WITH_WEB_HOST|${WEB_HOST}|g" \
  -e "s|REPLACE_WITH_CMS_HOST|${CMS_HOST}|g" \
  "${TMP_K8S}/httproutes.yaml"

sed -i.bak \
  -e "s|REPLACE_WITH_ARTIFACT_REGISTRY_URL/cms:latest|${CMS_IMAGE}|g" \
  "${TMP_K8S}/cms-deployment.yaml"

sed -i.bak \
  -e "s|REPLACE_WITH_ARTIFACT_REGISTRY_URL/web:latest|${WEB_IMAGE}|g" \
  "${TMP_K8S}/web-deployment.yaml"

rm -f "${TMP_K8S}"/*.bak

echo "==> Step 4: Ensure namespace and application secrets"
kubectl apply -f "${TMP_K8S}/namespace.yaml"

if [ "${FORCE_ROTATE_SECRETS:-false}" != "true" ] && kubectl get secret payload-secrets --namespace "${NAMESPACE}" >/dev/null 2>&1; then
  echo "Secret 'payload-secrets' already exists in namespace '${NAMESPACE}'; preserving existing values (set FORCE_ROTATE_SECRETS=true to overwrite)."
else
  PAYLOAD_SECRET_VALUE="${PAYLOAD_SECRET:-$(openssl rand -hex 32)}"
  DRAFT_PREVIEW_SECRET_VALUE="${DRAFT_PREVIEW_SECRET:-$(openssl rand -hex 32)}"
  REVALIDATION_SECRET_VALUE="${REVALIDATION_SECRET:-$(openssl rand -hex 32)}"
  DATABASE_URL_VALUE="postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:5432/${DB_NAME}"

  kubectl create secret generic payload-secrets \
    --namespace "${NAMESPACE}" \
    --from-literal="DATABASE_URL=${DATABASE_URL_VALUE}" \
    --from-literal="PAYLOAD_SECRET=${PAYLOAD_SECRET_VALUE}" \
    --from-literal="DRAFT_PREVIEW_SECRET=${DRAFT_PREVIEW_SECRET_VALUE}" \
    --from-literal="REVALIDATION_SECRET=${REVALIDATION_SECRET_VALUE}" \
    --dry-run=client -o yaml | kubectl apply -f -

  unset DATABASE_URL_VALUE PAYLOAD_SECRET_VALUE DRAFT_PREVIEW_SECRET_VALUE REVALIDATION_SECRET_VALUE
fi
unset DB_PASS

if [ "${WEB_HOST}" != "REPLACE_WITH_WEB_HOST" ] && [ "${CMS_HOST}" != "REPLACE_WITH_CMS_HOST" ]; then
  if ! gcloud compute ssl-certificates describe "${SSL_CERT_NAME}" --global --project="${PROJECT_ID}" >/dev/null 2>&1; then
    echo "==> Creating Google-managed SSL certificate '${SSL_CERT_NAME}' for ${CMS_HOST}, ${WEB_HOST}"
    gcloud compute ssl-certificates create "${SSL_CERT_NAME}" \
      --domains="${CMS_HOST},${WEB_HOST}" \
      --global \
      --project="${PROJECT_ID}" \
      --quiet
  fi
fi

echo "==> Step 5: Apply Kubernetes manifests"
kubectl apply -k "${TMP_K8S}"

echo "==> Step 6: Wait for rollouts"
kubectl rollout status deployment/cms --namespace "${NAMESPACE}" --timeout=600s
kubectl rollout status deployment/web --namespace "${NAMESPACE}" --timeout=300s

echo "==> Deployment complete"
echo "Gateway status:"
kubectl get gateway payload-gateway --namespace "${NAMESPACE}" -o wide || true
echo ""
echo "Once the Gateway has an external IP (or after wiring custom domains), update"
echo "WEB_URL and NEXT_PUBLIC_CMS_URL in ConfigMap payload-config and restart deployments."
echo "GCS media base URL: ${GCS_PUBLIC_BASE_URL}"
