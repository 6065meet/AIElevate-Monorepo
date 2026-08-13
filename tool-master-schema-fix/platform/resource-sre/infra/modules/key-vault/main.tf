# Reference TF client data so we can use Tenat ID dynamically in succeeded steps
data "azurerm_client_config" "current" {}

resource "azurerm_key_vault" "kv" {
  name                       = var.keyvault_name
  resource_group_name        = "${var.customer}-${var.environment}"
  location                   = var.location
  tenant_id                  = data.azurerm_client_config.current.tenant_id
  rbac_authorization_enabled = true

  sku_name                                = "standard"
  soft_delete_retention_days              = 90
  purge_protection_enabled = var.customer == "nightly" ? false : true
  public_network_access_enabled           = true

  # Firewall: default deny; allow your IPs and AKS subnets (handles "null")
  network_acls {
    default_action = "Deny"
    bypass         = "AzureServices"

    ip_rules = var.ip_rules

    virtual_network_subnet_ids = [
      for id in [var.aks_platform_subnet_id, var.aks_elasticsearch_subnet_id] :
      try(trimspace(id), "")
      if id != null && try(trimspace(id), "") != "" && lower(try(trimspace(id), "")) != "null"
    ]
  }

  tags = var.tags
}

# Assign the Azure Pipeline ARM service principal as Key Vault Administrator
resource "azurerm_role_assignment" "pipeline_kv_admin" {
  scope                = azurerm_key_vault.kv.id
  role_definition_name = "Key Vault Administrator"
  principal_id         = var.azdo_principal_object_id
}
