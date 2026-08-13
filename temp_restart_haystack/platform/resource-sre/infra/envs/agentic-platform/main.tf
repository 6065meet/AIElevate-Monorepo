variable "customer" {}
variable "environment" {}
variable "resource_group_id" {}
variable "aks_subnet_id" {}
variable "location" {}
variable "aks_version" {}
variable "k8s_node_vm_size" {}
variable "subscription_id" {}
variable "tenant_id" {}
variable "acr_resource_id" {}
variable "ailevate_whitelist_addresses" {}
variable "key_vault_id" {}
variable "storage_id" {}
variable "role" {}
variable "tags" {}
variable "vnet_id" {} # Set to null for a platform cluster. No need for a private DNS zone
variable "es_ilb_ip" {} # Set to null for a platform cluster. 192.168.131.254 when ES.

# Create AKS
module "aks" {
  source                              = "../../modules/aks-platform"
  resource_group_name                 = "${var.customer}-${var.environment}" 
  resource_group_id                   = var.resource_group_id
  aks_subnet_id                       = var.aks_subnet_id
  customer                            = var.customer
  environment                         = var.environment
  location                            = var.location
  aks_version                         = var.aks_version
  k8s_node_vm_size                    = var.k8s_node_vm_size
  acr_resource_id                     = var.acr_resource_id
  aks_api_server_authorized_ip_ranges = var.ailevate_whitelist_addresses
  key_vault_id                        = var.key_vault_id
  storage_id                          = var.storage_id
  role                                = var.role
  tags                                = var.tags
  tenant_id                           = var.tenant_id
}

# Private DNS zone
resource "azurerm_private_dns_zone" "priv" {
  count = var.role == "elastic" ? 1 : 0
  name                = "${var.customer}.${var.environment}.local"
  resource_group_name = "${var.customer}-${var.environment}"
  tags                = var.tags
}

# Link zone to the VNet
resource "azurerm_private_dns_zone_virtual_network_link" "priv_link" {
  count = var.role == "elastic" ? 1 : 0
  name                  = "${var.customer}-${var.environment}-vnet-link"
  resource_group_name   = "${var.customer}-${var.environment}"
  private_dns_zone_name = azurerm_private_dns_zone.priv[0].name
  virtual_network_id    = var.vnet_id
  registration_enabled  = false
  tags                  = var.tags
}

# A record to the ES ILB private IP
resource "azurerm_private_dns_a_record" "es" {
  count = var.role == "elastic" ? 1 : 0
  name                = "elasticsearch"
  zone_name           = azurerm_private_dns_zone.priv[0].name
  resource_group_name = "${var.customer}-${var.environment}"
  ttl                 = 300
  records             = [var.es_ilb_ip]
  tags                = var.tags
}