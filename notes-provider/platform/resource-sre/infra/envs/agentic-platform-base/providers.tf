terraform {
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = ">= 4.47.0"
    }
  }

  # # This block is set via Azure DevOps task
  # # Platform state memorial
  # backend "azurerm" {
  #   subscription_id      = "sre_subscription_id"
  #   resource_group_name  = "sre-store"
  #   storage_account_name = "platformtfstate"
  #   container_name       = "state"
  #   key                  = "key.tfstate"
  # }
}

provider "azurerm" {
  subscription_id     = var.subscription_id
  use_oidc            = true
  storage_use_azuread = true
  features {
    key_vault {
      purge_soft_delete_on_destroy    = true
      recover_soft_deleted_key_vaults = true
    }
  }
}
