# GKE Autopilot cluster using GCP's free-tier cluster management credit,
# default Workload Identity Federation, and Gateway API enabled.
# Uses public nodes (no Cloud NAT) with Private Google Access on the subnet.

resource "google_container_cluster" "main" {
  name                = "${var.name_prefix}-gke"
  project             = var.project_id
  location            = var.region
  enable_autopilot    = true
  deletion_protection = false

  network         = var.network_self_link
  subnetwork      = var.subnet_self_link
  resource_labels = var.labels

  ip_allocation_policy {
    cluster_secondary_range_name  = var.pods_range_name
    services_secondary_range_name = var.services_range_name
  }

  gateway_api_config {
    channel = "CHANNEL_STANDARD"
  }

  workload_identity_config {
    workload_pool = "${var.project_id}.svc.id.goog"
  }

  release_channel {
    channel = "REGULAR"
  }
}
