resource "google_project_service" "required" {
  for_each = var.enable_apis ? local.required_apis : toset([])

  project            = var.project_id
  service            = each.value
  disable_on_destroy = false
}

module "network" {
  source = "./modules/network"

  name_prefix = local.name_prefix
  project_id  = var.project_id
  region      = var.region

  depends_on = [google_project_service.required]
}

module "artifact_registry" {
  source = "./modules/artifact-registry"

  labels      = local.common_labels
  name_prefix = local.name_prefix
  project_id  = var.project_id
  region      = var.region

  depends_on = [google_project_service.required]
}

module "storage" {
  source = "./modules/storage"

  cors_origins = var.bucket_cors_origins
  labels       = local.common_labels
  name_prefix  = local.name_prefix
  project_id   = var.project_id
  public_read  = var.bucket_public_read
  region       = var.region

  depends_on = [google_project_service.required]
}

module "cloud_sql" {
  source = "./modules/cloud-sql"

  database_name    = var.database_name
  database_user    = var.database_user
  database_version = var.database_version
  labels           = local.common_labels
  name_prefix      = local.name_prefix
  project_id       = var.project_id
  region           = var.region
  tier             = var.database_tier

  depends_on = [google_project_service.required]
}

module "gke" {
  source = "./modules/gke"

  labels              = local.common_labels
  name_prefix         = local.name_prefix
  network_self_link   = module.network.network_self_link
  pods_range_name     = module.network.pods_range_name
  project_id          = var.project_id
  region              = var.region
  services_range_name = module.network.services_range_name
  subnet_self_link    = module.network.subnet_self_link

  depends_on = [google_project_service.required]
}

module "iam" {
  source = "./modules/iam"

  bucket_name              = module.storage.bucket_name
  k8s_namespace            = var.k8s_namespace
  k8s_service_account_name = var.k8s_service_account_name
  name_prefix              = local.name_prefix
  project_id               = var.project_id
  workload_pool            = module.gke.workload_pool

  depends_on = [google_project_service.required]
}
