output "vnet_id" {
  value = azurerm_virtual_network.vnet.id
}

output "platform_subnet_id" {
  value = azurerm_subnet.platform.id
}

output "elastic_subnet_id" {
  value = var.elastic_subnet_cidr == null ? null : azurerm_subnet.elastic[0].id
}