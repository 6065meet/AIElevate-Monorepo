resource "azurerm_storage_account" "backups" {
  name                = var.sa_name
  resource_group_name = "${var.customer}-${var.environment}"
  location            = var.location

  account_kind                    = "StorageV2"
  account_tier                    = "Standard"
  account_replication_type        = var.replication
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false # disables account-level public blob access
  shared_access_key_enabled       = false # Entra ID/RBAC only (no account keys)

  network_rules {
    default_action = "Deny"
    ip_rules       = var.ip_rules
    # covers same-region cases (skip nulls for BYOD)
    virtual_network_subnet_ids = [
      for id in [var.aks_platform_subnet_id, var.aks_elasticsearch_subnet_id] :
      try(trimspace(id), "")
      if id != null && try(trimspace(id), "") != "" && lower(try(trimspace(id), "")) != "null"
    ]
  }

  tags = merge(
    var.tags,
    {
      role = "CustomerStore"
    }
  )
}

resource "azurerm_storage_container" "es" {
  name                  = "es-backups"
  storage_account_id    = azurerm_storage_account.backups.id
  container_access_type = "private"
}

############################################
# lifecycle management: hard-delete >30 days
############################################
resource "azurerm_storage_management_policy" "retention" {
  storage_account_id = azurerm_storage_account.backups.id

  rule {
    name    = "purge-older-than-30-days"
    enabled = true
    filters {
      prefix_match = ["es/"]
      blob_types   = ["blockBlob"]
    }
    actions {
      base_blob {
        delete_after_days_since_modification_greater_than = 30
      }
    }
  }
}
