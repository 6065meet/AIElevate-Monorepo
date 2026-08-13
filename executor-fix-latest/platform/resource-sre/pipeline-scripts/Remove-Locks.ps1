<#
.SYNOPSIS
  Remove locks from Azure resources.
.DESCRIPTION
  Main purpose is to remove locks from resources or resource groups so updates or cleaning can be performed.
.NOTES
  Version:        1.0
  Author:         sre@ailevate.com
  Creation Date:  16. May 2025.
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

  [Parameter(Mandatory = $false)]
  [ValidateSet("ResourceGroup", "aksCluster", "Dns", "Storage", "PublicIp", "All")]
  $scope,

  [Parameter(Mandatory = $false)]
  $resourceGroup = "$customer-$environment",

  [Parameter(Mandatory = $false)]
  $aksCluster,

  [Parameter(Mandatory = $false)]
  $dnsZone = "ailevate.com",

  [Parameter(Mandatory = $false)]
  $storageAccount
)

switch ($scope) {
  ResourceGroup {
    # Fetch Lock ID
    $lockId = Get-AzResourceLock -ResourceGroupName $resourceGroup -AtScope |
    Select-Object -ExpandProperty lockId
     
    # Remove lock if any
    if ($lockId) { 
      Remove-AzResourceLock -LockId $lockId -Force
      Write-Output "Resource Group $resourceGroup lock has been removed"
    }
    else {
      Write-Output "Nothing to remove"
    }
  }
  aksCluster {
    # Set resource type
    $resourceType = "Microsoft.ContainerService/ManagedClusters"

    # 1) Check if the AKS exists
    $aks = Get-AzResource `
      -ResourceGroupName $resourceGroup `
      -ResourceType $resourceType `
      -Name $aksCluster `
      -ErrorAction SilentlyContinue

    if (-not $aks) {
      Write-Host "AKS '$aksCluster' not found in resource group '$resourceGroup' — skipping lock removal."
    }
    else {
      # 2) Fetch any locks (safe if none)
      $locks = Get-AzResourceLock `
        -ResourceGroupName $resourceGroup `
        -ResourceName $aksCluster `
        -ResourceType $resourceType `
        -ErrorAction SilentlyContinue

      if (-not $locks) {
        Write-Host "No locks found on AKS '$aksCluster' — nothing to remove."
      }
      else {
        # 3) Remove all locks (safe and idempotent)
        foreach ($lock in $locks) {
          Remove-AzResourceLock -LockId $lock.LockId -Force -ErrorAction SilentlyContinue
          Write-Host "Removed lock '$($lock.Name)' from AKS '$aksCluster'."
        }
      }
    }
  }
  Dns {
    # Set resource type
    $resourceType = "Microsoft.Network/dnszones"

    # Fetch Lock ID
    $lockId = Get-AzResourceLock -ResourceGroupName $resourceGroup `
      -ResourceName $dnsZone `
      -ResourceType $resourceType |
    Where-Object { $_.ResourceId -match $resourceType } |
    Select-Object -ExpandProperty lockId

    # Remove lock if any
    if ($lockId) { 
      Remove-AzResourceLock -LockId $lockId -Force
      Write-Output "Resource $dnsZone lock has been removed"
    }
    else {
      Write-Output "Nothing to remove"
    }
  }
  Storage {
    # Set resource type
    $resourceType = "Microsoft.Storage/storageAccounts"

    # Fetch Lock ID
    $lockId = Get-AzResourceLock -ResourceGroupName $resourceGroup `
      -ResourceName $storageAccount `
      -ResourceType $resourceType |
    Where-Object { $_.ResourceId -match $resourceType } |
    Select-Object -ExpandProperty lockId

    # Remove lock if any
    if ($lockId) { 
      Remove-AzResourceLock -LockId $lockId -Force
      Write-Output "Resource $storageAccount lock has been removed"
    }
    else {
      Write-Output "Nothing to remove"
    }
  }
  PublicIp {
    # Set resource type
    $resourceType = "Microsoft.Network/publicIPAddresses"

    # Fetch Lock ID
    $lockId = Get-AzResourceLock -ResourceGroupName $resourceGroup `
      -ResourceName $publicIp `
      -ResourceType $resourceType |
    Where-Object { $_.ResourceId -match $resourceType } |
    Select-Object -ExpandProperty lockId

    # Remove lock if any
    if ($lockId) { 
      Remove-AzResourceLock -LockId $lockId -Force
      Write-Output "Resource $publicIp lock has been removed"
    }
    else {
      Write-Output "Nothing to remove"
    }
  }
  All {
    # Fetch Lock ID
    $lockId = Get-AzResourceLock -ResourceGroupName $resourceGroup |
    Select-Object -ExpandProperty lockId

    foreach ($id in $lockId) {
      if ($id) {
        Remove-AzResourceLock -LockId $id -Force
        Write-Output "lock $id has been removed"
      } else {
        Write-Output "Nothing to remove"
      }
    }
  }
  Default { Write-Output "Nothing to do, unknow scope." }
}