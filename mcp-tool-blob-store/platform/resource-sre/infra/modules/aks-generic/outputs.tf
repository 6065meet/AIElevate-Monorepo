output "aks" {
  value = azurerm_kubernetes_cluster.k8s
}

output "aks_tenant_id" {
  value = azurerm_kubernetes_cluster.k8s.identity[0].tenant_id
}

output "aks_pod_identity" {
  value = azurerm_kubernetes_cluster.k8s.kubelet_identity[0].client_id
}