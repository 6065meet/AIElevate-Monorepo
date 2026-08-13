resource "azurerm_storage_account" "sa" {
  name                     = var.storage_account_name
  resource_group_name      = var.resource_group_name
  location                 = var.location
  account_tier             = var.account_tier
  account_replication_type = var.replication_type
}

resource "azurerm_storage_account_static_website" "static_site" {
  count = var.enable_static_website ? 1 : 0

  storage_account_id = azurerm_storage_account.sa.id
  index_document     = var.static_index_document
  error_404_document = var.static_error_document
}

output "static_website_url" {
  value       = var.enable_static_website ? azurerm_storage_account.sa.primary_web_endpoint : null
  description = "The URL of the static website, if enabled"
}
