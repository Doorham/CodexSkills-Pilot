[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Prepare', 'Listen', 'InstallAddon')]
    [string]$Action,

    [string]$GameRoot
)

$ErrorActionPreference = 'Stop'
$addonInstaller = Join-Path $PSScriptRoot 'Install-AlteracState.ps1'
$addonResult = & $addonInstaller -GameRoot $GameRoot
if ($Action -eq 'InstallAddon') {
    $addonResult
    exit 0
}

$addon = $addonResult | ConvertFrom-Json
if ($Action -eq 'Listen' -and $addon.state -in @('installed', 'updated')) {
    [ordered]@{ component = 'addon'; state = $addon.state; path = $addon.path } | ConvertTo-Json -Compress
}

$dotnet = & (Join-Path $PSScriptRoot 'Get-AvstateDotnet.ps1')
if ($Action -eq 'Prepare') {
    [ordered]@{ state = 'ready'; addon = $addon.state; path = $addon.path } | ConvertTo-Json -Compress
    exit 0
}

$oldRoot = $env:DOTNET_ROOT_X64
try {
    $env:DOTNET_ROOT_X64 = Split-Path -LiteralPath $dotnet
    & (Join-Path $PSScriptRoot 'Receiver\AlteracStateReceiver.exe') --listen
    exit $LASTEXITCODE
}
finally { $env:DOTNET_ROOT_X64 = $oldRoot }
