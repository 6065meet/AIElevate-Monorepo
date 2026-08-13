<#
.SYNOPSIS
  Set DNS Record in Azure DNS. A record in sre-dns RG assumed, but not restricted.
.DESCRIPTION
  Main purpose is to set DNS A record at deployment/update time. A record will be enriched with cusomer ID metadata.
.NOTES
  Version:        1.0
  Author:         sre@ailevate.com
  Creation Date:  13. April 2025.
#>

[CmdletBinding()]
param(
    # DNS A record passed from pipeline variable
    [Parameter(Mandatory = $true)]
    $platformUrl,

    # Public IP Address of Ingress Controller, retrieved by pipeline from Kubernetes API
    [Parameter(Mandatory = $true)]
    $ip,

    # Unique Platform ID
    [Parameter(Mandatory = $true)]
    $platform,

    # Which Ailevate DNS Zone
    [Parameter(Mandatory = $false)]
    $zoneName,

    # Resource Group in SRE Subscription where DNS zone is hosted
    [Parameter(Mandatory = $false)]
    $resourceGroup = "sre-dns",

    # DNS Record Type
    [Parameter(Mandatory = $false)]
    $recordType = "A"
)

$dnsPrefix = $platformUrl.Split(".$zoneName")[0]

if (Get-AzDnsRecordSet -Name $dnsPrefix -ZoneName $zoneName -ResourceGroupName DNS -RecordType $recordType -ErrorAction SilentlyContinue) {
    $recordSet = Get-AzDnsRecordSet -Name $dnsPrefix -RecordType $recordType -ZoneName $zoneName -ResourceGroupName $resourceGroup
    foreach ($ipV4Address in $recordSet.Records.Ipv4Address) {
        Remove-AzDnsRecordConfig -RecordSet $recordSet -Ipv4Address $ipV4Address
    }
    $recordSet.Metadata = @{platform = $platform}
    Add-AzDnsRecordConfig -RecordSet $recordSet -Ipv4Address $ip
    Set-AzDnsRecordSet -RecordSet $recordSet
}
else {
    New-AzDnsRecordSet -Name $dnsPrefix `
        -RecordType $recordType `
        -ZoneName $zoneName `
        -ResourceGroupName $resourceGroup `
        -Ttl 900 `
        -DnsRecords (New-AzDnsRecordConfig -Ipv4Address $ip) `
        -Metadata @{platform = $platform}
}