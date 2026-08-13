# Wait for SQL Server to be Ready Script
# Expects variables: $SqlServerName, $SqlAdminUsername, $SqlAdminPassword

param(
    [Parameter(Mandatory = $true)]
    [string]$SqlServerName,
    
    [Parameter(Mandatory = $true)]
    [string]$SqlAdminUsername,
    
    [Parameter(Mandatory = $true)]
    [string]$SqlAdminPassword,
    
    [Parameter(Mandatory = $false)]
    [int]$MaxAttempts = 20,
    
    [Parameter(Mandatory = $false)]
    [int]$WaitSeconds = 30
)

function Write-Log($Message) {
    $logEntry = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Message"
    Write-Host $logEntry
}

try {
    Write-Log "Starting SQL Server readiness check..."
    Write-Log "Server: $SqlServerName"
    Write-Log "Username: $SqlAdminUsername"
    Write-Log "Max Attempts: $MaxAttempts"
    Write-Log "Wait Between Attempts: $WaitSeconds seconds"
    
    $attempt = 0
    $connected = $false
    
    # Use System.Data.SqlClient for connectivity test (no SqlServer module required)
    do {
        $attempt++
        Write-Log "Connection attempt $attempt of $MaxAttempts..."
        
        try {
            # Use .NET SqlConnection for basic connectivity test
            $connectionString = "Server=$SqlServerName;Database=master;User Id=$SqlAdminUsername;Password=" + $SqlAdminPassword + ";TrustServerCertificate=True;Connection Timeout=10;"
            $encodedConnectionString = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($connectionString))
            Write-Log "Using base64-encoded connection string: $encodedConnectionString"
            $connection = New-Object System.Data.SqlClient.SqlConnection($connectionString)
            $connection.Open()
            
            $command = $connection.CreateCommand()
            $command.CommandText = "SELECT @@SERVERNAME as ServerName, SUSER_NAME() as CurrentUser, @@VERSION as Version"
            $reader = $command.ExecuteReader()
            
            if ($reader.Read()) {
                $serverNameResult = $reader["ServerName"]
                $currentUser = $reader["CurrentUser"] 
                $version = $reader["Version"]
                
                Write-Log "✅ SQL Server connection successful!"
                Write-Log "Connected to server: $serverNameResult"
                Write-Log "Authenticated as user: $currentUser"
                Write-Log "SQL Server Version: $($version.Split("`n")[0])"
                $connected = $true
            }
            
            $reader.Close()
            $connection.Close()
            
            if ($connected) { 
                Write-Log "SUCCESS: SQL Server is ready and accepting connections"
                break 
            }
        }
        catch {
            Write-Log "Connection attempt failed: $($_.Exception.Message)"
            if ($attempt -lt $MaxAttempts) {
                Write-Log "Waiting $WaitSeconds seconds before next attempt..."
                Start-Sleep -Seconds $WaitSeconds
            }
        }
    } while ($attempt -lt $MaxAttempts)
    
    if (-not $connected) {
        $errorMsg = "Failed to connect to SQL Server after $MaxAttempts attempts. Please check VM status and network connectivity."
        Write-Log "ERROR: $errorMsg"
        throw $errorMsg
    }
    
    Write-Log "SQL Server readiness check completed successfully"
    
} catch {
    Write-Log "ERROR: SQL Server readiness check failed: $($_.Exception.Message)"
    throw
}
