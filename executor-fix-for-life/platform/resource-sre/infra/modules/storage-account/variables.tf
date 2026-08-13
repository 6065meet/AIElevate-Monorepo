variable "sa_name" {}

variable "customer" {}

variable "environment" {}

variable "location" {}

variable "aks_platform_subnet_id" {}

variable "aks_elasticsearch_subnet_id" {}

# Choose redundancy. For simple + robust DR, GRS is cheapest (no read access to secondary).
# If read access to the secondary is mandatory during incidents, switch to RAGRS.
variable "replication" {
  type    = string
  default = "GRS" # alternatives: LRS | GRS | RAGRS | ZRS | GZRS | RAGZRS
}

variable "ip_rules" {}

variable "tags" {}
