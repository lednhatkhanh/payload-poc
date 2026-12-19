#!/usr/bin/env bash
set -euo pipefail

# Two-phase zero-residual teardown for the Payload POC on GCP:
#   Phase 1: Delete Kubernetes Gateway/HTTPRoute/Ingress/LoadBalancer/PVC/Namespace
#            and wait until GCP forwarding rules and disks are released.
#   Phase 2: Run `terraform destroy` on infra/terraform to remove GKE, Cloud SQL,
#            GCS, Artifact Registry, IAM, and VPC with zero orphaned resources.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
TF_DIR="${REPO_ROOT}/infra/terraform"
NAMESPACE="${K8S_NAMESPACE:-payload-poc}"
SSL_CERT_NAME="${SSL_CERT_NAME:-payload-poc-ssl-cert}"
WAIT_TIMEOUT_SECONDS="${WAIT_TIMEOUT_SECONDS:-300}"
POLL_INTERVAL_SECONDS=10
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

for cmd in terraform gcloud kubectl; do
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "ERROR: Required command '${cmd}' is not installed." >&2
    exit 1
  fi
done

PROJECT_ID=""
REGION=""
CLUSTER_NAME=""
NETWORK_NAME=""

if [ -f "${TF_DIR}/terraform.tfstate" ]; then
  REGION="$(terraform -chdir="${TF_DIR}" output -raw gke_region 2>/dev/null || true)"
  CLUSTER_NAME="$(terraform -chdir="${TF_DIR}" output -raw gke_cluster_name 2>/dev/null || true)"
  NETWORK_NAME="$(terraform -chdir="${TF_DIR}" output -raw network_name 2>/dev/null || true)"
  WORKLOAD_POOL="$(terraform -chdir="${TF_DIR}" output -raw gke_workload_pool 2>/dev/null || true)"
  PROJECT_ID="${WORKLOAD_POOL%.svc.id.goog}"
fi

echo "==> Phase 1: Delete Kubernetes externally backed resources & namespace (${NAMESPACE})"
if [ -n "${PROJECT_ID}" ] && [ -n "${REGION}" ] && [ -n "${CLUSTER_NAME}" ]; then
  if gcloud container clusters describe "${CLUSTER_NAME}" --region "${REGION}" --project "${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud container clusters get-credentials "${CLUSTER_NAME}" \
      --region "${REGION}" \
      --project "${PROJECT_ID}"

    if kubectl get namespace "${NAMESPACE}" >/dev/null 2>&1; then
      echo "Deleting HTTPRoutes, Gateways, and Ingresses..."
      kubectl delete httproute --all --namespace "${NAMESPACE}" --ignore-not-found --wait=true || true
      kubectl delete gateway --all --namespace "${NAMESPACE}" --ignore-not-found --wait=true || true
      kubectl delete ingress --all --namespace "${NAMESPACE}" --ignore-not-found --wait=true || true

      echo "Deleting LoadBalancer Services..."
      LB_SERVICES="$(kubectl get service --namespace "${NAMESPACE}" -o jsonpath='{range .items[?(@.spec.type=="LoadBalancer")]}{.metadata.name}{"\n"}{end}' || true)"
      if [ -n "${LB_SERVICES}" ]; then
        while IFS= read -r svc; do
          if [ -n "${svc}" ]; then
            kubectl delete service "${svc}" --namespace "${NAMESPACE}" --ignore-not-found --wait=true || true
          fi
        done <<< "${LB_SERVICES}"
      fi

      echo "Deleting PersistentVolumeClaims..."
      kubectl delete pvc --all --namespace "${NAMESPACE}" --ignore-not-found --wait=true || true

      echo "Deleting namespace ${NAMESPACE}..."
      kubectl delete namespace "${NAMESPACE}" --ignore-not-found --wait=true || true
    else
      echo "Namespace ${NAMESPACE} does not exist; skipping kubectl deletes."
    fi
  else
    echo "GKE cluster ${CLUSTER_NAME} not found; skipping Phase 1 kubectl deletes."
  fi
else
  echo "Terraform outputs unavailable; skipping Phase 1 kubectl deletes."
fi

if [ -n "${PROJECT_ID}" ] && [ -n "${NETWORK_NAME}" ]; then
  echo "==> Verifying GCP forwarding rules and disks are released (timeout: ${WAIT_TIMEOUT_SECONDS}s)"
  ELAPSED=0
  while [ "${ELAPSED}" -lt "${WAIT_TIMEOUT_SECONDS}" ]; do
    FWD_RULES="$(gcloud compute forwarding-rules list \
      --project "${PROJECT_ID}" \
      --filter="network~/${NETWORK_NAME}$ OR description~${NAMESPACE}" \
      --format="value(name)" 2>/dev/null || true)"

    DISK_COUNT="$(gcloud compute disks list \
      --project "${PROJECT_ID}" \
      --filter="description~${NAMESPACE} OR users~${CLUSTER_NAME}" \
      --format="value(name)" 2>/dev/null || true)"

    if [ -z "${FWD_RULES}" ] && [ -z "${DISK_COUNT}" ]; then
      echo "All matching GCP forwarding rules and disks are released."
      break
    fi

    echo "Waiting for release (${ELAPSED}s/${WAIT_TIMEOUT_SECONDS}s) - forwarding rules: [${FWD_RULES:-none}], disks: [${DISK_COUNT:-none}]"
    sleep "${POLL_INTERVAL_SECONDS}"
    ELAPSED=$((ELAPSED + POLL_INTERVAL_SECONDS))
  done

  if [ "${ELAPSED}" -ge "${WAIT_TIMEOUT_SECONDS}" ]; then
    echo "ERROR: Timed out waiting for GCP forwarding rules or disks to release." >&2
    echo "Inspect remaining resources before running terraform destroy so VPC deletion does not fail." >&2
    exit 1
  fi
fi

if [ -n "${PROJECT_ID}" ]; then
  echo "==> Deleting Google-managed SSL certificate '${SSL_CERT_NAME}' (if present)"
  gcloud compute ssl-certificates delete "${SSL_CERT_NAME}" --global --project "${PROJECT_ID}" --quiet || true
fi

echo "==> Phase 2: Destroy GCP infrastructure with Terraform"
if [ "${AUTO_APPROVE}" = "true" ]; then
  terraform -chdir="${TF_DIR}" destroy -auto-approve
else
  terraform -chdir="${TF_DIR}" destroy
fi

if [ -n "${PROJECT_ID}" ]; then
  echo "==> Post-teardown check (project: ${PROJECT_ID})"
  echo "Remaining forwarding rules:"
  gcloud compute forwarding-rules list --project "${PROJECT_ID}" --format="table(name,region,IPAddress)" 2>/dev/null || true
  echo "Remaining GKE clusters:"
  gcloud container clusters list --project "${PROJECT_ID}" --format="table(name,location,status)" 2>/dev/null || true
  echo "Remaining Cloud SQL instances:"
  gcloud sql instances list --project "${PROJECT_ID}" --format="table(name,region,state)" 2>/dev/null || true
fi

echo "==> Teardown complete."
