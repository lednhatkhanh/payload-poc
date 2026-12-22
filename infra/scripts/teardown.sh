#!/usr/bin/env bash
set -euo pipefail

# Teardown for the Payload POC on Google Cloud Run + GCS + Secret Manager.
# Note: The Neon PostgreSQL project is managed separately in Neon.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
TF_DIR="${REPO_ROOT}/infra/terraform"
AUTO_APPROVE=false

for arg in "$@"; do
  case "${arg}" in
    -y|--yes|--auto-approve)
      AUTO_APPROVE=true
      ;;
    -h|--help)
      echo "Usage: $0 [-y|--yes|--auto-approve]"
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: ${arg}" >&2
      exit 2
      ;;
  esac
done

if [ -d /opt/homebrew/share/google-cloud-sdk/bin ]; then
  export PATH="/opt/homebrew/share/google-cloud-sdk/bin:${PATH}"
fi

for cmd in terraform gcloud; do
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "ERROR: Required command '${cmd}' is not installed." >&2
    exit 1
  fi
done

PROJECT_ID=""
REGION=""

if [ -f "${TF_DIR}/terraform.tfstate" ]; then
  PROJECT_ID="$(terraform -chdir="${TF_DIR}" output -raw project_id 2>/dev/null || true)"
  REGION="$(terraform -chdir="${TF_DIR}" output -raw region 2>/dev/null || true)"
fi

echo "==> Destroying GCP infrastructure with Terraform"
if [ "${AUTO_APPROVE}" = "true" ]; then
  terraform -chdir="${TF_DIR}" destroy -auto-approve
else
  terraform -chdir="${TF_DIR}" destroy
fi

if [ -n "${PROJECT_ID}" ] && [ -n "${REGION}" ]; then
  echo "==> Post-teardown check (project: ${PROJECT_ID}, region: ${REGION})"
  echo "Remaining Cloud Run services:"
  gcloud run services list --project="${PROJECT_ID}" --region="${REGION}" --limit=20 --format="table(metadata.name,status.url)" --quiet 2>/dev/null || true
  echo "Remaining Artifact Registry repositories:"
  gcloud artifacts repositories list --project="${PROJECT_ID}" --location="${REGION}" --limit=20 --format="table(name,format)" --quiet 2>/dev/null || true
  echo "Remaining Secret Manager secrets:"
  gcloud secrets list --project="${PROJECT_ID}" --limit=20 --format="table(name)" --quiet 2>/dev/null || true
fi

echo "==> Teardown complete. Remember to delete the Neon project separately if no longer needed."
