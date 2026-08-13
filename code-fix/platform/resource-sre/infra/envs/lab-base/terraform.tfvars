customer        = "<-customer->"
environment     = "<-environment->"
location        = "<-location->"
address_space   = "10.10.112.0/20"
aks_subnet_cidr = "10.10.112.0/21"
tags = {
  environment = "<-environment->"
  platform    = "<-customer->-<-environment->"
}
subscription_id              = "<-subscription_id->"
ailevate_whitelist_addresses = [<-ailevate-whitelist-addresses->]
platform_egress_ip_address   = "<-platform_egress_ip_address->"