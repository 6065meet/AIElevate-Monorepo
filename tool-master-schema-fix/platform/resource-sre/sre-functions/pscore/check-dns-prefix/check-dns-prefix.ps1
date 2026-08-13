using namespace System.Net
param($Request, $TriggerMetadata)

$ErrorActionPreference = 'Stop'

# Correlation id
$correlationId = $Request.Headers['x-correlation-id']
if ([string]::IsNullOrWhiteSpace($correlationId)) { $correlationId = [Guid]::NewGuid().ToString() }

function Write-Log {
    param(
        [Parameter(Mandatory=$true)][ValidateSet('INFO','WARN','ERROR')][string]$Level,
        [Parameter(Mandatory=$true)][string]$Message,
        [hashtable]$Data
    )
    $p = @{ ts=(Get-Date).ToString('o'); level=$Level; correlationId=$correlationId; message=$Message }
    if ($Data) { $p.data = $Data }
    Write-Host ($p | ConvertTo-Json -Compress -Depth 10)
}

function Respond-Json {
    param([int]$StatusCode, [hashtable]$Body)
    $Body.correlationId = $correlationId
    Push-OutputBinding -Name Response -Value ([HttpResponseContext]@{
        StatusCode = $StatusCode
        Headers = @{
            "Content-Type"     = "application/json"
            "x-correlation-id" = $correlationId
            "Cache-Control"    = "no-store"
        }
        Body = ($Body | ConvertTo-Json -Depth 10)
    })
}

# Config from App Settings
$dnsZoneName = $env:DNS_ZONE_NAME
$dnsZoneRg   = $env:DNS_ZONE_RESOURCE_GROUP
$sreSubId    = $env:SRE_SUBSCRIPTION_ID

if ([string]::IsNullOrWhiteSpace($dnsZoneName) -or
    [string]::IsNullOrWhiteSpace($dnsZoneRg) -or
    [string]::IsNullOrWhiteSpace($sreSubId)) {

    Write-Log ERROR "Missing required app settings" @{
        DNS_ZONE_NAME = $dnsZoneName
        DNS_ZONE_RESOURCE_GROUP = $dnsZoneRg
        SRE_SUBSCRIPTION_ID = $sreSubId
    }

    Respond-Json 500 @{
        status="error"; code="CONFIG_MISSING"
        message="Set app settings: DNS_ZONE_NAME, DNS_ZONE_RESOURCE_GROUP, SRE_SUBSCRIPTION_ID."
    }
    return
}

# Input: recordName (query or JSON body)
$recordName = $Request.Query.recordName
if (-not $recordName -and $Request.Body) {
    try {
        $b = $Request.Body
        if ($b -is [string]) { $b = $b | ConvertFrom-Json }
        $recordName = [string]$b.recordName
    } catch {
        Respond-Json 400 @{ status="error"; code="INVALID_JSON"; message="Invalid JSON. Expected { ""recordName"": ""test"" }" }
        return
    }
}
if ([string]::IsNullOrWhiteSpace($recordName)) {
    Respond-Json 400 @{ status="error"; code="MISSING_INPUT"; message="recordName is required." }
    return
}

$recordName = $recordName.Trim().TrimEnd('.')
if ($recordName -match '\s' -or $recordName -match '\*') {
    Respond-Json 400 @{ status="error"; code="INVALID_RECORD_NAME"; message="recordName must not contain spaces or '*'." }
    return
}

Write-Log INFO "Request received" @{
    recordName=$recordName; zone=$dnsZoneName; zoneRg=$dnsZoneRg; subscription=$sreSubId; method=$Request.Method
}

# Auth + context
try {
    Import-Module Az.Accounts -ErrorAction Stop
    Import-Module Az.Dns      -ErrorAction Stop

    Connect-AzAccount -Identity -ErrorAction Stop | Out-Null
    Set-AzContext -SubscriptionId $sreSubId -ErrorAction Stop | Out-Null

    $ctx = Get-AzContext
    Write-Log INFO "Authenticated and context set" @{ subscription=$ctx.Subscription.Id; account=$ctx.Account.Id; tenant=$ctx.Tenant.Id }
}
catch {
    Write-Log ERROR "Authentication/context failed" @{ error=$_.Exception.Message }
    Respond-Json 503 @{ status="error"; code="AUTH_FAILED"; message="Managed Identity auth or Set-AzContext failed."; detail=$_.Exception.Message }
    return
}

# Helper: determine if exception represents "record not found"
function Test-IsNotFound {
    param($err)

    # 1) Try to extract Azure error code if present
    try {
        $resp = $err.Exception.Response
        if ($resp -and $resp.Content) {
            $raw = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
            if ($raw) {
                $j = $raw | ConvertFrom-Json -ErrorAction SilentlyContinue
                $code = $j.error.code
                if ($code -in @("ResourceNotFound","NotFound","ParentResourceNotFound")) { return $true }
            }
        }
    } catch {}

    # 2) Fall back to message heuristics (covers older Az module behaviors)
    $m = $err.Exception.Message
    if ($m -match 'does not exist' -or $m -match 'ResourceNotFound' -or $m -match 'not found' -or $m -match 'could not be found') {
        return $true
    }

    return $false
}

# DNS lookup
try {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()

    $rs = Get-AzDnsRecordSet `
        -ResourceGroupName $dnsZoneRg `
        -ZoneName $dnsZoneName `
        -Name $recordName `
        -RecordType A `
        -ErrorAction Stop

    $sw.Stop()

    Write-Log INFO "Record set found" @{
        elapsedMs=$sw.ElapsedMilliseconds
        ttl=$rs.Ttl
        recordCount=@($rs.Records).Count
    }

    Respond-Json 200 @{
        status="occupied"
        available=$false
        fqdn="$recordName.$dnsZoneName"
    }
}
catch {
    if (Test-IsNotFound $_) {
        Write-Log INFO "Record set not found => available" @{ detail=$_.Exception.Message }

        Respond-Json 200 @{
            status="available"
            available=$true
            fqdn="$recordName.$dnsZoneName"
        }
        return
    }

    # Real failure
    Write-Log ERROR "DNS query failed" @{
        detail=$_.Exception.Message
        fqid=$_.FullyQualifiedErrorId
    }

    Respond-Json 500 @{
        status="error"
        code="DNS_QUERY_FAILED"
        message="Failed querying Azure DNS."
        detail=$_.Exception.Message
    }
}
