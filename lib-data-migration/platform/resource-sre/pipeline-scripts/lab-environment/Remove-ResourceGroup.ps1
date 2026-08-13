param(
    [Parameter(Mandatory=$true)]
    [string]$ResourceGroupName
)

# Initialize logging
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

function Write-Log {
    param([string]$Message)
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Write-Host "[$timestamp] $Message"
}

try {
    # Initialize log file
    Write-Host "=== Resource Group Removal Started at $timestamp ==="
    
    Write-Log "Starting resource group removal process"
    Write-Log "Target resource group: $ResourceGroupName"
    Write-Log "Log file: $logFile"
    
    # Check if resource group exists
    Write-Log "Checking if resource group exists..."
    $rg = Get-AzResourceGroup -Name $ResourceGroupName -ErrorAction SilentlyContinue
    
    if ($rg) {
        Write-Log "✅ Found existing resource group: $ResourceGroupName"
        Write-Log "Location: $($rg.Location)"
        Write-Log "Removing all resources in resource group..."
        
        # Remove the resource group and all its resources
        Remove-AzResourceGroup -Name $ResourceGroupName -Force -AsJob
        Write-Log "Resource group deletion job started"
        
        # Wait for deletion to complete
        $timeout = 1800 # 30 minutes timeout
        $timer = 0
        Write-Log "Waiting for deletion to complete (timeout: $timeout seconds)..."
        
        do {
            Start-Sleep -Seconds 30
            $timer += 30
            $rg = Get-AzResourceGroup -Name $ResourceGroupName -ErrorAction SilentlyContinue
            Write-Log "Waiting for resource group deletion... ($timer seconds elapsed)"
        } while ($rg -and $timer -lt $timeout)
        
        if ($rg) {
            Write-Log "⚠️ Resource group deletion timed out after $timeout seconds" 
            Write-Log "Continuing with deployment - Terraform will handle conflicts"
        } else {
            Write-Log "✅ Resource group $ResourceGroupName successfully deleted"
        }
    } else {
        Write-Log "ℹ️ Resource group $ResourceGroupName does not exist - proceeding with fresh deployment"
    }
    
    Write-Log "=== Resource Group Removal Completed at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ==="
    
} catch {
    $errorMsg = "Resource group removal failed: $($_.Exception.Message)"
    Write-Log "❌ ERROR: $errorMsg"
    Write-Log "=== Resource Group Removal Failed at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ==="
    
    # Don't exit with error code since this is cleanup and should continue on error
    Write-Warning $errorMsg
}
