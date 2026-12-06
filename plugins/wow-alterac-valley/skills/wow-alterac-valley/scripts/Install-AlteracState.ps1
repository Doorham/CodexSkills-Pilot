param([string]$GameRoot)

$ErrorActionPreference = 'Stop'
$source = Join-Path (Split-Path $PSScriptRoot -Parent) 'assets\AlteracState'
if (-not (Test-Path -LiteralPath (Join-Path $source 'AlteracState.toc') -PathType Leaf)) {
    throw 'AlteracState addon files are missing from the skill.'
}
$source = (Get-Item -LiteralPath $source).FullName

if (-not $GameRoot) {
    $clients = @(Get-Process -Name Wow -ErrorAction SilentlyContinue | ForEach-Object {
        if ($_.Path) {
            $directory = Split-Path -LiteralPath $_.Path
            if ((Split-Path -Path $directory -Leaf) -eq '_forever_') { $directory }
        }
    } | Sort-Object -Unique)
    if ($clients.Count -eq 0) {
        $clients = @(@(${env:ProgramFiles(x86)}, $env:ProgramFiles) | Where-Object { $_ } | ForEach-Object {
            $directory = Join-Path $_ 'World of Warcraft\_forever_'
            if (Test-Path -LiteralPath (Join-Path $directory 'Wow.exe') -PathType Leaf) { $directory }
        } | Sort-Object -Unique)
    }
    if ($clients.Count -ne 1) {
        throw 'Provide the verified WoW client directory with -GameRoot.'
    }
    $GameRoot = $clients[0]
}

$client = Get-Item -LiteralPath $GameRoot
$clientExe = Join-Path $client.FullName 'Wow.exe'
if (-not $client.PSIsContainer -or $client.Name -ne '_forever_' -or -not (Test-Path -LiteralPath $clientExe -PathType Leaf)) {
    throw 'Expected the _forever_ client directory containing Wow.exe.'
}
$clientVersion = (Get-Item -LiteralPath $clientExe).VersionInfo.FileVersion
if ($clientVersion -notmatch '^1\.60\.1(?:\.|$)') {
    throw "AlteracState is verified for client 1.60.1 (interface 16001). Found '$clientVersion'."
}

$addons = Join-Path $client.FullName 'Interface\AddOns'
$destination = Join-Path $addons 'AlteracState'
$files = @(Get-ChildItem -LiteralPath $source -Recurse -File)

if (Test-Path -LiteralPath $destination) {
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($source.Length + 1)
        $installed = Join-Path $destination $relative
        if (-not (Test-Path -LiteralPath $installed -PathType Leaf) -or
            (Get-FileHash -LiteralPath $installed).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) {
            throw "Existing AlteracState differs at '$relative': $destination"
        }
    }
    @{ state = 'already_installed'; path = $destination } | ConvertTo-Json -Compress
    return
}

$null = New-Item -ItemType Directory -Path $addons -Force
$stage = Join-Path $addons ('.alterac-state-' + [guid]::NewGuid().ToString('N'))
try {
    Copy-Item -LiteralPath $source -Destination $stage -Recurse
    [IO.Directory]::Move($stage, $destination)
}
finally {
    if (Test-Path -LiteralPath $stage -PathType Container) {
        $staged = Get-Item -LiteralPath $stage
        if ($staged.FullName -eq $stage -and $staged.Parent.FullName -eq $addons -and
            -not ($staged.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            Remove-Item -LiteralPath $staged.FullName -Recurse -Force
        }
    }
}
@{ state = 'installed'; path = $destination } | ConvertTo-Json -Compress
