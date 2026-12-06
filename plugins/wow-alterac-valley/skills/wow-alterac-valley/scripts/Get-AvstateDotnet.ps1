$ErrorActionPreference = 'Stop'

function Test-AvstateRuntime([string]$Path) {
    if (-not $Path -or -not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $false }
    $versions = & $Path --list-runtimes
    return $LASTEXITCODE -eq 0 -and ($versions -match '^Microsoft\.NETCore\.App 8\.')
}

$privateRoot = Join-Path $env:LOCALAPPDATA 'Codex\wow-alterac-valley\dotnet'
$privateHost = Join-Path $privateRoot 'dotnet.exe'
$installedHost = Get-Command dotnet.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
$standardHost = Join-Path $env:ProgramFiles 'dotnet\dotnet.exe'
foreach ($candidate in @($standardHost, $installedHost, $privateHost) | Select-Object -Unique) {
    if (Test-AvstateRuntime $candidate) { return $candidate }
}

$lock = [Threading.Mutex]::new($false, 'Local\Codex.Avstate.Runtime8')
$locked = $false
try {
    try { $locked = $lock.WaitOne([TimeSpan]::FromMinutes(2)) }
    catch [System.Threading.AbandonedMutexException] { $locked = $true }
    if (-not $locked) { throw 'Timed out waiting for the Skill runtime setup.' }

    if (-not (Test-AvstateRuntime $privateHost)) {
        $null = New-Item -ItemType Directory -Path $privateRoot -Force
        $installer = Join-Path $privateRoot 'dotnet-install.ps1'
        try {
            # https://learn.microsoft.com/dotnet/core/tools/dotnet-install-script
            Invoke-WebRequest -UseBasicParsing -Uri 'https://dot.net/v1/dotnet-install.ps1' -OutFile $installer
            $installOutput = & $installer -Channel 8.0 -Runtime dotnet -InstallDir $privateRoot -NoPath
            if (-not (Test-AvstateRuntime $privateHost)) {
                throw ".NET Runtime 8 setup failed. $($installOutput | Select-Object -Last 5 | Out-String)"
            }
        }
        finally {
            if (Test-Path -LiteralPath $installer -PathType Leaf) { Remove-Item -LiteralPath $installer }
        }
    }
    return $privateHost
}
finally {
    if ($locked) { $lock.ReleaseMutex() }
    $lock.Dispose()
}
