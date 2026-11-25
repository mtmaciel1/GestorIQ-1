locals {
  name   = "gestoriq-${var.environment}"
  labels = { application = "gestoriq", environment = var.environment }
  apis = toset([
    "artifactregistry.googleapis.com", "compute.googleapis.com", "iam.googleapis.com",
    "logging.googleapis.com", "monitoring.googleapis.com", "run.googleapis.com",
    "secretmanager.googleapis.com", "servicenetworking.googleapis.com", "sqladmin.googleapis.com"
  ])
}

resource "google_project_service" "enabled" {
  for_each           = setunion(local.apis, var.enable_redis ? toset(["redis.googleapis.com"]) : toset([]))
  service            = each.key
  disable_on_destroy = false
}

resource "google_compute_network" "app" {
  name                    = local.name
  auto_create_subnetworks = false
  depends_on              = [google_project_service.enabled["compute.googleapis.com"]]
}

resource "google_compute_subnetwork" "run" {
  name                     = "${local.name}-run"
  ip_cidr_range            = var.subnet_cidr
  network                  = google_compute_network.app.id
  private_ip_google_access = true
}

resource "google_compute_global_address" "services" {
  name          = "${local.name}-services"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 24
  network       = google_compute_network.app.id
}

resource "google_service_networking_connection" "services" {
  network                 = google_compute_network.app.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.services.name]
  deletion_policy         = "ABANDON"
  depends_on              = [google_project_service.enabled["servicenetworking.googleapis.com"]]
}
