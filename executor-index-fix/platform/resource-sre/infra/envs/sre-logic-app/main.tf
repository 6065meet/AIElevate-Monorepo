variable "resource_group_name" {}
variable "location" {}
variable "logic_app_name" {}
variable "log_analytics_workspace_name" {}
variable "log_analytics_workspace_rg" {}
variable "subscription_id" {}
variable "tags" {}

module "logic-app" {
  source                       = "../../modules/logic-app"
  resource_group_name          = var.resource_group_name
  location                     = var.location
  logic_app_name               = var.logic_app_name
  log_analytics_workspace_name = var.log_analytics_workspace_name
  log_analytics_workspace_rg   = var.log_analytics_workspace_rg
  tags                         = var.tags
}
