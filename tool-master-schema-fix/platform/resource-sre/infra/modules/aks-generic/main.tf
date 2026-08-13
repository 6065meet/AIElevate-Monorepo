resource "azurerm_kubernetes_cluster" "k8s" {
  name                    = var.name  # nightlyop-dev-lab-elastic
  location                = var.location
  resource_group_name     = var.resource_group_name
  dns_prefix              = var.name
  kubernetes_version      = var.aks_version
  node_resource_group     = "${var.name}-kubernetes"
  node_os_upgrade_channel = "None"


  default_node_pool {
    name            = "system"
    max_pods        = var.max_pod_number
    node_count      = var.agent_count
    vm_size         = var.k8s_node_vm_size
    os_disk_size_gb = var.os_disk_size_gb
    vnet_subnet_id  = var.aks_subnet_id

    node_labels = {
      "pool" = "system"
    }
  }

  identity {
    type = "SystemAssigned"
  }

  network_profile {
    network_plugin    = "azure"
    load_balancer_sku = "standard"
  }

  node_provisioning_profile {
    mode = "Manual"
  }

  role_based_access_control_enabled = true

  api_server_access_profile {
    authorized_ip_ranges = var.aks_api_server_authorized_ip_ranges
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