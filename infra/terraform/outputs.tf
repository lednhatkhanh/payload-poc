output "artifact_registry_repository_url" {
  description = "Docker image repository base URL for CMS and Web container images."
  value       = module.artifact_registry.repository_url
}

output "cms_deterministic_url" {
  description = "Deterministic default Cloud Run HTTPS URL for the CMS service."
  value       = local.cms_deterministic_url
}

output "cms_public_url" {
  description = "Effective public CMS HTTPS URL (custom domain override or deterministic Cloud Run URL)."
  value       = local.cms_public_url
}

output "cms_service_account_email" {
  description = "Google Service Account email attached to the CMS Cloud Run service."
  value       = module.iam.cms_service_account_email
}

output "cms_service_name" {
  description = "Deployed Payload CMS Cloud Run service name."
  value       = try(module.cloud_run[0].cms_service_name, "")
}

output "cms_service_url" {
  description = "Deployed Payload CMS Cloud Run HTTPS URL."
  value       = try(module.cloud_run[0].cms_service_url, "")
}

output "database_url_secret_id" {
  description = "Secret Manager secret ID storing the Neon PostgreSQL connection string."
  value       = module.secrets.database_url_secret_id
}

output "draft_preview_secret_id" {
  description = "Secret Manager secret ID storing the shared Live Preview secret."
  value       = module.secrets.draft_preview_secret_id
}

output "gcs_bucket_name" {
  description = "GCS media bucket name."
  value       = module.storage.bucket_name
}

output "gcs_public_base_url" {
  description = "Base HTTPS URL for publicly readable media objects in GCS."
  value       = module.storage.public_base_url
}

output "payload_secret_id" {
  description = "Secret Manager secret ID storing the Payload CMS encryption secret."
  value       = module.secrets.payload_secret_id
}

output "project_id" {
  description = "Target GCP project ID."
  value       = var.project_id
}

output "region" {
  description = "Primary GCP region."
  value       = var.region
}

output "revalidation_secret_id" {
  description = "Secret Manager secret ID storing the shared HMAC revalidation secret."
  value       = module.secrets.revalidation_secret_id
}

output "web_deterministic_url" {
  description = "Deterministic default Cloud Run HTTPS URL for the Web service."
  value       = local.web_deterministic_url
}

output "web_public_url" {
  description = "Effective public Web HTTPS URL (custom domain override or deterministic Cloud Run URL)."
  value       = local.web_public_url
}

output "web_service_account_email" {
  description = "Google Service Account email attached to the Web Cloud Run service."
  value       = module.iam.web_service_account_email
}

output "web_service_name" {
  description = "Deployed Web storefront Cloud Run service name."
  value       = try(module.cloud_run[0].web_service_name, "")
}

output "web_service_url" {
  description = "Deployed Web storefront Cloud Run HTTPS URL."
  value       = try(module.cloud_run[0].web_service_url, "")
}
