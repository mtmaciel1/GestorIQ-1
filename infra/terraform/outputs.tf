output "api_url" {
  value = one(google_cloud_run_v2_service.api[*].uri)
}
output "container_repository" {
  value = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.api.repository_id}"
}
output "database_connection_name" {
  value = google_sql_database_instance.inventory.connection_name
}
output "runtime_service_account" {
  value = google_service_account.run.email
}
output "runtime_secret_ids" {
  value = { for field, secret in google_secret_manager_secret.runtime : field => secret.secret_id }
}
