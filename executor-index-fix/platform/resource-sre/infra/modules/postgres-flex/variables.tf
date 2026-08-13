variable "name_prefix" {
  type = string
}

variable "rg_name" {
  type = string
}

variable "rg_location" {
  type = string
}

variable "location" {
  type = string
}

variable "vnet_id" {
  type = string
}

variable "postgres_subnet_id" {
  type = string
}

variable "tags" {
  type = map(string)
}

variable "admin_username" {
  type    = string
  default = "virgo"
}

variable "admin_password" {
  type      = string
  sensitive = true
}

variable "postgres_version" {
  type    = string
}

variable "sku_name" {
  type    = string
  default = "B_Standard_B2s"
}

variable "storage_mb" {
  type    = number
  default = 65536
}

variable "storage_tier" {
  type = string
  default = "P6"
}

variable "backup_retention_days" {
  type    = number
  default = 7
}

variable "geo_redundant_backup" {
  type    = string
  default = "Enabled"
}

variable "availability_zone" {
  type    = string
  default = "1"
}

variable "maintenance_day" {
  type    = number
  default = 6
}

variable "maintenance_hour" {
  type    = number
  default = 2
}

variable "delegated_subnet_id" {
  type    = string
  default = null
}

variable "private_dns_zone_id" {
  type    = string
  default = null
}
