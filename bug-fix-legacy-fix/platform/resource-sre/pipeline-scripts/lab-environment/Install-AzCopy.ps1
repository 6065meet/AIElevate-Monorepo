# Enhanced AzCopy Installation Script with Comprehensive Logging
# This script installs AzCopy with detailed logging and error handling

# Setup logging
$logFile = 'C:\azcopy-install.log'
$timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'

# Function to write to both console and log file
function Write-LogMessage {
    param(
        [string]$Message,
        [string]$Level = 'INFO'
    )
    $logEntry = "[$timestamp] [$Level] $Message"
    Write-Host $logEntry
    Add-Content -Path $logFile -Value $logEntry -Encoding UTF8
}

# Function to write error and log
function Write-LogError {
    param([string]$Message)
    Write-LogMessage -Message $Message -Level 'ERROR'
    Write-Error $Message
}

try {
    Write-LogMessage "=== Starting AzCopy Installation Process ==="
    Write-LogMessage "Log file: $logFile"
    Write-LogMessage "PowerShell version: $($PSVersionTable.PSVersion)"
    Write-LogMessage "Operating System: $([Environment]::OSVersion.VersionString)"
    Write-LogMessage "Current user: $env:USERNAME"
    Write-LogMessage "Execution policy: $(Get-ExecutionPolicy)"
    
    # Check if AzCopy is already installed
    Write-LogMessage "Checking if AzCopy is already installed..."
    $azcopyPath = Get-Command azcopy -ErrorAction SilentlyContinue
    if ($azcopyPath) {
        Write-LogMessage "AzCopy found at: $($azcopyPath.Source)"
        try {
            $version = & azcopy --version 2>&1
            Write-LogMessage "Current AzCopy version: $version"
            Write-LogMessage "AzCopy is already installed and functional"
            exit 0
        } catch {
            Write-LogMessage "AzCopy found but version check failed: $($_.Exception.Message)" -Level 'WARN'
            Write-LogMessage "Proceeding with fresh installation..."
        }
    } else {
        Write-LogMessage "AzCopy not found in PATH, proceeding with installation..."
    }

    # Setup download variables
    $downloadUrl = 'https://aka.ms/downloadazcopy-v10-windows'
    $tempPath = $env:TEMP
    $zipFile = Join-Path $tempPath 'azcopy.zip'
    $extractPath = Join-Path $tempPath 'azcopy'
    $installDir = 'C:\tools\azcopy'
    $azcopyDestPath = Join-Path $installDir 'azcopy.exe'

    Write-LogMessage "Download URL: $downloadUrl"
    Write-LogMessage "Temp directory: $tempPath"
    Write-LogMessage "Zip file path: $zipFile"
    Write-LogMessage "Extract path: $extractPath"
    Write-LogMessage "Install directory: $installDir"

    # Clean up any existing files
    if (Test-Path $zipFile) {
        Write-LogMessage "Removing existing zip file: $zipFile"
        Remove-Item -Path $zipFile -Force -ErrorAction SilentlyContinue
    }
    if (Test-Path $extractPath) {
        Write-LogMessage "Removing existing extract directory: $extractPath"
        Remove-Item -Path $extractPath -Recurse -Force -ErrorAction SilentlyContinue
    }

    # Download AzCopy
    Write-LogMessage "Downloading AzCopy from: $downloadUrl"
    $downloadStart = Get-Date
    try {
        Invoke-WebRequest -Uri $downloadUrl -OutFile $zipFile -UseBasicParsing -TimeoutSec 300
        $downloadEnd = Get-Date
        $downloadDuration = ($downloadEnd - $downloadStart).TotalSeconds
        Write-LogMessage "Download completed in $downloadDuration seconds"
    } catch {
        Write-LogError "Failed to download AzCopy: $($_.Exception.Message)"
        throw
    }

    # Verify download
    if (-not (Test-Path $zipFile)) {
        Write-LogError "Downloaded zip file not found at: $zipFile"
        throw 'Failed to download AzCopy zip file'
    }
    
    $zipSize = (Get-Item $zipFile).Length
    Write-LogMessage "Downloaded file size: $([math]::Round($zipSize / 1MB, 2)) MB"

    # Extract AzCopy
    Write-LogMessage "Extracting AzCopy to: $extractPath"
    try {
        Expand-Archive -Path $zipFile -DestinationPath $extractPath -Force
        Write-LogMessage "Extraction completed successfully"
    } catch {
        Write-LogError "Failed to extract AzCopy: $($_.Exception.Message)"
        throw
    }

    # Find the azcopy.exe in the extracted folder
    Write-LogMessage "Searching for azcopy.exe in extracted files..."
    $azcopyFiles = Get-ChildItem -Path $extractPath -Name 'azcopy.exe' -Recurse -ErrorAction SilentlyContinue
    if (-not $azcopyFiles -or $azcopyFiles.Count -eq 0) {
        # List contents for debugging
        Write-LogMessage "Contents of extract directory:" -Level 'DEBUG'
        Get-ChildItem -Path $extractPath -Recurse | ForEach-Object {
            Write-LogMessage "  $($_.FullName)" -Level 'DEBUG'
        }
        Write-LogError "AzCopy executable not found in extracted files"
        throw 'AzCopy executable not found in extracted files'
    }

    $azcopySourcePath = Get-ChildItem -Path $extractPath -Filter 'azcopy.exe' -Recurse | Select-Object -First 1 -ExpandProperty FullName
    Write-LogMessage "Found azcopy.exe at: $azcopySourcePath"

    # Create installation directory
    Write-LogMessage "Creating installation directory: $installDir"
    if (-not (Test-Path $installDir)) {
        try {
            New-Item -ItemType Directory -Path $installDir -Force | Out-Null
            Write-LogMessage "Installation directory created successfully"
        } catch {
            Write-LogError "Failed to create installation directory: $($_.Exception.Message)"
            throw
        }
    } else {
        Write-LogMessage "Installation directory already exists"
    }

    # Copy AzCopy to installation directory
    Write-LogMessage "Copying AzCopy to: $azcopyDestPath"
    try {
        Copy-Item -Path $azcopySourcePath -Destination $azcopyDestPath -Force
        Write-LogMessage "AzCopy copied successfully"
        
        # Verify the copied file
        if (Test-Path $azcopyDestPath) {
            $copiedSize = (Get-Item $azcopyDestPath).Length
            Write-LogMessage "Installed file size: $([math]::Round($copiedSize / 1MB, 2)) MB"
        } else {
            Write-LogError "Copied file not found at destination"
            throw "Failed to copy AzCopy to destination"
        }
    } catch {
        Write-LogError "Failed to copy AzCopy: $($_.Exception.Message)"
        throw
    }

    # Update PATH environment variable
    Write-LogMessage "Checking and updating system PATH..."
    $currentPath = [Environment]::GetEnvironmentVariable('PATH', 'Machine')
    if ($currentPath -notlike "*$installDir*") {
        Write-LogMessage "Adding AzCopy to system PATH..."
        try {
            $newPath = $currentPath + ';' + $installDir
            [Environment]::SetEnvironmentVariable('PATH', $newPath, 'Machine')
            Write-LogMessage "System PATH updated successfully"
        } catch {
            Write-LogError "Failed to update system PATH: $($_.Exception.Message)"
            throw
        }
    } else {
        Write-LogMessage "AzCopy directory already in system PATH"
    }

    # Update current session PATH
    $env:PATH = [Environment]::GetEnvironmentVariable('PATH', 'Machine')
    Write-LogMessage "Current session PATH updated"

    # Cleanup temporary files
    Write-LogMessage "Cleaning up temporary files..."
    try {
        if (Test-Path $zipFile) {
            Remove-Item -Path $zipFile -Force
            Write-LogMessage "Removed zip file: $zipFile"
        }
        if (Test-Path $extractPath) {
            Remove-Item -Path $extractPath -Recurse -Force
            Write-LogMessage "Removed extract directory: $extractPath"
        }
    } catch {
        Write-LogMessage "Warning: Failed to cleanup some temporary files: $($_.Exception.Message)" -Level 'WARN'
    }

    # Verify installation
    Write-LogMessage "Verifying AzCopy installation..."
    try {
        # Test direct path first
        $directVersion = & $azcopyDestPath --version 2>&1
        Write-LogMessage "Direct execution version: $directVersion"
        
        # Test via PATH
        $pathVersion = & azcopy --version 2>&1
        Write-LogMessage "PATH execution version: $pathVersion"
        
        Write-LogMessage "=== AzCopy Installation Completed Successfully ==="
        Write-LogMessage "Installation path: $azcopyDestPath"
        Write-LogMessage "Version: $directVersion"
        
    } catch {
        Write-LogError "Installation verification failed: $($_.Exception.Message)"
        Write-LogMessage "Direct path test result: $directVersion" -Level 'DEBUG'
        throw "AzCopy installation verification failed"
    }

} catch {
    Write-LogError "=== AzCopy Installation FAILED ==="
    Write-LogError "Error: $($_.Exception.Message)"
    Write-LogError "Stack trace: $($_.ScriptStackTrace)"
    
    # Additional debugging information
    Write-LogMessage "=== DEBUG INFORMATION ===" -Level 'DEBUG'
    Write-LogMessage "Current directory: $(Get-Location)" -Level 'DEBUG'
    Write-LogMessage "Temp directory contents:" -Level 'DEBUG'
    if (Test-Path $env:TEMP) {
        Get-ChildItem -Path $env:TEMP -Filter "*azcopy*" -ErrorAction SilentlyContinue | ForEach-Object {
            Write-LogMessage "  $($_.FullName)" -Level 'DEBUG'
        }
    }
    
    throw
}
