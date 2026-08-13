# Restore-Database.ps1

# Validate required variables
$required = @($SqlServerName, $SqlAdminUsername, $SqlAdminPassword, $MdfFile, $LdfFile, $BackupFolder, $DatabaseName)
if ($required | Where-Object { [string]::IsNullOrWhiteSpace($_) }) {
    Write-Log "ERROR: Missing required variables"
    throw "Required variables not set"
}

# Simple logging function
$logFile = "C:\database-restore.txt"
function Write-Log($msg) {
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Write-Host $msg
    "[$timestamp] $msg" | Out-File -FilePath $logFile -Append -Encoding UTF8
}

try {
    "=== Database Restoration Started ===" | Out-File -FilePath $logFile -Encoding UTF8

    # Connection string and helper function
    $cs = "Server=$SqlServerName;Database=master;User Id=$SqlAdminUsername;Password=$SqlAdminPassword;TrustServerCertificate=True;Connection Timeout=30;"
    function Invoke-Sql($query, $timeout = 60) {
        $conn = New-Object System.Data.SqlClient.SqlConnection($cs)
        $conn.Open()
        $cmd = $conn.CreateCommand()
        $cmd.CommandText = $query
        $cmd.CommandTimeout = $timeout
        $cmd.ExecuteNonQuery() | Out-Null
        $conn.Close()
    }
        
    # Set proper permissions for SQL Server service account
    Write-Log "Setting file permissions for SQL Server access..."
    try {
        # Common SQL Server service accounts
        $sqlServiceAccounts = @(
            "NT SERVICE\MSSQLSERVER",
            "NT SERVICE\SQLSERVERAGENT", 
            "NT AUTHORITY\NETWORK SERVICE",
            "NT AUTHORITY\LOCAL SERVICE"
        )
        
        # Grant permissions to backup folder and files
        foreach ($account in $sqlServiceAccounts) {
            Write-Log "Granting permissions to: $account"
            & icacls $BackupFolder /grant "${account}:(OI)(CI)F" /T 2>$null
            & icacls "$($BackupFolder)$MdfFile" /grant "${account}:F" 2>$null
            & icacls "$($BackupFolder)$LdfFile" /grant "${account}:F" 2>$null
        }
        Write-Log "✅ Permissions set successfully"
    }
    catch {
        Write-Log "⚠️ Warning: Could not set some permissions - $($_.Exception.Message)"
    }
    
    # Drop existing database
    Write-Log "Dropping existing database if exists..."
    Invoke-Sql "IF EXISTS (SELECT 1 FROM sys.databases WHERE name = '$DatabaseName') BEGIN ALTER DATABASE [$DatabaseName] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [$DatabaseName]; END"
    
    # Restore database
    Write-Log "Attaching database..."
    Invoke-Sql "CREATE DATABASE [$DatabaseName] ON (FILENAME = '$($BackupFolder)$MdfFile'), (FILENAME = '$BackupFolder$LdfFile') FOR ATTACH" -timeout 300

    Write-Log "✅ Database restoration completed successfully!"
    
} catch {
    Write-Log "❌ ERROR: $($_.Exception.Message)"
    exit 1
}
