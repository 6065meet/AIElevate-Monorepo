variable "customer" {}
variable "environment" {}
variable "location" {}
variable "address_space" {}
variable "platform_subnet_cidr" {}
variable "elastic_subnet_cidr" {}
variable "subscription_id" {}
variable "ailevate_whitelist_addresses" {}
variable "tags" {}

# Normalize ADO’s "null"/"" to real null so module + NSG logic stay consistent
locals {
  environment_l = lower(var.environment)
  customer_l    = try(lower(var.customer), "")

  es_cidr = (
    var.elastic_subnet_cidr == null
    || trimspace(var.elastic_subnet_cidr) == ""
    || lower(trimspace(var.elastic_subnet_cidr)) == "null"
  ) ? null : var.elastic_subnet_cidr

  # Apply VPN restriction if:
  # - env is dev/test/staging OR
  # - customer is ailevate/nightly/nightlyop
  vpn_restriction = (
    contains(["dev", "test", "staging"], local.environment_l)
    || contains(["ailevate", "nightly", "nightlyop"], local.customer_l)
  )

  # Build a map of subnets that exist
  subnets_to_associate = merge(
    { platform = module.vnet.platform_subnet_id },
    local.es_cidr == null ? {} : { elastic = module.vnet.elastic_subnet_id }
  )
}

# Create Resource Group
module "rg" {
  source      = "../../modules/rg"
  customer    = var.customer
  environment = var.environment
  location    = var.location
  tags        = var.tags
}

# Create Vnet and subnet(s)
module "vnet" {
  source               = "../../modules/vnet"
  resource_group_name  = module.rg.rg_name
  customer             = var.customer
  environment          = var.environment
  location             = var.location
  address_space        = var.address_space
  platform_subnet_cidr = var.platform_subnet_cidr
  elastic_subnet_cidr  = local.es_cidr # patched: sanitized value
  tags                 = var.tags
}

# Create Public IP address for AKS egress
module "pip" {
  source              = "../../modules/pip"
  resource_group_name = module.rg.rg_name
  location            = var.location
  public_ip_name      = "${var.customer}-${var.environment}-egress"
  tags                = var.tags
}

# Create Network Security Group and rules
resource "azurerm_network_security_group" "nsg" {
  depends_on          = [module.vnet]
  name                = "${var.customer}-${var.environment}-nsg"
  location            = var.location
  resource_group_name = module.rg.rg_name
}

resource "azurerm_network_security_rule" "allow_kubelet_vnet" {
  name                        = "allow_kubelet_vnet"
  priority                    = 100
  direction                   = "Inbound"
  access                      = "Allow"
  protocol                    = "*"
  source_port_range           = "*"
  destination_port_ranges     = ["10250"]
  source_address_prefixes     = [var.address_space]
  destination_address_prefix  = "*"
  resource_group_name         = module.rg.rg_name
  network_security_group_name = azurerm_network_security_group.nsg.name
}

resource "azurerm_network_security_rule" "deny_kubelet_other" {
  name                        = "deny_kubelet_other"
  priority                    = 101
  direction                   = "Inbound"
  access                      = "Deny"
  protocol                    = "*"
  source_port_range           = "*"
  destination_port_ranges     = ["10250"]
  source_address_prefix       = "*"
  destination_address_prefix  = "*"
  resource_group_name         = module.rg.rg_name
  network_security_group_name = azurerm_network_security_group.nsg.name
}

resource "azurerm_network_security_rule" "ailevate_web" {
  name                    = "ailevate_web"
  priority                = 1999
  direction               = "Inbound"
  access                  = "Allow"
  protocol                = "Tcp"
  source_port_range       = "*"
  destination_port_ranges = ["80", "443"]
  source_address_prefixes     = local.vpn_restriction ? var.ailevate_whitelist_addresses : null
  source_address_prefix       = local.vpn_restriction ? null : "*"
  destination_address_prefix  = "*"
  resource_group_name         = module.rg.rg_name
  network_security_group_name = azurerm_network_security_group.nsg.name
}

# Associate subnets to NSG — patched to use sanitized local and stable keys
resource "azurerm_subnet_network_security_group_association" "aks-association" {
  for_each                  = local.subnets_to_associate
  subnet_id                 = each.value
  network_security_group_id = azurerm_network_security_group.nsg.id
}
