# Simple Database Files Download Script with Individual SAS Tokens
# Expects variables: $StorageAccountName, $MdfSasToken, $LdfSasToken, $ContainerName, $MdfFileName, $LdfFileName, $TargetPath

# Setup logging
$logFile = 'C:\azcopy-dl-db.txt'
$azcopyPath = 'C:\tools\azcopy\azcopy.exe'

function Write-Log($Message) {
    $logEntry = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Message"
    Write-Host $logEntry
    Add-Content -Path $logFile -Value $logEntry -Encoding UTF8
}

# Validate required variables
$required = @($StorageAccountName, $MdfSasToken, $LdfSasToken, $ContainerName, $MdfFileName, $LdfFileName)
if ($required | Where-Object { [string]::IsNullOrWhiteSpace($_) }) {
    Write-Log "ERROR: Missing required variables"
    throw "Required variables not set"
}

# Set default target path
if ([string]::IsNullOrWhiteSpace($TargetPath)) { $TargetPath = "C:\backup" }

try {
    Write-Log "Starting database download: $MdfFileName, $LdfFileName"
    Write-Log "Storage: $StorageAccountName/$ContainerName -> $TargetPath"
    
    # Setup target directory
    if (Test-Path $TargetPath) { 
        Remove-Item "$TargetPath\*" -Force -Recurse -ErrorAction SilentlyContinue 
    } else { 
        New-Item -ItemType Directory $TargetPath -Force | Out-Null 
    }
    
    # Download function with individual SAS tokens
    function Download-File($fileName, $sasToken) {
        Write-Log "Downloading $fileName..."
        
        $sourceUrl = "https://$StorageAccountName.blob.core.windows.net/$ContainerName/$fileName$sasToken"
        $destFile = Join-Path $TargetPath $fileName

        $result = & $azcopyPath copy $sourceUrl $destFile 2>&1
        if ($LASTEXITCODE -ne 0) { 
            Write-Log "ERROR: AzCopy failed for $fileName (exit: $LASTEXITCODE)"
            Write-Log "ERROR: $($result -join "`n")"
            throw "Download failed: $fileName" 
        }
        
        if (Test-Path $destFile) {
            $sizeMB = [math]::Round((Get-Item $destFile).Length / 1MB, 2)
            Write-Log "Downloaded $fileName : $sizeMB MB"
            return $sizeMB
        } else {
            throw "File not found after download: $fileName"
        }
    }
    
    # Download files with their respective SAS tokens
    $mdfSize = Download-File $MdfFileName $MdfSasToken
    $ldfSize = Download-File $LdfFileName $LdfSasToken
    
    $totalSize = $mdfSize + $ldfSize
    Write-Log "SUCCESS: Downloaded $totalSize MB total"
    
} catch {
    Write-Log "ERROR: $($_.Exception.Message)"
    throw
}
