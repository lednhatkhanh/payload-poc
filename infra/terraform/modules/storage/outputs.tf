output "bucket_name" {
  description = "Name of the GCS media bucket."
  value       = google_storage_bucket.media.name
}

output "public_base_url" {
  description = "Public HTTPS base URL for objects in the media bucket."
  value       = "https://storage.googleapis.com/${google_storage_bucket.media.name}"
}
