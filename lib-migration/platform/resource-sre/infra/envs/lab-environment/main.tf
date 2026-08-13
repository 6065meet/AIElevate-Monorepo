variable "customer" {}
variable "environment" {}
variable "location" {}
variable "address_space" {}
variable "subnet_prefixes" {}
variable "subscription_id" {}
variable "ailevate_whitelist_addresses" {}
variable "salt" {}
variable "tags" {}

# Create Resource Group with -lab-tmp suffix
module "rg" {
  source      = "../../modules/rg"
  customer    = var.customer
  environment = "${var.environment}-lab-tmp"
  location    = var.location
  tags        = var.tags
}

# Create Vnet and subnet(s)
module "vnet" {
  source              = "../../modules/vnet"
  resource_group_name = module.rg.rg_name
  customer            = var.customer
  environment         = "${var.environment}-lab-tmp"
  location            = var.location
  address_space       = var.address_space
  subnet_names = [
    "sql-subnet"
  ]
  subnet_prefixes = var.subnet_prefixes
  tags            = var.tags
}

# Create Key Vault
resource "azurerm_key_vault" "lab_kv" {
  name                = "${var.customer}-${var.environment}-lab-${var.salt}"
  location            = var.location
  resource_group_name = module.rg.rg_name
  tenant_id           = data.azurerm_client_config.current.tenant_id
  sku_name            = "standard"

  access_policy {
    tenant_id = data.azurerm_client_config.current.tenant_id
    object_id = data.azurerm_client_config.current.object_id

    secret_permissions = [
      "Get",
      "List",
      "Set",
      "Delete",
      "Purge",
      "Recover"
    ]
  }

  tags = var.tags
}

data "azurerm_client_config" "current" {}

# Create SQL VM
module "sql_vm" {
  source                       = "../../modules/sql-vm"
  customer                     = var.customer
  environment                  = "${var.environment}-lab-tmp"
  location                     = var.location
  resource_group_name          = module.rg.rg_name
  subnet_id                    = module.vnet.subnet_id[0]
  keyvault_id                  = azurerm_key_vault.lab_kv.id
  allowed_ip_ranges            = var.ailevate_whitelist_addresses
  tags                         = var.tags
}
