variable "name" {}
variable "rg_name" {}
variable "location" {}
variable "address_space" {}
variable "aks_subnet_cidr" {}
variable "postgres_subnet_cidr" {}
variable "admin_password" {}
variable "postgres_version" {}
variable "aks_version" {}
variable "k8s_node_vm_size" {}
variable "acr_resource_id" {}
variable "subscription_id" {}
variable "ailevate_whitelist_addresses" {}
variable "tags" {}

# Create resource group
resource "azurerm_resource_group" "rg" {
  name     = var.rg_name
  location = var.location
  tags     = var.tags
}

# Create Virtual Network
resource "azurerm_virtual_network" "vnet" {
  name                = "virgo-vnet"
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

# Create Postgres subnet (delegated to PostgreSQL Flexible Server)
resource "azurerm_subnet" "postgres" {
  name                 = "postgres-subnet"
  resource_group_name  = azurerm_resource_group.rg.name
  virtual_network_name = azurerm_virtual_network.vnet.name
  address_prefixes     = [var.postgres_subnet_cidr]

  # Required for PostgreSQL Flexible Server VNet integration
  delegation {
    name = "postgres-flex-delegation"

    service_delegation {
      name = "Microsoft.DBforPostgreSQL/flexibleServers"
      actions = [
        "Microsoft.Network/virtualNetworks/subnets/join/action",
      ]
    }
  }

  # Required so Azure can place a managed private link inside this subnet
  private_link_service_network_policies_enabled = false
}

# Create Network Security Group and rules
resource "azurerm_network_security_group" "nsg" {
  name                = "virgo-nsg"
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

# Associate AKS subnets to NSG
resource "azurerm_subnet_network_security_group_association" "aks" {
  subnet_id                 = azurerm_subnet.aks.id
  network_security_group_id = azurerm_network_security_group.nsg.id
}

# Associate Postgres subnets to NSG
resource "azurerm_subnet_network_security_group_association" "postgres" {
  subnet_id                 = azurerm_subnet.postgres.id
  network_security_group_id = azurerm_network_security_group.nsg.id
}

# Create Postgres flexible server
module "postgres-flex" {
  source             = "../../modules/postgres-flex"
  depends_on         = [azurerm_resource_group.rg]
  name_prefix        = var.name
  rg_name            = var.rg_name
  rg_location        = var.location
  vnet_id            = azurerm_virtual_network.vnet.id
  postgres_subnet_id = azurerm_subnet.postgres.id
  location           = var.location
  admin_password     = var.admin_password
  postgres_version   = var.postgres_version
  tags               = var.tags
}

# Create AKS
module "aks" {
  source                              = "../../modules/aks-generic"
  name                                = "sre-virgo"
  resource_group_name                 = "sre-virgo"
  resource_group_id                   = azurerm_resource_group.rg.id
  aks_subnet_id                       = azurerm_subnet.aks.id
  location                            = var.location
  aks_version                         = var.aks_version
  k8s_node_vm_size                    = var.k8s_node_vm_size
  acr_resource_id                     = var.acr_resource_id
  aks_api_server_authorized_ip_ranges = var.ailevate_whitelist_addresses
  tags                                = var.tags
}
