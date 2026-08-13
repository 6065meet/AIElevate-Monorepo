variable "customer" {
  description = "Customer name"
  type        = string
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "location" {
  description = "Azure region"
  type        = string
}

variable "resource_group_name" {
  description = "Resource group name"
  type        = string
}

variable "subnet_id" {
  description = "Subnet ID for the SQL VM"
  type        = string
}

variable "keyvault_id" {
  description = "Key Vault ID to store SQL SA password"
  type        = string
}

variable "tags" {
  description = "Tags to apply to resources"
  type        = map(string)
}

variable "allowed_ip_ranges" {
  description = "Allowed IP ranges for NSG rules"
  type        = list(string)
}

variable "sql_admin_username" {
  description = "SQL Server administrator username"
  type        = string
  default     = "sa"
}
