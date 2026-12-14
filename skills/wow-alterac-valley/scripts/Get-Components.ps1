# Both distribution channels pin the same immutable, versioned package.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
if(-not [Environment]::Is64BitProcess){throw 'Run this Skill with 64-bit PowerShell.'}
$m=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'components.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$root=Join-Path $env:LOCALAPPDATA 'Codex\wow-alterac-valley\releases'
$dest=Join-Path $root $m.tag
$zip=Join-Path $root $m.archive
$base='https://github.com/Doorham/CodexSkills-Pilot/releases/download/'
$api='https://api.github.com/repos/Doorham/CodexSkills-Pilot/releases'
function Test-Bundle([string]$path) {
    if(-not (Test-Path -LiteralPath $path -PathType Container)){return $false}
    if((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw "Refusing a redirected cache $path"}
    $files=@(Get-ChildItem -LiteralPath $path -Force -Recurse -File)
    if($files.Count -ne @($m.files.PSObject.Properties).Count){return $false}
    foreach($file in $files){
        $name=$file.FullName.Substring($path.Length+1).Replace('\','/')
        if(($file.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
           (Get-FileHash -LiteralPath $file.FullName).Hash -ne $m.files.$name){return $false}
    }
    return $true
}
function Test-ZipHash([string]$file){
    return (Test-Path -LiteralPath $file -PathType Leaf) -and (Get-FileHash -LiteralPath $file).Hash -eq $m.sha256
}
$lock=[Threading.Mutex]::new($false,'Local\Codex.Avstate.Components')
$held=$false
try{
    try{$held=$lock.WaitOne([TimeSpan]::FromMinutes(3))}catch [System.Threading.AbandonedMutexException]{$held=$true}
    if(-not $held){throw 'Another component download is in progress.'}
    if(Test-Bundle $dest){return $dest}
    $null=New-Item -Type Directory -Path $root -Force
    $stage=Join-Path $root ([guid]::NewGuid().ToString('N'))
    if(-not (Test-ZipHash $zip)){
        [Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        $partial="$stage.download"
        try{
            try{
                Invoke-WebRequest -UseBasicParsing -Uri ($base+$m.tag+'/'+$m.archive) -OutFile $partial -TimeoutSec 60
            }catch{
                $release=Invoke-RestMethod -Uri "$api/tags/$($m.tag)" -TimeoutSec 30
                $asset=$release.assets | Where-Object name -eq $m.archive
                if(-not $asset.id){throw 'Missing dependency archive in this release.'}
                Invoke-WebRequest -UseBasicParsing -Uri "$api/assets/$($asset.id)" -Headers @{Accept='application/octet-stream'} -OutFile $partial -TimeoutSec 60
            }
            if(-not (Test-ZipHash $partial)){throw 'Downloaded component ZIP failed SHA256 verification.'}
            if(Test-Path -LiteralPath $zip){[IO.File]::Replace($partial,$zip,"$stage.corrupt")}else{[IO.File]::Move($partial,$zip)}
        }finally{if(Test-Path -LiteralPath $partial){Remove-Item -LiteralPath $partial}}
    }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($zip,$stage)
    if(-not (Test-Bundle $stage)){throw 'Component manifest mismatch. No unverified files were executed.'}
    if(Test-Path -LiteralPath $dest){[IO.Directory]::Move($dest,"$stage.previous")}
    [IO.Directory]::Move($stage,$dest)
    return $dest
}finally{if($held){$lock.ReleaseMutex()};$lock.Dispose()}
