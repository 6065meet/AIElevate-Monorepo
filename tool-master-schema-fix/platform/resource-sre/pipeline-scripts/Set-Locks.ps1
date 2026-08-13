<#
.SYNOPSIS
  Set locks to Azure resources.
.DESCRIPTION
  Main purpose is to set locks to resources or resource groups and prevent accidental deletion.
  Defult resource name parameters are crafted to fit Platform Azure nomenclature.
.NOTES
  Version:        1.0
  Author:         sre@ailevate.com
  Creation Date:  04. September 2025.
#>

[CmdletBinding()]
param(
  [Parameter(Mandatory)]
  $customer,

  [Parameter(Mandatory)]
  [ValidateSet("dev", "test", "staging", "prod")]
  $environment,

  [Parameter(Mandatory = $false)]
  [ValidateSet("CanNotDelete", "ReadOnly")]
  $lockLevel = "CanNotDelete",

  [Parameter(Mandatory)]
  [ValidateSet("ResourceGroup", "aksCluster", "Dns", "Storage", "PublicIp")]
  $scope,

  [Parameter(Mandatory = $false)]
  $resourceGroup = "$customer-$environment",

  [Parameter(Mandatory = $false)]
  $aksCluster,

  [Parameter(Mandatory = $false)]
  $dnsZone = "ailevate.com",

  [Parameter(Mandatory = $false)]
  $storageAccount,

  [Parameter(Mandatory = $false)]
  $publicIp = "$customer-$environment-egress"
)

switch ($scope) {
  ResourceGroup {
    # Set locks
    Set-AzResourceLock -LockName "lock-$customer-$environment-rg" `
      -LockLevel $lockLevel `
      -ResourceGroupName $resourceGroup `
      -Force
  }
  aksCluster {
    # Set resource type
    $resourceType = "Microsoft.ContainerService/ManagedClusters"

    # Set locks
    Set-AzResourceLock -LockName "lock-$aksCluster" `
      -LockLevel $lockLevel `
      -ResourceGroupName $resourceGroup `
      -ResourceName $aksCluster `
      -ResourceType $resourceType `
      -Force
  }
  Dns {
    # Set resource type
    $resourceType = "Microsoft.Network/dnszones"

    # Set locks
    Set-AzResourceLock -LockName "lock-dns-zone" `
      -LockLevel $lockLevel `
      -ResourceGroupName $resourceGroup `
      -ResourceName $dnsZone `
      -ResourceType $resourceType `
      -Force
  }
  Storage {
    # Set resource type
    $resourceType = "Microsoft.Storage/storageAccounts"

    # Set locks
    Set-AzResourceLock -LockName "lock-$customer-$environment-storage" `
      -LockLevel $lockLevel `
      -ResourceGroupName $resourceGroup `
      -ResourceName $storageAccount `
      -ResourceType $resourceType `
      -Force
  }
  PublicIp {
    # Set resource type
    $resourceType = "Microsoft.Network/publicIPAddresses"

    # Set locks
    Set-AzResourceLock -LockName "lock-$customer-$environment-pip" `
      -LockLevel $lockLevel `
      -ResourceGroupName $resourceGroup `
      -ResourceName $publicIp `
      -ResourceType $resourceType `
      -Force
  }
  Default { Write-Output "Nothing to do, unknow scope." }
}