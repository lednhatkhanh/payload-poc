output "artifact_registry_repository_url" {
  description = "Docker image repository base URL for CMS and Web container images."
  value       = module.artifact_registry.repository_url
}

output "cloud_sql_connection_name" {
  description = "Cloud SQL instance connection name (<project>:<region>:<instance>) for Auth Proxy."
  value       = module.cloud_sql.connection_name
}

output "cloud_sql_database_name" {
  description = "PostgreSQL database name created for Payload CMS."
  value       = module.cloud_sql.database_name
}

output "cloud_sql_database_password" {
  description = "Generated password for the Payload CMS PostgreSQL user."
  value       = module.cloud_sql.database_password
  sensitive   = true
}

output "cloud_sql_database_user" {
  description = "PostgreSQL username created for Payload CMS."
  value       = module.cloud_sql.database_user
}

output "cloud_sql_instance_name" {
  description = "Randomized Cloud SQL instance name."
  value       = module.cloud_sql.instance_name
}

output "cms_service_account_email" {
  description = "Google Service Account email annotated on the Kubernetes cms ServiceAccount."
  value       = module.iam.cms_service_account_email
}

output "gcs_bucket_name" {
  description = "GCS media bucket name."
  value       = module.storage.bucket_name
}

output "gcs_public_base_url" {
  description = "Base HTTPS URL for publicly readable media objects in GCS."
  value       = module.storage.public_base_url
}

output "gke_cluster_name" {
  description = "Name of the GKE Autopilot cluster."
  value       = module.gke.cluster_name
}

output "gke_region" {
  description = "Region of the GKE Autopilot cluster."
  value       = module.gke.location
}

output "gke_workload_pool" {
  description = "Workload Identity pool configured on the GKE Autopilot cluster."
  value       = module.gke.workload_pool
}

output "kubeconfig_command" {
  description = "Command to configure kubectl credentials for the GKE Autopilot cluster."
  value       = "gcloud container clusters get-credentials ${module.gke.cluster_name} --region ${module.gke.location} --project ${var.project_id}"
}

output "network_name" {
  description = "Name of the VPC network."
  value       = module.network.network_name
}

output "subnet_name" {
  description = "Name of the GKE Autopilot subnet."
  value       = module.network.subnet_name
}
