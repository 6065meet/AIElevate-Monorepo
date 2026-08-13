variable "customer" {
}

variable "environment" {
}

variable "resource_group_name" {
}

variable "resource_group_id" {
}

variable "location" {
}

variable "aks_subnet_id" {
}

variable "aks_version" {
}

variable "max_pod_number" {
  default = "100"
}

variable "agent_count" {
  default = "1"
}

variable "k8s_node_vm_size" {}

variable "os_disk_size_gb" {
  default = "200"
}

variable "acr_resource_id" {
  description = "Attached Azure Container Registry ID"
}

variable "storage_id" {
  description = "Platform storage ID"
}

variable "aks_api_server_authorized_ip_ranges" {
}

# ID of the Key Vault this cluster should read from.
variable "key_vault_id" {}

variable "tags" {}

variable "tenant_id" {}

variable "role" {
  type = string
  validation {
    condition     = contains(["platform", "elastic"], var.role)
    error_message = "role must be one of: platform, elastic."
  }
}