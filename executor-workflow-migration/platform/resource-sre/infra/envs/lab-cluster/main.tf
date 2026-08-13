variable "customer" {}
variable "environment" {}
variable "resource_group_id" {}
variable "aks_subnet_id" {}
variable "location" {}
variable "aks_version" {}
variable "k8s_node_vm_size" {}
variable "subscription_id" {}
variable "acr_resource_id" {}
variable "ailevate_whitelist_addresses" {}
variable "tags" {}
variable "vnet_id" {}

# Create AKS
module "aks" {
  source                              = "../../modules/aks-generic"
  name                                = "${var.customer}-${var.environment}-lab"
  resource_group_name                 = "${var.customer}-${var.environment}-lab"
  resource_group_id                   = var.resource_group_id
  aks_subnet_id                       = var.aks_subnet_id
  location                            = var.location
  aks_version                         = var.aks_version
  k8s_node_vm_size                    = var.k8s_node_vm_size
  acr_resource_id                     = var.acr_resource_id
  aks_api_server_authorized_ip_ranges = var.ailevate_whitelist_addresses
  tags                                = var.tags
}