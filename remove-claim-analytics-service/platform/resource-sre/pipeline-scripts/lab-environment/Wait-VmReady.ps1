param(
    [Parameter(Mandatory=$true)]
    [string]$ResourceGroupName,
    
    [Parameter(Mandatory=$true)]
    [string]$VmName,
    
    [Parameter(Mandatory=$false)]
    [int]$MaxAttempts = 30,
    
    [Parameter(Mandatory=$false)]
    [int]$SleepSeconds = 30
)

# Initialize logging
$logFile = "C:\wait-vm-ready.txt"
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

function Write-Log {
    param([string]$Message)
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Write-Host "[$timestamp] $Message"
}

try {
    # Initialize log file
    Write-Log "=== VM Readiness Check Started at $timestamp ==="
    
    Write-Log "Starting VM readiness check"
    Write-Log "Resource Group: $ResourceGroupName"
    Write-Log "VM Name: $VmName"
    Write-Log "Max Attempts: $MaxAttempts"
    Write-Log "Sleep Interval: $SleepSeconds seconds"
    Write-Log "Log file: $logFile"
    
    $attempt = 0
    
    Write-Log "Waiting for SQL VM to be ready..."
    
    do {
        $attempt++
        Write-Log "Attempt $attempt of $MaxAttempts"
        
        try {
            $vm = Get-AzVM -ResourceGroupName $ResourceGroupName -Name $VmName -Status
            $powerState = ($vm.Statuses | Where-Object { $_.Code -like "PowerState/*" }).DisplayStatus
            
            Write-Log "VM Power State: $powerState"
            
            if ($powerState -eq "VM running") {
                Write-Log "✅ SQL VM is running!"
                break
            }
        }
        catch {
            Write-Log "❌ Error checking VM status: $($_.Exception.Message)"
        }
        
        if ($attempt -lt $MaxAttempts) {
            Write-Log "Waiting $SleepSeconds seconds before next check..."
            Start-Sleep -Seconds $SleepSeconds
        }
    } while ($attempt -lt $MaxAttempts)
    
    if ($attempt -eq $MaxAttempts) {
        $errorMsg = "SQL VM did not become ready within the expected time ($($MaxAttempts * $SleepSeconds) seconds)"
        Write-Log "❌ ERROR: $errorMsg"
        Write-Log "=== VM Readiness Check Failed at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ==="
        throw $errorMsg
    }
    
    Write-Log "✅ VM readiness check completed successfully!"
    Write-Log "=== VM Readiness Check Completed at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ==="
    
} catch {
    $errorMsg = "VM readiness check failed: $($_.Exception.Message)"
    Write-Log "❌ ERROR: $errorMsg"
    Write-Log "=== VM Readiness Check Failed at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ==="
    throw
}
