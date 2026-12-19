output "cms_service_account_email" {
  description = "Email of the Google Service Account used by Payload CMS via Workload Identity."
  value       = google_service_account.cms.email
}
