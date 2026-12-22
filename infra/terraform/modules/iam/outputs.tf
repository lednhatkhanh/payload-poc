output "cms_service_account_email" {
  description = "Email address of the Payload CMS Cloud Run service account."
  value       = google_service_account.cms.email
}

output "web_service_account_email" {
  description = "Email address of the Payload Web Cloud Run service account."
  value       = google_service_account.web.email
}
