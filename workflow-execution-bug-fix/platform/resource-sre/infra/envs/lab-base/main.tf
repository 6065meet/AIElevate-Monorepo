variable "customer" {}
variable "environment" {}
variable "location" {}
variable "address_space" {}
variable "aks_subnet_cidr" {}
variable "subscription_id" {}
variable "ailevate_whitelist_addresses" {}
variable "platform_egress_ip_address" {}
variable "tags" {}

# Create resource group
resource "azurerm_resource_group" "rg" {
  name     = "${var.customer}-${var.environment}-lab"
  location = var.location
  tags = var.tags
}

# Create Virtual Network
resource "azurerm_virtual_network" "vnet" {
  name                = "${var.customer}-${var.environment}-lab-vnet"
  location            = var.location
  address_space       = [var.address_space]
  resource_group_name = azurerm_resource_group.rg.name
  tags                = var.tags
}

# Create AKS subnet
resource "azurerm_subnet" "aks" {
  name                 = "aks-subnet"
  resource_group_name  = azurerm_resource_group.rg.name
  virtual_network_name = azurerm_virtual_network.vnet.name
  address_prefixes     = [var.aks_subnet_cidr]
}

# Create Network Security Group and rules
resource "azurerm_network_security_group" "nsg" {
  name                = "${var.customer}-${var.environment}-lab-nsg"
  location            = var.location
  resource_group_name = azurerm_resource_group.rg.name
}

resource "azurerm_network_security_rule" "ailevate_web" {
  name                        = "ailevate_web"
  priority                    = 1999
  direction                   = "Inbound"
  access                      = "Allow"
  protocol                    = "Tcp"
  source_port_range           = "*"
  destination_port_ranges     = ["80", "443"]
  source_address_prefixes     = var.ailevate_whitelist_addresses
  destination_address_prefix  = "*"
  resource_group_name         = azurerm_resource_group.rg.name
  network_security_group_name = azurerm_network_security_group.nsg.name
}

resource "azurerm_network_security_rule" "ailevate_es" {
  name                        = "ailevate_es"
  priority                    = 2000
  direction                   = "Inbound"
  access                      = "Allow"
  protocol                    = "Tcp"
  source_port_range           = "*"
  destination_port_range      = "9200"
  source_address_prefixes     = var.ailevate_whitelist_addresses
  destination_address_prefix  = "*"
  resource_group_name         = azurerm_resource_group.rg.name
  network_security_group_name = azurerm_network_security_group.nsg.name
}

resource "azurerm_network_security_rule" "ailevate_kibana" {
  name                        = "ailevate_kibana"
  priority                    = 2100
  direction                   = "Inbound"
  access                      = "Allow"
  protocol                    = "Tcp"
  source_port_range           = "*"
  destination_port_range      = "5601"
  source_address_prefixes     = var.ailevate_whitelist_addresses
  destination_address_prefix  = "*"
  resource_group_name         = azurerm_resource_group.rg.name
  network_security_group_name = azurerm_network_security_group.nsg.name
}

resource "azurerm_network_security_rule" "platform_es" {
  name                        = "platform_es"
  priority                    = 2101
  direction                   = "Inbound"
  access                      = "Allow"
  protocol                    = "Tcp"
  source_port_range           = "*"
  destination_port_range      = "9200"
  source_address_prefix       = var.platform_egress_ip_address
  destination_address_prefix  = "*"
  resource_group_name         = azurerm_resource_group.rg.name
  network_security_group_name = azurerm_network_security_group.nsg.name
}

# Associate subnets to NSG — patched to use sanitized local and stable keys
resource "azurerm_subnet_network_security_group_association" "aks-association" {
  subnet_id                 = azurerm_subnet.aks.id
  network_security_group_id = azurerm_network_security_group.nsg.id
}
