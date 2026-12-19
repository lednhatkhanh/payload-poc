output "network_name" {
  description = "Name of the created VPC network."
  value       = google_compute_network.main.name
}

output "network_self_link" {
  description = "Self link of the created VPC network."
  value       = google_compute_network.main.self_link
}

output "pods_range_name" {
  description = "Name of the secondary range allocated for GKE pods."
  value       = "pods"
}

output "services_range_name" {
  description = "Name of the secondary range allocated for GKE services."
  value       = "services"
}

output "subnet_name" {
  description = "Name of the created GKE subnet."
  value       = google_compute_subnetwork.gke.name
}

output "subnet_self_link" {
  description = "Self link of the created GKE subnet."
  value       = google_compute_subnetwork.gke.self_link
}
