output "database_url_secret_id" {
  description = "Secret Manager secret ID storing the Neon PostgreSQL connection string."
  value       = google_secret_manager_secret.database_url.secret_id
}

output "draft_preview_secret_id" {
  description = "Secret Manager secret ID storing the shared Live Preview secret."
  value       = google_secret_manager_secret.draft_preview_secret.secret_id
}

output "payload_secret_id" {
  description = "Secret Manager secret ID storing the Payload CMS encryption secret."
  value       = google_secret_manager_secret.payload_secret.secret_id
}

output "revalidation_secret_id" {
  description = "Secret Manager secret ID storing the shared HMAC revalidation secret."
  value       = google_secret_manager_secret.revalidation_secret.secret_id
}
