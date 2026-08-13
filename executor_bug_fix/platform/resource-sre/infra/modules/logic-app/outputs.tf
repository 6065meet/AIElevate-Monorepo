output "logic_app_name" {
  value = azurerm_logic_app_standard.lapp.name
}

output "logic_app_id" {
  value = azurerm_logic_app_standard.lapp.id
}

output "logic_app_default_hostname" {
  value = azurerm_logic_app_standard.lapp.default_hostname
}
