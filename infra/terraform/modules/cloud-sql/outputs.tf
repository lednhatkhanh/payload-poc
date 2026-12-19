output "connection_name" {
  description = "Cloud SQL instance connection name for Auth Proxy."
  value       = google_sql_database_instance.main.connection_name
}

output "database_name" {
  description = "Name of the PostgreSQL database."
  value       = google_sql_database.payload.name
}

output "database_password" {
  description = "Generated password for the PostgreSQL application user."
  value       = random_password.db_password.result
  sensitive   = true
}

output "database_user" {
  description = "Name of the PostgreSQL application user."
  value       = google_sql_user.payload.name
}

output "instance_name" {
  description = "Randomized name of the Cloud SQL instance."
  value       = google_sql_database_instance.main.name
}
