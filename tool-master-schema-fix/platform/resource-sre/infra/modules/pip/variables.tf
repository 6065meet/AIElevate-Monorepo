variable "resource_group_name" {
  description = "Public IP address resource group name."
}

variable "location" {
  description = "Location of Public IP address resource."
}

variable "public_ip_name" {
  description = "Name of Public IP address resource."
}

variable "sku" {
  description = "The SKU of the Public IP. Accepted values are Basic and Standard. Note that Public IP Standard SKU require allocation_method to be set to Static."
  default = "Standard"
}

variable "allocation_method" {
  description = "Defines the allocation method for this IP address. Possible values are Static or Dynamic. Note that dynamic IP addresses are not allocated until they are assigned to a resource."
  default     = "Static"
}

variable "idle_timeout_in_minutes" {
  description = "Specifies the timeout for the TCP idle connection. The value can be set between 4 and 30 minutes."
  default     = "15"
}

variable "tags" {
  description = "Guess what... Tags"
}