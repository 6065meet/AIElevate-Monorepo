variable "customer" {}
variable "environment" {}
variable "salt" {}
variable "location" {}
variable "subscription_id" {}
variable "ip_rules" {}
variable "tags" {}
variable "aks_platform_subnet_id" {}
variable "aks_elasticsearch_subnet_id" {}
variable "azdo_principal_object_id" {}

# Create customer Key Vault
module "key-vault" {
  source   = "../../modules/key-vault"
  keyvault_name     = "${var.customer}-${var.environment}-${var.salt}"
  customer    = var.customer
  environment = var.environment
  location    = var.location
  aks_platform_subnet_id      = var.aks_platform_subnet_id
  aks_elasticsearch_subnet_id = var.aks_elasticsearch_subnet_id  # can be "null" string; module handles it
  ip_rules = var.ip_rules
  azdo_principal_object_id = var.azdo_principal_object_id # Object ID of the pipeline’s SP / MI (so pipeline can manage RBAC later)
  tags = var.tags
}
