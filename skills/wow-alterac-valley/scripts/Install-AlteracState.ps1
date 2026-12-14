param([string]$GameRoot,[string]$Bundle,[ValidateSet('AlteracState','AVRevivalKeys')][string]$Addon='AlteracState')

$ErrorActionPreference = 'Stop'
if(-not $Bundle){$Bundle=Split-Path $PSScriptRoot -Parent}
$source = if($Addon -eq 'AlteracState'){Join-Path $Bundle 'assets\AlteracState'}else{Join-Path $Bundle 'scripts\RevivalKeys\AVRevivalKeys'}
if (-not (Test-Path -LiteralPath (Join-Path $source "$Addon.toc") -PathType Leaf)) {
    throw "Missing $Addon files."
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
    if ($clients.Count -eq 0) {
        $clients=@([IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -eq 'Fixed' -and $_.IsReady } | ForEach-Object {
            $drive=$_.RootDirectory.FullName
            foreach ($sub in 'World of Warcraft\_forever_', 'Games\World of Warcraft\_forever_', 'Program Files (x86)\World of Warcraft\_forever_','Program Files\World of Warcraft\_forever_') {
                $directory=Join-Path $drive $sub
                if(Test-Path -LiteralPath (Join-Path $directory 'Wow.exe') -PathType Leaf){$directory}
            }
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
$destination = Join-Path $addons $Addon
$files = @(Get-ChildItem -LiteralPath $source -Recurse -File)

$legacyTextHashes = @{
    'AVRevivalKeys.lua' = @(
        '815a4f41534abd59b0ac79395c320b7a5af6ebbb4d12ecc5f9f4a12db2dd165e'
        'ac72b88b40f64aade5afdea3db2adcc0091c4a77b72a997b04b78b5505995c27'
        '464bb35785bab97c6a131a456b6d5ffa406b17fe912300bc77879ff5de37ffe4' # 0.1.7
    )
    'AVRevivalKeys.toc' = @('db88816667c1c82ff5da26261d5ab7f47190ae3f33ee60f54760cd38e26a3573','11ced84eb845ad7525f96f4927c908fc9bd1d8eb5793afa71968e491440cb685','01d6d94fc5f988ce7abd4590f7127bb5b8b17ade4c42fe23ef64a119fd4c701a')
    'Revival.lua' = @(
        '8183265d9df5e74545a8c67896deb5ad088dfa1cf57df55b4d3e7e4bfe02d31e'
    )
    'AlteracState.lua' = @(
        '4b662bb583a563abed31df6ca53bc31ca86322c8a85d993604ee48af43a7da33'

        '2c456ace9af9913a813fc7fcec1efba9d033ba0d4661286e1c147ed480fbb103' # Original release
        'bd8770f3e86f3244625e4da793a72604c3b1f01fd377f797edede982aebdd454' # Inline revival preview
    )
    'AlteracState.toc' = @(
        'c8aae147a5820396f0db18c7f5a17d0385e8e044a1f4ce6f7781eef992791cf8' # Local settings preview
        '8058e3218a1a6bf2fad65a6e8f27fc5c9f4d03809b6361db0f43e804d672e9f7'
        'a467ea78c60ccd9fb287cf07dfbccbcb276b1b08756aef4ef5bca6f9819ad72b','37dce64ecc727e4fc1436c24bcc1c18dcf75e92c1e97cffe251ba7533ef4c707','fcb36a535c53cbeee5f7b127b8c909304b7eaea3b400c6d6e0629f96a71181e7')
}

function Get-NormalizedTextHash([string]$Path) {
    $contents = [IO.File]::ReadAllText($Path, [Text.Encoding]::UTF8).Replace("`r`n", "`n")
    $algorithm = [Security.Cryptography.SHA256]::Create()
    try {
        $bytes = [Text.Encoding]::UTF8.GetBytes($contents)
        return [BitConverter]::ToString($algorithm.ComputeHash($bytes)).Replace('-', '').ToLowerInvariant()
    }
    finally { $algorithm.Dispose() }
}

$existing = Test-Path -LiteralPath $destination -PathType Container
if ($existing) {
    $addonDirectory = Get-Item -LiteralPath $destination
    if ($addonDirectory.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw "Existing $Addon is a junction or symbolic link: $destination"
    }

    if(@(Get-ChildItem -LiteralPath $destination -Force -Recurse -Attributes ReparsePoint).Count){throw "Refusing redirected files under $destination"}
    $changes = @()
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($source.Length + 1)
        $installed = Join-Path $destination $relative
        if (Test-Path -LiteralPath $installed -PathType Leaf) {
            if ((Get-FileHash -LiteralPath $installed).Hash -eq (Get-FileHash -LiteralPath $file.FullName).Hash) {
                continue
            }
            if ($legacyTextHashes.ContainsKey($relative)) {
                $installedHash = Get-NormalizedTextHash $installed
                if ($installedHash -eq (Get-NormalizedTextHash $file.FullName)) {
                    continue
                }
                if ($installedHash -in $legacyTextHashes[$relative]) {
                    $changes += $relative
                    continue
                }
            }
        }
        elseif (-not (Test-Path -LiteralPath $installed)) {
            $changes += $relative
            continue
        }
        throw "Existing $Addon differs at '$relative': $destination"
    }
    if ($changes.Count -eq 0) {
        @{ state = 'already_installed'; path = $destination } | ConvertTo-Json -Compress
        return
    }
}

$null = New-Item -ItemType Directory -Path $addons -Force
$stage = Join-Path $addons ('.alterac-state-' + [guid]::NewGuid().ToString('N'))
try {
    Copy-Item -LiteralPath $source -Destination $stage -Recurse
    if ($existing) {
        # Stage the assets first and switch the load list last. Each completed step can be retried.
        $ordered = @($changes | Where-Object {$_ -notlike '*.toc'}) + @($changes | Where-Object {$_ -like '*.toc'})
        foreach ($relative in $ordered) {
            $stagedFile = Join-Path $stage $relative
            $installed = Join-Path $destination $relative
            $null=New-Item -Type Directory -Path (Split-Path $installed -Parent) -Force
            if (Test-Path -LiteralPath $installed -PathType Leaf) {
                [IO.File]::Replace($stagedFile, $installed, ($stagedFile + '.previous'))
            }
            else {
                [IO.File]::Move($stagedFile, $installed)
            }
        }
        $state = 'updated'
    }
    else {
        [IO.Directory]::Move($stage, $destination)
        $state = 'installed'
    }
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
@{ state = $state; path = $destination } | ConvertTo-Json -Compress
