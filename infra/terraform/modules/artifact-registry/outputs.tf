output "repository_id" {
  description = "ID of the Artifact Registry Docker repository."
  value       = google_artifact_registry_repository.docker.repository_id
}

output "repository_url" {
  description = "Base Docker registry URL for pushing and pulling container images."
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.docker.repository_id}"
}
