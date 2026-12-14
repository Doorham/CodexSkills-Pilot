[CmdletBinding()]
param([switch]$PrivateOnly)
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
function Test-AvstateRuntime([string]$Path) {
    if (-not $Path -or -not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $false }
    $versions = & $Path --list-runtimes
    return $LASTEXITCODE -eq 0 -and ($versions -match '^Microsoft\.NETCore\.App 8\.')
}
$root=Join-Path $env:LOCALAPPDATA 'Codex\wow-alterac-valley'
$dir=Join-Path $root 'runtime-8.0.34-x64'
$exe=Join-Path $dir 'dotnet.exe'
if (-not $PrivateOnly) {
    $candidates=@((Join-Path $env:ProgramFiles 'dotnet\dotnet.exe'),(Join-Path $root 'dotnet\dotnet.exe'))
    $hostPath=Get-Command dotnet.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
    foreach($item in ($candidates+@($hostPath) | Select-Object -Unique)){
        if(Test-AvstateRuntime $item){return $item}
    }
}
if(Test-AvstateRuntime $exe){return $exe}
$mutex=[Threading.Mutex]::new($false,'Local\Codex.Avstate.Runtime8')
$locked=$false
try {
    try{$locked=$mutex.WaitOne([TimeSpan]::FromMinutes(3))}catch [System.Threading.AbandonedMutexException]{$locked=$true}
    if(-not $locked){throw 'Runtime setup is already running.'}
    if(Test-AvstateRuntime $exe){return $exe}
    $null=New-Item -Type Directory -Path $root -Force
    $temp=Join-Path $root ([guid]::NewGuid().ToString('N'))
    $zip="$temp.zip"
    $expected='d86d165a29dcdb71df23dd150a3fc5db6386fa55da5cb18c0c22889a0dab5071a3a2d852572e6cebfecf12b489870ac76243ae35665a746ed5b1011e7c68979d'
    [Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    try {
        foreach($origin in 'https://builds.dotnet.microsoft.com/dotnet','https://dotnetcli.blob.core.windows.net/dotnet'){
            try{
                Invoke-WebRequest -UseBasicParsing -Uri "$origin/Runtime/8.0.34/dotnet-runtime-8.0.34-win-x64.zip" -OutFile $zip -TimeoutSec 180
                if((Get-FileHash -LiteralPath $zip -Algorithm SHA512).Hash -ne $expected){throw 'Runtime SHA512 mismatch.'}
                break
            }catch{if($origin -like '*blob.core*'){throw}}
        }
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        [IO.Compression.ZipFile]::ExtractToDirectory($zip,$temp)
        if(-not (Test-AvstateRuntime (Join-Path $temp 'dotnet.exe'))){throw 'Runtime verification failed.'}
        if(Test-Path -LiteralPath $dir){[IO.Directory]::Move($dir,"$dir.previous-$([guid]::NewGuid().ToString('N'))")}
        [IO.Directory]::Move($temp,$dir)
    } finally {
        if(Test-Path -LiteralPath $zip){Remove-Item -LiteralPath $zip}
    }
    return $exe
}finally{if($locked){$mutex.ReleaseMutex()};$mutex.Dispose()}
