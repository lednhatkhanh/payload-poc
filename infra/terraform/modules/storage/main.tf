resource "random_id" "bucket_suffix" {
  byte_length = 4
}

resource "google_storage_bucket" "media" {
  name                        = "${var.name_prefix}-media-${random_id.bucket_suffix.hex}"
  project                     = var.project_id
  location                    = var.region
  storage_class               = "STANDARD"
  uniform_bucket_level_access = true
  force_destroy               = true
  public_access_prevention    = var.public_read ? "inherited" : "enforced"
  labels                      = var.labels

  # Disable 7-day soft-delete retention for clean zero-residual POC teardown.
  soft_delete_policy {
    retention_duration_seconds = 0
  }

  cors {
    origin          = var.cors_origins
    method          = ["GET", "HEAD", "PUT", "POST", "OPTIONS"]
    response_header = ["Content-Type", "Content-Length", "ETag"]
    max_age_seconds = 3600
  }
}

resource "google_storage_bucket_iam_member" "public_read" {
  count = var.public_read ? 1 : 0

  bucket = google_storage_bucket.media.name
  role   = "roles/storage.objectViewer"
  member = "allUsers"
}
