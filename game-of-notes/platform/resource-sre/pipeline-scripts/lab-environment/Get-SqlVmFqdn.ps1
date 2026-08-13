# Get SQL VM FQDN Script
# Retrieves the FQDN or IP address of the SQL Server VM

param(
    [Parameter(Mandatory = $true)]
    [string]$ResourceGroupName,
    
    [Parameter(Mandatory = $true)]
    [string]$PublicIpName
)

function Write-Log($Message) {
    $logEntry = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Message"
    Write-Host $logEntry
}

try {
    Write-Log "Starting SQL VM FQDN retrieval..."
    Write-Log "Resource Group: $ResourceGroupName"
    Write-Log "Public IP Name: $PublicIpName"
    
    # Check if resource group exists
    $rg = Get-AzResourceGroup -Name $ResourceGroupName -ErrorAction SilentlyContinue
    if (-not $rg) {
        $errorMsg = "Resource group '$ResourceGroupName' not found"
        Write-Log "ERROR: $errorMsg"
        throw $errorMsg
    }
    Write-Log "✅ Resource group found: $($rg.ResourceGroupName)"
    
    # Check if public IP exists
    $publicIp = Get-AzPublicIpAddress -ResourceGroupName $ResourceGroupName -Name $PublicIpName -ErrorAction SilentlyContinue
    if (-not $publicIp) {
        # List all public IPs in the resource group for debugging
        Write-Log "Public IP '$PublicIpName' not found. Available public IPs:"
        $allPublicIps = Get-AzPublicIpAddress -ResourceGroupName $ResourceGroupName
        foreach ($pip in $allPublicIps) {
            Write-Log "  - $($pip.Name): $($pip.IpAddress) / $($pip.Fqdn)"
        }
        $errorMsg = "Public IP '$PublicIpName' not found in resource group '$ResourceGroupName'"
        Write-Log "ERROR: $errorMsg"
        throw $errorMsg
    }
    
    $vmFqdn = $publicIp.Fqdn
    $vmIpAddress = $publicIp.IpAddress
    
    # Use FQDN if available, otherwise use IP address
    if ([string]::IsNullOrEmpty($vmFqdn)) {
        Write-Log "⚠️  Public IP FQDN is null or empty, using IP address instead"
        Write-Log "Public IP: $($publicIp.Name), IP Address: $vmIpAddress"
        $sqlServerName = $vmIpAddress
    } else {
        Write-Log "✅ Using FQDN: $vmFqdn"
        $sqlServerName = $vmFqdn
    }
    
    Write-Log "✅ SQL Server Name: $sqlServerName"
    Write-Host "##vso[task.setvariable variable=sql_vm_fqdn;]$sqlServerName"
    
    Write-Log "SQL VM FQDN retrieval completed successfully"
    
} catch {
    Write-Log "ERROR: SQL VM FQDN retrieval failed: $($_.Exception.Message)"
    throw
}
