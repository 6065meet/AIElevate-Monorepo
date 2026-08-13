variable "keyvault_name" { type = string }
variable "customer" { type = string }
variable "environment" { type = string }
variable "location" { type = string }

# Subnet IDs; ES subnet may be "null"/null/""
variable "aks_platform_subnet_id" { type = string }
variable "aks_elasticsearch_subnet_id" {
  type    = string
  default = null
}

# Public IP allow list (ADO agents, office/VPN, etc.)
variable "ip_rules" {
  type    = list(string)
  default = []
}

# Azure Pipeline ARM service principal **object id** (so it can assign roles later)
variable "azdo_principal_object_id" {
  type        = string
  description = "Object ID of the Azure Pipeline service principal (or managed identity) to grant Key Vault Administrator."
}

variable "tags" {
  type    = map(string)
  default = {}
}
