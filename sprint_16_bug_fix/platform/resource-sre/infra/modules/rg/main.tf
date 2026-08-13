resource "azurerm_resource_group" "rg" {
  name     = "${var.customer}-${var.environment}"
  location = var.location

  tags = var.tags
}