variable "resource_group_name" {}

variable "customer" {}

variable "environment" {}

variable "location" {}

variable "address_space" {
  type        = string
  description = "VNet CIDR"
  validation {
    condition     = can(cidrnetmask(var.address_space))
    error_message = "address_space must be a valid CIDR."
  }
}

variable "platform_subnet_cidr" {
  type        = string
  description = "CIDR for platform-subnet (always required)."
  validation {
    condition     = can(cidrnetmask(var.platform_subnet_cidr))
    error_message = "platform_subnet_cidr must be a valid CIDR."
  }
}

# Optional: if null => don't create elastic-subnet; if CIDR => create it
variable "elastic_subnet_cidr" {
  type        = string
  default     = null
  description = "CIDR for elastic-subnet. If null, elastic-subnet is not created."
  validation {
    condition     = var.elastic_subnet_cidr == null || can(cidrnetmask(var.elastic_subnet_cidr))
    error_message = "elastic_subnet_cidr must be a valid CIDR or null."
  }
}

variable "tags" {}