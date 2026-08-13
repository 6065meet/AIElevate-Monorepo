output "sql_vm_id" {
  description = "SQL VM resource ID"
  value       = azurerm_windows_virtual_machine.sql_vm.id
}

output "sql_vm_name" {
  description = "SQL VM name"
  value       = azurerm_windows_virtual_machine.sql_vm.name
}

output "sql_vm_private_ip" {
  description = "SQL VM private IP address"
  value       = azurerm_network_interface.sql_vm_nic.private_ip_address
}

output "sql_vm_public_ip" {
  description = "SQL VM public IP address"
  value       = azurerm_public_ip.sql_vm_pip.ip_address
}

output "sql_vm_fqdn" {
  description = "SQL VM FQDN"
  value       = azurerm_public_ip.sql_vm_pip.fqdn
}
