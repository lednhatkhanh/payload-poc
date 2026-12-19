# GCP Infrastructure (Terraform)

Modular Terraform configuration for deploying the Payload CMS shipping portal POC to GCP and tearing it down cleanly to **$0.00/mo**.

## Architecture

- **`modules/network`** — Custom VPC + subnet with `private_ip_google_access = true` and secondary IP ranges for GKE pods/services. Intentionally omits Cloud NAT (avoids idle NAT fees) and Private Service Access / VPC peering (avoids the Cloud SQL producer-retention teardown trap).
- **`modules/artifact-registry`** — Regional Docker repository for `cms` and `web` container images (with cleanup policies).
- **`modules/storage`** — GCS media bucket with `uniform_bucket_level_access = true`, `soft_delete_policy { retention_duration_seconds = 0 }`, `force_destroy = true`, CORS, and optional public object read (`roles/storage.objectViewer` for `allUsers`).
- **`modules/cloud-sql`** — Cloud SQL for PostgreSQL (`POSTGRES_17`, `edition = "ENTERPRISE"` for shared-core tiers), randomized instance name suffix, Public IP with empty `authorized_networks`, `connector_enforcement = "REQUIRED"`, `ssl_mode = "ENCRYPTED_ONLY"`, `deletion_protection = false`, `deletion_protection_enabled = false`, `retain_backups_on_delete = false`, backups disabled, and `deletion_policy = "ABANDON"` on SQL database/user.
- **`modules/gke`** — GKE Autopilot cluster (`deletion_protection = false`) using GCP's free-tier cluster management credit, default Workload Identity Federation (`<project>.svc.id.goog`), and Gateway API (`CHANNEL_STANDARD`).
- **`modules/iam`** — Dedicated Google Service Account for `apps/cms` bound to Kubernetes ServiceAccount `payload-cms` (namespace `payload-poc`) via Workload Identity, with `roles/cloudsql.client` and bucket-scoped `roles/storage.objectAdmin`.

Kubernetes manifests live separately under [`infra/k8s/`](../k8s/) so the GKE cluster lifecycle is decoupled from in-cluster resources.

## Local State

This POC intentionally uses **local Terraform state** (`infra/terraform/terraform.tfstate`, gitignored) so no remote GCS state bucket lingers after `terraform destroy`.

## Quick Start

1. Copy and edit variables:
   ```bash
   cp infra/terraform/terraform.tfvars.example infra/terraform/terraform.tfvars
   ```
2. Validate locally:
   ```bash
   terraform fmt -check -recursive infra/terraform
   terraform -chdir=infra/terraform init -backend=false
   terraform -chdir=infra/terraform validate
   ```
3. Deploy infrastructure, container images, and K8s manifests:
   ```bash
   ./infra/scripts/deploy.sh
   ```

## Two-Phase Zero-Residual Teardown

Always delete externally backed Kubernetes resources **before** running `terraform destroy` so GKE does not leave orphaned Load Balancers (`~$18.25/mo`), forwarding rules, or persistent disks that block VPC deletion:

```bash
./infra/scripts/teardown.sh
```

1. **Phase 1:** Deletes `HTTPRoute`, `Gateway`, `Ingress`, `LoadBalancer` `Service`, `PersistentVolumeClaim`, and the `payload-poc` namespace, then polls GCP until matching forwarding rules and disks are gone.
2. **Phase 2:** Runs `terraform -chdir=infra/terraform destroy` to delete GKE, Cloud SQL, GCS, Artifact Registry, IAM, and VPC, then prints a post-teardown resource check.
