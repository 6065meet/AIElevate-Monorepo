variable "customer" {}
variable "environment" {}
variable "sa_name" {}
variable "location" {}
variable "subscription_id" {}
variable "ip_rules" {}
variable "aks_platform_subnet_id" {}      # IMPORTANT: ensure the subnet has Service Endpoints enabled for Microsoft.Storage
variable "aks_elasticsearch_subnet_id" {} # IMPORTANT: ensure the subnet has Service Endpoints enabled for Microsoft.Storage
variable "tags" {}


locals {
  es_subnet_id_sanitized = (
    var.aks_elasticsearch_subnet_id != null
    && trimspace(var.aks_elasticsearch_subnet_id) != ""
    && lower(trimspace(var.aks_elasticsearch_subnet_id)) != "null"
  ) ? var.aks_elasticsearch_subnet_id : null
}

# Create customer storage account
module "storage-account" {
  source                      = "../../modules/storage-account"
  customer                    = var.customer
  environment                 = var.environment
  sa_name                     = var.sa_name
  location                    = var.location
  aks_platform_subnet_id      = var.aks_platform_subnet_id
  aks_elasticsearch_subnet_id = local.es_subnet_id_sanitized
  ip_rules                    = var.ip_rules
  tags                        = var.tags
}
