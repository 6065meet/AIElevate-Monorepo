param($Timer)

# ======================================================
# CONFIG (set in Function App → Configuration)
# ======================================================
# Fixed resource group and storage account and container holding desired/* and state/* blobs
$rg         = "sre-store"
$sa         = "cddispatcher"
$container  = "deploy-queue"

# Logic App URL (must be configured in Function App → Application Settings)
$laUrl      = $env:D2S_LA_URL

# Storage account subscription ID (comes from environment var; if missing, use current context)
$subId     = if ($env:D2S_LA_SUB_ID) { $env:D2S_LA_SUB_ID } else { (Get-AzContext).Subscription.Id }

# Logging: "0" = minimal (only Info/Warn/Error), "1" = includes Diag()
$logVerbose = if ($env:D2S_LOG_VERBOSE) { $env:D2S_LOG_VERBOSE } else { "0" }

# Optional Logic App header (if your LA expects a shared secret header)
$laHeaderName  = $env:D2S_LA_HEADER_NAME
$laHeaderValue = $env:D2S_LA_HEADER_VALUE

# ======================================================================
# MODULES & AUTH
# ======================================================================
Import-Module Az.Accounts -ErrorAction Stop
Import-Module Az.Storage  -ErrorAction Stop

Connect-AzAccount -Identity -ErrorAction Stop | Out-Null
Set-AzContext -SubscriptionId $subId -ErrorAction Stop | Out-Null

# ======================================================================
# LOG HELPERS
# ======================================================================
function Info([string]$m){ Write-Host    "[Info]  $m" }
function Warn([string]$m){ Write-Warning "[Warn]  $m" }
function Err ([string]$m){ Write-Error   "[Error] $m" }
function Diag([string]$m){ if($logVerbose -eq "1"){ Write-Host "[Diag]  $m" } }

# ======================================================================
# STORAGE HELPERS
# ======================================================================
function Get-SAContext {
  param(
    [Parameter(Mandatory)][string]$ResourceGroupName,
    [Parameter(Mandatory)][string]$StorageAccountName
  )
  $saObj = Get-AzStorageAccount -ResourceGroupName $ResourceGroupName -Name $StorageAccountName -ErrorAction Stop
  return $saObj.Context
}

# Read a blob into a string (UTF-8) using the SDK stream
function Get-BlobText {
  param(
    [Parameter(Mandatory)]$Context,
    [Parameter(Mandatory)][string]$BlobName
  )
  $blob = Get-AzStorageBlob -Context $Context -Container $container -Blob $BlobName -ErrorAction SilentlyContinue
  if(-not $blob){ return $null }
  $stream = $blob.ICloudBlob.OpenRead()
  try {
    $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::UTF8)
    try   { return $reader.ReadToEnd() }
    finally { $reader.Dispose() }
  } finally { $stream.Dispose() }
}

# Write a string to a blob (UTF-8) using the same SDK objects as reads
function Put-BlobText {
  param(
    [Parameter(Mandatory)]$Context,
    [Parameter(Mandatory)][string]$BlobName,
    [Parameter(Mandatory)][string]$Text
  )
  # Resolve the exact container/blob via the SDK
  $containerRef = (Get-AzStorageContainer -Context $Context -Name $container -ErrorAction Stop).CloudBlobContainer
  $blobRef      = $containerRef.GetBlockBlobReference($BlobName)

  # Upload from memory stream (avoids AzCopy/temp files; works across Az versions)
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($Text)
  $ms    = New-Object System.IO.MemoryStream(,$bytes)
  try {
    $blobRef.UploadFromStream($ms)
    $blobRef.Properties.ContentType = "application/json; charset=utf-8"
    $blobRef.SetProperties()
  }
  finally {
    $ms.Dispose()
  }
}

# ======================================================================
# LOGIC APP INVOCATION
# ======================================================================
function Invoke-LogicApp {
  param(
    [Parameter(Mandatory)][string]$Service,
    [Parameter(Mandatory)][int]$BuildId,
    [Parameter(Mandatory)][string]$Commit
  )
  if(-not $laUrl){ throw "LA_URL is not configured." }

  $payload = @{
    service        = $Service
    build_id       = $BuildId
    commit         = $Commit
    environment    = "staging"
    who            = "staging-time-gate"
    happenedAt     = (Get-Date).ToUniversalTime().ToString("o")
  } | ConvertTo-Json -Depth 5

  $headers = @{ "Content-Type" = "application/json" }
  if ($laHeaderName -and $laHeaderValue) { $headers[$laHeaderName] = $laHeaderValue }

  $max=3
  for($i=1; $i -le $max; $i++){
    try{
      Invoke-RestMethod -Uri $laUrl -Method Post -Headers $headers -Body $payload -ErrorAction Stop | Out-Null
      return
    }
    catch{
      if($i -eq $max){ throw }
      Start-Sleep -Seconds ([Math]::Pow(2,$i))   # 2s, 4s backoff
    }
  }
}

