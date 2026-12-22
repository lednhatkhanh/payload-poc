# GCP Infrastructure (Terraform)

Modular Terraform configuration for deploying the Payload CMS shipping portal POC to **Google Cloud Run** backed by **Neon PostgreSQL**, **Google Cloud Storage**, and **Secret Manager** with **$0.00/mo idle cost**.

## Architecture

- **`modules/artifact-registry`** — Regional Docker repository for `cms` and `web` container images (with cleanup policies).
- **`modules/storage`** — GCS media bucket with `uniform_bucket_level_access = true`, `soft_delete_policy { retention_duration_seconds = 0 }`, `force_destroy = true`, CORS (Cloud Run origins appended automatically), and optional public object read (`roles/storage.objectViewer` for `allUsers`).
- **`modules/iam`** — Dedicated Google Service Accounts for Cloud Run `cms` (bucket-scoped `roles/storage.objectAdmin`) and `web`.
- **`modules/secrets`** — Secret Manager secret shells (no secret values stored in Terraform state) for `DATABASE_URL` (Neon), `PAYLOAD_SECRET`, `DRAFT_PREVIEW_SECRET`, and `REVALIDATION_SECRET`, with least-privilege `roles/secretmanager.secretAccessor` bindings.
- **`modules/cloud-run`** — Serverless Cloud Run v2 services (`cms` on `:3001`, `web` on `:3000`) with scale-to-zero (`min_instance_count = 0`), default `*.run.app` HTTPS URLs, Secret Manager env injection, startup/liveness probes against `/api/health`, and optional public `roles/run.invoker`.

The PostgreSQL database is hosted externally on **Neon** (serverless Postgres with scale-to-zero) and is managed outside this Terraform stack.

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
3. Deploy base infra, populate Secret Manager, build/push images, migrate & seed Neon + GCS, and deploy Cloud Run services:
   ```bash
   DATABASE_URL="postgresql://...-pooler.../neondb?sslmode=verify-full" \
   DATABASE_URL_UNPOOLED="postgresql://.../neondb?sslmode=verify-full" \
   ./infra/scripts/deploy.sh
   ```

## Teardown

Destroy Cloud Run services, Artifact Registry, GCS bucket, IAM service accounts, and Secret Manager secrets:

```bash
./infra/scripts/teardown.sh
```

The Neon database project is managed separately in the Neon Console or via the Neon API.
