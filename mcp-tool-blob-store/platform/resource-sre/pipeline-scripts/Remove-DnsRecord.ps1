<#
.SYNOPSIS
  Remove DNS A Record from Azure DNS.
.DESCRIPTION
  Main purpose is to cleanup DNS zone after client decomission. A record with cusomer ID metadata will be searched for removal.
.NOTES
  Version:        1.0
  Author:         sre@ailevate.com
  Creation Date:  16. May 2025.
#>

[CmdletBinding()]
param (
  # Unique Platform ID
  [Parameter(Mandatory = $true)]
  $platform,
    
  # Resource Group in DevOps Subscription where DNS zone is hosted
  [Parameter(Mandatory=$false)]
  $resourceGroup = "sre-dns",

  # Alsid for AD DNS Zone
  [Parameter(Mandatory=$false)]
  $zoneName = "ailevate.com",

  # DNS Record Type
  [Parameter(Mandatory=$false)]
  $recordType = "A"
)

$recordSet = Get-AzDnsRecordSet -ZoneName $zoneName -ResourceGroupName $resourceGroup -RecordType $recordType | Where-Object { $_.Metadata.Values -eq $platform }

if ($recordSet) {
    foreach ($record in $recordSet) {
        Remove-AzDnsRecordSet -Name $record.Name -RecordType $recordType -ZoneName $zoneName -ResourceGroupName $resourceGroup
        Write-Output "$recordType record $($record.Name) has been removed."
    }
} else {
    Write-Output "There is no DNS records with $platform metadata."
}