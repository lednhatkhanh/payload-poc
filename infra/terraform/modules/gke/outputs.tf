output "cluster_name" {
  description = "Name of the GKE Autopilot cluster."
  value       = google_container_cluster.main.name
}

output "location" {
  description = "Region of the GKE Autopilot cluster."
  value       = google_container_cluster.main.location
}

output "workload_pool" {
  description = "Workload Identity pool identifier for the cluster."
  value       = google_container_cluster.main.workload_identity_config[0].workload_pool
}
