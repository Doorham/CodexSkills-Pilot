[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Prepare','Listen','InstallAddon','SelfTest')]
    [string]$Action,
    [string]$GameRoot,
    [switch]$Alterac,
    [switch]$SkipReceiver
)
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$installer=Join-Path $PSScriptRoot 'Install-AlteracState.ps1'
if($Action -eq 'InstallAddon'){
    & $installer -GameRoot $GameRoot
    return
}
$manifest=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'components.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$latest='not_checked'
if($Action -eq 'Prepare'){
    [Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    try {
        $r=Invoke-RestMethod -Uri 'https://api.github.com/repos/Doorham/CodexSkills-Pilot/releases/latest' -TimeoutSec 12
        if($r.tag_name -match '^wow-alterac-valley-v(\d+\.\d+\.\d+)$'){$latest=$Matches[1]}
    }catch{$latest='unverified'}
    if($latest -match '^\d' -and [version]$latest -gt [version]$manifest.version){
        throw "Newer release $latest available. Update this Skill via its original channel and re-run Prepare."
    }
}
$bundle=& (Join-Path $PSScriptRoot 'Get-Components.ps1')
$keys=Join-Path $bundle 'scripts\RevivalKeys'
$module=Join-Path $PSScriptRoot 'control.mjs'
$receiver=Join-Path $bundle 'scripts\Receiver\AlteracStateReceiver.exe'
if($Action -eq 'SelfTest'){
    & (Join-Path $keys 'RevivalKeys.exe') --test
    if($LASTEXITCODE -ne 0){throw 'Self-test failed'}
    return
}
if($Action -eq 'Listen' -or $Alterac -or -not $SkipReceiver){
    $dotnet=& (Join-Path $PSScriptRoot 'Get-AvstateDotnet.ps1')
}else{
    $dotnet=$null
    $receiver=$null
}
if($Action -eq 'Prepare'){
    $selftest=& (Join-Path $keys 'RevivalKeys.exe') --test
    if($LASTEXITCODE -ne 0 -or -not ($selftest -match 'PASS:')){throw 'RevivalKeys test failed. Check 64-bit Windows and .NET Framework 4.8.'}
}
$addon=& $installer -GameRoot $GameRoot -Bundle $bundle | ConvertFrom-Json
if($Action -eq 'Prepare'){
    $client=Split-Path (Split-Path (Split-Path $addon.path -Parent) -Parent) -Parent
    $controls=& $installer -GameRoot $client -Bundle $bundle -Addon AVRevivalKeys | ConvertFrom-Json
    foreach($name in 'AVRevivalKeys','AlteracState'){
        $check=& $installer -GameRoot $client -Bundle $bundle -Addon $name | ConvertFrom-Json
        if($check.state -ne 'already_installed'){throw "Incomplete verification: $name"}
    }
    [ordered]@{
       state='files_ready';version=$manifest.version;latest=$latest
       addon=$addon.state;path=$addon.path;keys=$controls.state;keyPath=$controls.path
       dotnet=$dotnet;receiver=$receiver;sessionModule=([uri]$module).AbsoluteUri
       sessionGuide=(Get-ChildItem -LiteralPath $keys -Filter '*.md' -File | Select-Object -First 1 -ExpandProperty FullName)
       reloadRequired=($addon.state -ne 'already_installed' -or $controls.state -ne 'already_installed')
       setupCommand='/avstate setup';setupExpected='[AlteracState] 4/4'
       liveCheckRequired=$true
    } | ConvertTo-Json -Compress
    return
}
if($addon.state -in @('installed','updated')){
    [ordered]@{ component='addon';state=$addon.state;path=$addon.path } | ConvertTo-Json -Compress
}
$oldRoot=$env:DOTNET_ROOT_X64
try {
    $env:DOTNET_ROOT_X64=Split-Path -LiteralPath $dotnet
    & $receiver --listen
    exit $LASTEXITCODE
}finally{$env:DOTNET_ROOT_X64=$oldRoot}
