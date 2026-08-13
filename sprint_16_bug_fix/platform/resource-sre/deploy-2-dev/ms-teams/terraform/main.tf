variable "resource_group_name" {}
variable "location" {}
variable "storage_account_name" {}
variable "subscription_id" {}
variable "static_index_document" {}
variable "static_error_document" {}
variable "tags" {}

# Create Resource Group
resource "azurerm_resource_group" "rg" {
  name     = var.resource_group_name
  location = var.location

  tags = var.tags
}

# Create Storage Account for static web site
module "storage-static-web" {
  source                = "../../infra/modules/storage-static-web"
  resource_group_name   = azurerm_resource_group.rg.name
  location              = var.location
  storage_account_name  = var.storage_account_name
  enable_static_website = true
  static_index_document = var.static_index_document
  static_error_document = var.static_error_document
}
