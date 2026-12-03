param(
  # Read-only: confirms the token works and shows the server repository.
  [switch]$CheckOnly,
  [int]$TimeoutSeconds = 180
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Get-Setting {
  param([string]$Name, [string]$Default)
  $value = [Environment]::GetEnvironmentVariable($Name)
  # Terminals opened before the variable was saved do not inherit it.
  if (-not $value) { $value = [Environment]::GetEnvironmentVariable($Name, "User") }
  if (-not $value) { $value = $Default }
  return $value
}

$token = Get-Setting "CPANEL_API_TOKEN" ""
$user = Get-Setting "CPANEL_USER" "foggyhex"
$server = Get-Setting "CPANEL_HOST" "foggyhexbcn.com"
$repositoryRoot = "/home/$user/repositories/foggy-hex"

if (-not $token) {
  throw "CPANEL_API_TOKEN is not set. See 'Production' in README.md."
}

function Invoke-CPanel {
  param([string]$Function, [hashtable]$Query = @{})
  $pairs = foreach ($key in $Query.Keys) { "$key=$([Uri]::EscapeDataString($Query[$key]))" }
  $uri = "https://${server}:2083/execute/$Function"
  if ($pairs) { $uri += "?" + ($pairs -join "&") }

  $response = Invoke-RestMethod -Uri $uri -Headers @{ Authorization = "cpanel ${user}:$token" } -TimeoutSec 120
  if ($response -isnot [System.Management.Automation.PSCustomObject]) {
    throw "$Function did not return JSON. Check the host, username and token."
  }
  if ($response.status -ne 1) {
    throw "$Function failed: $($response.errors -join '; ')"
  }
  return $response.data
}

function Get-Field {
  param($Object, [string]$Name)
  if ($null -ne $Object -and $Object.PSObject.Properties[$Name]) { return $Object.$Name }
  return $null
}

$repository = @(Invoke-CPanel "VersionControl/retrieve") |
  Where-Object { (Get-Field $_ "repository_root") -eq $repositoryRoot }
if (-not $repository) {
  throw "cPanel has no Git repository at $repositoryRoot."
}

if ($CheckOnly) {
  Write-Host "Token accepted. Server repository:"
  $repository | Select-Object repository_root, branch, @{ n = "last_update"; e = { Get-Field (Get-Field $_ "last_update") "identifier" } } | Format-List | Out-Host
  return
}

Write-Host "cPanel: updating the deploy branch from the remote..."
Invoke-CPanel "VersionControl/update" @{ repository_root = $repositoryRoot; branch = "deploy" } | Out-Null

Write-Host "cPanel: deploying HEAD..."
$task = Invoke-CPanel "VersionControlDeployment/create" @{ repository_root = $repositoryRoot }
$deployId = [string]$task.deploy_id

$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 3
  $current = @(Invoke-CPanel "VersionControlDeployment/retrieve") |
    Where-Object { [string](Get-Field $_ "deploy_id") -eq $deployId }
  $times = Get-Field $current "timestamps"
  if (Get-Field $times "succeeded") {
    Write-Host "cPanel deployment succeeded."
    return
  }
  if ((Get-Field $times "failed") -or (Get-Field $times "canceled")) {
    throw "cPanel deployment failed. Server log: $(Get-Field $current 'log_path')"
  }
}

throw "cPanel deployment $deployId did not report a result within $TimeoutSeconds seconds. Check Git Version Control in cPanel."
