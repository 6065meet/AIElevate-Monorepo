name                 = "virgo"
rg_name              = "sre-virgo"
location             = "<-location->"
address_space        = "192.168.100.0/22"
aks_subnet_cidr      = "192.168.100.0/23"
postgres_subnet_cidr = "192.168.102.0/27"
admin_password       = "<-virgo-admin-password->"
postgres_version     = "17"
aks_version          = "<-aks_version->"
k8s_node_vm_size     = "Standard_D4as_v5"
acr_resource_id      = "<-acr-resource-id->"
tags = {
  environment = "integrations"
  owner       = "sre"
}
subscription_id              = "<-subscription_id->"
ailevate_whitelist_addresses = [<-ailevate-whitelist-addresses->]
