output "cms_service_name" {
  description = "Name of the Payload CMS Cloud Run service."
  value       = google_cloud_run_v2_service.cms.name
}

output "cms_service_url" {
  description = "HTTPS URL of the Payload CMS Cloud Run service."
  value       = google_cloud_run_v2_service.cms.uri
}

output "web_service_name" {
  description = "Name of the Payload Web Cloud Run service."
  value       = google_cloud_run_v2_service.web.name
}

output "web_service_url" {
  description = "HTTPS URL of the Payload Web Cloud Run service."
  value       = google_cloud_run_v2_service.web.uri
}
