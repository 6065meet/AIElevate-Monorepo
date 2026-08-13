# Only resolve the egress Public IP when role == "platform"
data "azurerm_public_ip" "egress" {
  count               = var.role == "platform" ? 1 : 0
  name                = "${var.customer}-${var.environment}-egress"
  resource_group_name = var.resource_group_name
}

resource "azurerm_kubernetes_cluster" "k8s" {
  name                    = "${var.customer}-${var.environment}-${var.role}"
  location                = var.location
  resource_group_name     = var.resource_group_name
  dns_prefix              = "${var.customer}-${var.environment}-${var.role}"
  kubernetes_version      = var.aks_version
  node_resource_group     = "${var.customer}-${var.environment}-${var.role}"
  node_os_upgrade_channel = "None"


  default_node_pool {
    name            = "system"
    max_pods        = var.max_pod_number
    node_count      = var.agent_count
    vm_size         = "Standard_D2as_v5"
    os_disk_size_gb = var.os_disk_size_gb
    vnet_subnet_id  = var.aks_subnet_id

    node_labels = {
      "pool" = "system"
    }

    tags = {
      pool        = "system"
      environment = var.environment
      platform    = "${var.customer}-${var.environment}"
    }
  }

  identity {
    type = "SystemAssigned"
  }

  tags = merge(
    var.tags,
    {
      role = var.role
    }
  )

  network_profile {
    network_plugin    = "azure"
    load_balancer_sku = "standard"
    outbound_type = "loadBalancer"

    dynamic "load_balancer_profile" {
      for_each = var.role == "platform" ? [1] : []
      content {
        outbound_ip_address_ids = [data.azurerm_public_ip.egress[0].id]
        idle_timeout_in_minutes = 30
      }
    }
  }

  node_provisioning_profile {
    mode = "Manual"
  }

  role_based_access_control_enabled = true
  oidc_issuer_enabled = true
  workload_identity_enabled = true

  azure_active_directory_role_based_access_control {
    azure_rbac_enabled = true
    tenant_id          = var.tenant_id
  }

  api_server_access_profile {
    authorized_ip_ranges = var.aks_api_server_authorized_ip_ranges
  }

  # Enable Azure Key Vault CSI driver (uses kubelet MSI by default)
  key_vault_secrets_provider {
    secret_rotation_enabled  = true
    secret_rotation_interval = "2m"
  }
}

resource "azurerm_kubernetes_cluster_node_pool" "services" {
  name                  = var.role
  kubernetes_cluster_id = azurerm_kubernetes_cluster.k8s.id
  vm_size               = var.k8s_node_vm_size
  max_pods              = 100

  # Scale mode by role
  auto_scaling_enabled = var.role == "platform"
  # Only set these when autoscaling is on
  min_count = var.role == "platform" ? 3 : null
  max_count = var.role == "platform" ? 5 : null
  # Only set this when autoscaling is off
  node_count = var.role == "elastic" ? 1 : null

  node_labels = {
    "pool" = var.role
  }

  tags = {
    pool        = var.role
    environment = var.environment
    platform    = "${var.customer}-${var.environment}"
  }
}

# Assign K8S identity AcrPull role at container registry scope, so we don't have to provide dedicated container registry secret
resource "azurerm_role_assignment" "aks_acr" {
  scope                            = var.acr_resource_id
  role_definition_name             = "AcrPull"
  principal_id                     = azurerm_kubernetes_cluster.k8s.kubelet_identity[0].object_id
  skip_service_principal_aad_check = false
}

# Assign K8S kubelet identity contributor at host RG scope
resource "azurerm_role_assignment" "aks_rg_kubelet" {
  scope                            = var.resource_group_id
  role_definition_name             = "Network Contributor"
  principal_id                     = azurerm_kubernetes_cluster.k8s.kubelet_identity[0].object_id
  skip_service_principal_aad_check = false
  depends_on                       = [azurerm_kubernetes_cluster.k8s]
}

# Assign K8S CLUSTER identity Network Contributor on the RG that contains the PIP
resource "azurerm_role_assignment" "aks_rg_cluster" {
  scope                            = var.resource_group_id
  role_definition_name             = "Network Contributor"
  principal_id                     = azurerm_kubernetes_cluster.k8s.identity[0].principal_id
  skip_service_principal_aad_check = false
  depends_on                       = [azurerm_kubernetes_cluster.k8s]
}

# Allow PLatform cluster kubelet identity to read secrets from the Key Vault
resource "azurerm_role_assignment" "kubelet_kv_reader" {
  count               = var.role == "platform" ? 1 : 0
  depends_on           = [azurerm_kubernetes_cluster.k8s]
  scope                = var.key_vault_id
  role_definition_name = "Key Vault Secrets Officer"
  principal_id         = azurerm_kubernetes_cluster.k8s.kubelet_identity[0].object_id
}

resource "azurerm_role_assignment" "cluster_mi_storage_contributor" {
  count                = var.role == "platform" ? 1 : 0
  scope                = var.storage_id
  role_definition_name = "Storage Account Contributor"
  principal_id         = azurerm_kubernetes_cluster.k8s.identity[0].principal_id
}

resource "azurerm_role_assignment" "kubelet_mi_storage_contributor" {
  count                = var.role == "platform" ? 1 : 0
  scope                = var.storage_id
  role_definition_name = "Storage Account Contributor"
  principal_id         = azurerm_kubernetes_cluster.k8s.kubelet_identity[0].object_id
}

resource "azurerm_role_assignment" "cluster_mi_smb_admin" {
  count                = var.role == "platform" ? 1 : 0
  scope                = var.storage_id
  role_definition_name = "Storage File Data SMB MI Admin"
  principal_id         = azurerm_kubernetes_cluster.k8s.identity[0].principal_id
}

resource "azurerm_role_assignment" "kubelet_mi_smb_admin" {
  count                = var.role == "platform" ? 1 : 0
  scope                = var.storage_id
  role_definition_name = "Storage File Data SMB MI Admin"
  principal_id         = azurerm_kubernetes_cluster.k8s.kubelet_identity[0].object_id
}

# Create UAMI
resource "azurerm_user_assigned_identity" "uami" {
  depends_on          = [azurerm_kubernetes_cluster.k8s]
  count               = var.role == "platform" ? 1 : 0
  name                = "${var.customer}-${var.environment}-platform-uami"
  resource_group_name = var.resource_group_name
  location            = var.location
}

# Allow UAMI to read/write secrets from the Key Vault
resource "azurerm_role_assignment" "uami_secrets_officer" {
  count                = var.role == "platform" ? 1 : 0
  scope                = var.key_vault_id
  role_definition_name = "Key Vault Secrets Officer"
  principal_id         = azurerm_user_assigned_identity.uami[0].principal_id
}

# Federated identity credential binding SA -> UAMI
# Subject is matching uami-platform-sa in AI namespace
resource "azurerm_federated_identity_credential" "sa_binding" {
  count                     = var.role == "platform" ? 1 : 0
  name                      = "${var.customer}-${var.environment}-app-federated"
  user_assigned_identity_id = azurerm_user_assigned_identity.uami[0].id
  issuer                    = azurerm_kubernetes_cluster.k8s.oidc_issuer_url
  subject                   = "system:serviceaccount:ai:uami-platform-sa"
  audience                  = ["api://AzureADTokenExchange"]
}