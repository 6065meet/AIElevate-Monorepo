locals {
  # SAFE: never call trimspace()/lower() on null
  es_str = var.elastic_subnet_cidr == null ? "" : trimspace(var.elastic_subnet_cidr)

  elastic_cidr_sanitized = (
    local.es_str == ""               # empty or not provided
    || lower(local.es_str) == "null" # ADO sometimes passes the string "null"
  ) ? null : var.elastic_subnet_cidr
}

# Create Virtual Network
resource "azurerm_virtual_network" "vnet" {
  name                = "${var.customer}-${var.environment}-vnet"
  location            = var.location
  address_space       = [var.address_space]
  resource_group_name = var.resource_group_name
  tags                = var.tags
}

# Always create platform-subnet
resource "azurerm_subnet" "platform" {
  name                 = "platform-subnet"
  resource_group_name  = var.resource_group_name
  virtual_network_name = azurerm_virtual_network.vnet.name
  address_prefixes     = [var.platform_subnet_cidr]
  service_endpoints    = ["Microsoft.Storage", "Microsoft.KeyVault"]
}

# Create elastic-subnet if a CIDR is provided (SaaS)
resource "azurerm_subnet" "elastic" {
  count                = local.elastic_cidr_sanitized == null ? 0 : 1
  name                 = "elastic-subnet"
  resource_group_name  = var.resource_group_name
  virtual_network_name = azurerm_virtual_network.vnet.name
  address_prefixes     = [local.elastic_cidr_sanitized]
  service_endpoints    = ["Microsoft.Storage", "Microsoft.KeyVault"]
}
