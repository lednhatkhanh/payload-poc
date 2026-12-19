resource "google_service_account" "cms" {
  project      = var.project_id
  account_id   = "${var.name_prefix}-cms-sa"
  display_name = "Payload CMS GKE Workload Identity Service Account"
}

resource "google_project_iam_member" "cms_cloudsql_client" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.cms.email}"
}

resource "google_storage_bucket_iam_member" "cms_storage_object_admin" {
  bucket = var.bucket_name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.cms.email}"
}

resource "google_service_account_iam_member" "cms_workload_identity" {
  service_account_id = google_service_account.cms.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "serviceAccount:${var.workload_pool}[${var.k8s_namespace}/${var.k8s_service_account_name}]"
}
