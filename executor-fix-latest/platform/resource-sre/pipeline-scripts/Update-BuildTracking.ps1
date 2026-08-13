param(
    [Parameter(Mandatory = $true)]
    [string]$StorageAccountName,
    
    [Parameter(Mandatory = $true)]
    [string]$SasTokenEnvironments,
    
    [Parameter(Mandatory = $true)]
    [string]$SasTokenServices,
    
    [Parameter(Mandatory = $true)]
    [string]$SasTokenBuilds,
    
    [Parameter(Mandatory = $true)]
    [string]$Environment,
    
    [Parameter(Mandatory = $true)]
    [string]$ServiceName,
    
    [Parameter(Mandatory = $true)]
    [string]$BuildId,
    
    [Parameter(Mandatory = $true)]
    [string]$Commit,
    
    [Parameter(Mandatory = $false)]
    [string]$PullRequest = ""
)

# Helper function to query Azure Table Storage
function Query-Table($table, $filter, $sasToken) {
    $baseUri = "https://$StorageAccountName.table.core.windows.net/$table"
    $filterParam = if ($filter) { "()?`$filter=$([System.Web.HttpUtility]::UrlEncode($filter))&" } else { "?" }
    $uri = $baseUri + $filterParam + $sasToken
    
    $response = Invoke-RestMethod -Uri $uri -Headers @{"Accept" = "application/json;odata=nometadata"}
    return $response.value
}

# Helper function to extract PR number from commit message
function Get-PrNumber($commitSha) {              
    # Try to get commit subject, suppressing all errors
    try {
        $subject = git log -1 --pretty=format:"%s" $commitSha 2>&1
        # Check if git returned an error
        if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($subject)) {
            Write-Host "Commit '$commitSha' not in local git history (shallow checkout)"
            return $null
        }
        
        # Look for #X pattern where X is a number
        if ($subject -match '#(\d+)') {
            return $matches[1]
        }
        
        Write-Host "No PR number found in commit subject: '$subject'"
        return $null
    } catch {
        Write-Warning "Error retrieving commit subject: $($_.Exception.Message)"
        return $null
    }
}

# Step 1: Get environment PartitionKey
$env = Query-Table "AilevateEnvironments" "Name eq '$Environment'" $SasTokenEnvironments
if (!$env) {
    Write-Error "Environment '$Environment' not found"
    exit 1
}
Write-Host "Found environment: $($env[0].PartitionKey)"

# Step 2: Get or create service PartitionKey
$svc = Query-Table "AilevateServices" "Name eq '$ServiceName'" $SasTokenServices
if (!$svc) {
    Write-Host "Service '$ServiceName' not found, creating..."
    $newPartitionKey = (New-Guid).Guid
    $newRowKey = (New-Guid).Guid
    $serviceEntity = @{
        PartitionKey = $newPartitionKey
        RowKey       = $newRowKey
        Name         = $ServiceName
    } | ConvertTo-Json -Compress
    
    $createUri = "https://$StorageAccountName.table.core.windows.net/AilevateServices?$SasTokenServices"
    Invoke-RestMethod -Uri $createUri -Method Post -Body $serviceEntity -Headers @{
        "Content-Type" = "application/json"
        "Accept"       = "application/json;odata=nometadata"
    } | Out-Null
    
    $svc = @{ PartitionKey = $newPartitionKey }
    Write-Host "Created service with PartitionKey: $newPartitionKey"
} else {
    Write-Host "Found service: $($svc[0].PartitionKey)"
}

# Step 3: Update or create build record
$envPartitionKey = $env[0].PartitionKey
$svcPartitionKey = $svc[0].PartitionKey
$buildFilter = "Environment eq '$envPartitionKey' and Service eq '$svcPartitionKey'"
$build = Query-Table "AilevateBuildPerEnvironment" $buildFilter $SasTokenBuilds
Write-Host "Build information retrieved successfully."

# Extract PR number from commit message or use provided parameter
if ([string]::IsNullOrWhiteSpace($PullRequest)) {
    Write-Host "No PR number provided, extracting from commit message..."
    $prNumber = Get-PrNumber $Commit
    if ($prNumber) {
        Write-Host "Found PR number: #$prNumber"
    } else {
        $prNumber = "Unknown"
        Write-Host "PR number not found, using: $prNumber"
    }
} else {
    $prNumber = $PullRequest
    Write-Host "Using provided PR number: #$prNumber"
}

# Prepare build entity
$buildPartitionKey = if ($build) { $build[0].PartitionKey } else { (New-Guid).Guid }
$buildRowKey = if ($build) { $build[0].RowKey } else { (New-Guid).Guid }
$buildEntity = @{
    PartitionKey = $buildPartitionKey
    RowKey       = $buildRowKey
    Environment  = $envPartitionKey
    Service      = $svcPartitionKey
    Build        = $BuildId
    Commit       = $Commit
    PullRequest  = $prNumber
}

$buildEntityJson = $buildEntity | ConvertTo-Json -Compress

# Determine URI and method
if ($build) {
    $buildUri = "https://$StorageAccountName.table.core.windows.net/AilevateBuildPerEnvironment(PartitionKey='$buildPartitionKey',RowKey='$buildRowKey')?$SasTokenBuilds"
    $method = "Merge"
    $headers = @{
        "Content-Type" = "application/json"
        "Accept"       = "application/json;odata=nometadata"
        "If-Match"     = "*"
    }
    Write-Host "Updating existing build record..."
} else {
    $buildUri = "https://$StorageAccountName.table.core.windows.net/AilevateBuildPerEnvironment?$SasTokenBuilds"
    $method = "Post"
    $headers = @{
        "Content-Type" = "application/json"
        "Accept"       = "application/json;odata=nometadata"
    }
    Write-Host "Creating new build record..."
}

Invoke-RestMethod -Uri $buildUri -Method $method -Body $buildEntityJson -Headers $headers | Out-Null

$prDisplay = if ($prNumber -ne "Unknown") { "#$prNumber" } else { $prNumber }
Write-Host "Build tracking updated successfully - Build: $BuildId, Commit: $Commit, PR: $prDisplay"