# ======================================================================
# MAIN
# ======================================================================
try{
  $ctx = Get-SAContext -ResourceGroupName $rg -StorageAccountName $sa
  Diag ("BlobEndpoint: {0}  Account: {1}" -f $ctx.BlobEndPoint, $ctx.StorageAccountName)
  Diag ("Container: {0}" -f $container)

  # Log current UTC timestamp for audit purposes
  $utcNow = (Get-Date).ToUniversalTime()
  Info ("Current UTC time: {0:yyyy-MM-dd HH:mm:ss}" -f $utcNow)

  # List ALL (works with HNS), then client-filter desired/*
  $all = Get-AzStorageBlob -Context $ctx -Container $container -ErrorAction Stop
  Info ("Total blobs in '{0}': {1}" -f $container, $all.Count)
  if($logVerbose -eq "1"){ $all | Select-Object -First 15 -Expand Name | ForEach-Object{ Write-Host "  - $_" } }

  $desired = foreach($x in $all){
    $n = [string]$x.Name
    if([string]::IsNullOrWhiteSpace($n)){ continue }
    $n = $n.TrimStart()
    if($n.StartsWith('desired/')){ $x }
  }

  $desiredCount = @($desired).Count
  Info ("desired/* count: {0}" -f $desiredCount)
  if($desiredCount -eq 0){ Info "No desired/* blobs found. Nothing to do."; return }

  foreach($b in $desired){
    try{
      $blobName = [string]$b.Name # e.g. desired/service-ai-data
      $service  = Split-Path -Path $blobName -Leaf

      # --- desired intent (JSON) ---
      $intentRaw = Get-BlobText -Context $ctx -BlobName $blobName
      if(-not $intentRaw){ Warn "[$service] Empty or unreadable '$blobName'"; continue }
      try   { $intent = $intentRaw | ConvertFrom-Json -ErrorAction Stop }
      catch { Warn "[$service] Invalid JSON"; continue }

      if ([string]::IsNullOrWhiteSpace($intent.build_id)) { Warn "[$service] Missing build_id"; continue }
      $buildId = [int]$intent.build_id
      $commit  = [string]$intent.commit

      # --- idempotency state ---
      $statePath = "state/$service.json"
      $state = @{ lastTriggeredBuildId = 0; lastTriggeredCommit = ""; happenedAt = $null }
      $stateRaw = Get-BlobText -Context $ctx -BlobName $statePath
      if($stateRaw){ try{ $state = $stateRaw | ConvertFrom-Json } catch{} }

      # Log current desired vs state (helps verify idempotency quickly)
      Info ("[$service] desired build_id={0} | state last={1}" -f $buildId, [int]$state.lastTriggeredBuildId)

      # Short-circuit: if same build_id, nothing to do
      if([int]$state.lastTriggeredBuildId -eq $buildId){
        Diag ("[$service] Already triggered build {0}; skipping." -f $buildId)
        continue
      }

      # --- minimal anti-duplicate guard ---
      Start-Sleep -Milliseconds (Get-Random -Minimum 200 -Maximum 600)

      # re-read state immediately before dispatch; if another instance already wrote it, skip
      $stateRaw2 = Get-BlobText -Context $ctx -BlobName $statePath
      if($stateRaw2){
        try { $state2 = $stateRaw2 | ConvertFrom-Json } catch { $state2 = $null }
        if($state2 -and [int]$state2.lastTriggeredBuildId -eq $buildId){
          Diag ("[$service] Another instance already dispatched build {0}; skipping." -f $buildId)
          continue
        }
      }

      # --- dispatch to Logic App ---
      Invoke-LogicApp -Service $service -BuildId $buildId -Commit $commit
      Info ("[$service] 🚀 Dispatched build {0} to Logic App" -f $buildId)

      # --- update state (reliable write via SDK) ---
      $newState = @{
        lastTriggeredBuildId = $buildId
        lastTriggeredCommit  = $commit
        happenedAt           = (Get-Date).ToUniversalTime().ToString("o")
      } | ConvertTo-Json
      Put-BlobText -Context $ctx -BlobName $statePath -Text $newState

      # verify the write landed
      $verifyRaw = Get-BlobText -Context $ctx -BlobName $statePath
      if ($verifyRaw) {
        try { $v = $verifyRaw | ConvertFrom-Json } catch { $v = $null }
        if ($v) { Info ("[$service] state updated → last={0}" -f [int]$v.lastTriggeredBuildId) }
        else    { Warn ("[$service] state read-back JSON parse failed") }
      } else {
        Warn ("[$service] state read-back failed (null)")
      }
    }
    catch{
      Err ("[{0}] Unhandled error: {1}" -f $b.Name, $_.Exception.Message)
    }
  }
}
catch{
  Err ("Fatal error: {0}" -f $_.Exception.Message)
  throw
}
