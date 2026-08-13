output "aks" {
  value = azurerm_kubernetes_cluster.k8s
}

output "aks_tenant_id" {
  value = azurerm_kubernetes_cluster.k8s.identity[0].tenant_id
}

output "aks_pod_identity" {
  value = azurerm_kubernetes_cluster.k8s.kubelet_identity[0].client_id
}

output "uami_client_id" {
  value = var.role == "platform" ? azurerm_user_assigned_identity.uami[0].client_id : null
}

output "federated_subject" {
  value = var.role == "platform" ? azurerm_federated_identity_credential.sa_binding[0].subject : null
}

output "oidc_issuer_url" {
  value = azurerm_kubernetes_cluster.k8s.oidc_issuer_url
}