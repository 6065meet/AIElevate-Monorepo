variable "resource_group_name" {
  type = string
}

variable "location" {
  type = string
}

variable "storage_account_name" {
  type = string
}

variable "account_tier" {
  type    = string
  default = "Standard"
}

variable "replication_type" {
  type    = string
  default = "LRS"
}

variable "enable_static_website" {
  type    = bool
  default = false
}

variable "static_index_document" {
  type    = string
  default = "index.html"
}

variable "static_error_document" {
  type    = string
  default = "index.html"
}
