param(
    [string]$AppDirectory = $(if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME } else { Join-Path $HOME ".config/herdr-app" }),
    [ValidateSet("Check","Install","Update","Uninstall","Backup","Restore")][string]$Action="Install",
    [string]$SaveFile
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath $AppDirectory).Path
$stamp = Get-Date -Format "yyyyMMdd-HHmmss-fff"
$archive = Join-Path $root "backups/vale-$stamp"
$state = Join-Path $root "data/hatchery/state-v1.json"
$files = [ordered]@{
    "mods/hatchery"="hatchery"
    "themes/vale-morning.json"="vale-morning.json"
    "themes/vale-midnight.json"="vale-midnight.json"
    "themes/vale-dusk.json"="vale-dusk.json"
    "layouts/hatchery.json"="hatchery.json"
}
if(Test-Path -LiteralPath "$PSScriptRoot/layouts/hatchery.json" -PathType Leaf){
    foreach($key in @($files.Keys)){$files[$key]=$key}
}
$moduleFolder=$files["mods/hatchery"]
function Test-HatcheryMod([string]$path) {
    $exe = (Get-Command herdr-app.exe -CommandType Application).Source
    $proc = Start-Process -FilePath $exe -ArgumentList @("check",('"' + $path + '"')) -NoNewWindow -PassThru -Wait
    if ($proc.ExitCode) { throw "Herdr could not load $path" }
}
function Test-PackageContents {
    $manifest = Get-Content -Raw -LiteralPath "$PSScriptRoot/checksums.json" -Encoding utf8 | ConvertFrom-Json
    $hashes=@{}
    foreach($item in $manifest.psobject.Properties){
        if($item.Name -notmatch '^[\w./-]+$' -or $item.Name -match '\.\.|^/'){ throw "Unexpected package path" }
        $hashes[$item.Name]=$item.Value
    }
    foreach($name in $hashes.Keys){
        $full=Join-Path $PSScriptRoot $name
        if(!(Test-Path -LiteralPath $full -PathType Leaf) -or (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash -ne $hashes[$name]){
            throw "Missing or changed package file: $name"
        }
    }
    foreach($file in Get-ChildItem -LiteralPath "$PSScriptRoot/$moduleFolder" -Recurse -Force){
        if($file.Attributes -band [IO.FileAttributes]::ReparsePoint){throw "Linked package content"}
        $name=$file.FullName.Substring($PSScriptRoot.Length+1).Replace("\","/")
        if(!$file.PSIsContainer -and !$hashes.ContainsKey($name) -and $name -notmatch '^(?:mods/)?hatchery/([\w-]+\.d\.ts|jsconfig\.json)$'){throw "Unexpected package file: $name"}
    }
    foreach($name in @("$moduleFolder/main.js","$moduleFolder/mod.json","VERSION.txt") + @($files.Values | Where-Object {$_ -like "*.json"})){
        if(!$hashes.ContainsKey($name)){throw "Incomplete package manifest"}
    }
    if((Get-Content -LiteralPath "$PSScriptRoot/VERSION.txt" -Raw).Trim() -ne "0.10.0"){throw "Unexpected installer version"}
    "Verified Hatchery $((Get-Content -LiteralPath "$PSScriptRoot/VERSION.txt" -Raw).Trim()) in $PSScriptRoot"
}
function Get-SafePath([string]$relative) {
    $file = [IO.Path]::GetFullPath((Join-Path $root $relative))
    if (!$file.StartsWith(($root.TrimEnd('\')+'\'),[StringComparison]::OrdinalIgnoreCase)) {throw "Unexpected path"}
    for($p=$file; $p -and $p -ne $root; $p=Split-Path $p) {
        if ((Test-Path -LiteralPath $p) -and ((Get-Item -LiteralPath $p -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "Refusing linked path $p" }
    }
    $file
}
function Save-LocalState {
    if(Test-Path -LiteralPath $state) {
        New-Item -ItemType Directory -Force $archive | Out-Null
        Copy-Item -LiteralPath $state -Destination (Join-Path $archive "state-v1.json")
        "Private save backup in $archive"
    } elseif($Action -eq "Backup"){throw "No collection saved yet"}
}
$null = Get-SafePath "data/hatchery/state-v1.json"
$null = Get-SafePath "backups/vale-$stamp"
if($Action -eq "Backup"){Save-LocalState; return}
if($Action -in "Install","Check","Update"){Test-PackageContents}
if($Action -eq "Check"){
    Test-HatcheryMod (Join-Path $PSScriptRoot $moduleFolder)
    "Preflight passed. No installation changes. Run Install for a new layout, Update for a managed copy."
    return
}
if($Action -ne "Install" -and (Get-Process -Name "herdr-app" -ErrorAction SilentlyContinue) -and
    $root -eq [IO.Path]::GetFullPath((Join-Path $HOME ".config/herdr-app"))) {
    throw "Exit Herdr before changing installed files or restoring progress."
}
if($Action -eq "Restore"){
    if(!$SaveFile){throw "Choose a trusted local backup with -SaveFile"}
    $raw=[IO.File]::ReadAllText((Resolve-Path -LiteralPath $SaveFile).Path)
    $s=$raw | ConvertFrom-Json
    if($s.version -ne 1 -or !$s.pets -or !$s.prefs -or $s.total -notin (25,50) -or $s.found -isnot [Array] -or
       $s.sleeping.psobject.Properties.Name -or $null -eq $s.rev){throw "Invalid or non-portable collection"}
    foreach($entry in $s.pets.psobject.Properties){
        $p=$entry.Value
        if($entry.Name -ne $p.addr -or $p.type -notin (0..($s.total-1)) -or $p.stage -notin (0..4)){throw "Invalid pet"}
    }
    Save-LocalState
    $s.prefs | Add-Member -NotePropertyName thoughts -NotePropertyValue $false -Force
    $s.prefs | Add-Member -NotePropertyName musicConnected -NotePropertyValue $false -Force
    # On startup the mod loads the newer of the save and Herdr's shared cache.
    # Leave shared.json alone. It also belongs to other installed mods.
    $latest=[long]$s.rev
    if(Test-Path -LiteralPath $state){
        $previousText=[IO.File]::ReadAllText($state)
        try{
            $old=$previousText | ConvertFrom-Json
            $latest=[Math]::Max($latest,[long]$old.rev)
        }catch{Write-Warning "The current save was unreadable. A backup was retained."}
    }
    $cache=Get-SafePath "shared.json"
    if(Test-Path -LiteralPath $cache){
        $cached=[IO.File]::ReadAllText($cache) | ConvertFrom-Json
        $latest=[Math]::Max($latest,[long]$cached.'hatchery.v1'.rev)
    }
    if($latest -lt 0 -or $latest -ge 9007199254740991){throw "Invalid collection revision"}
    $s.rev=$latest+1
    New-Item -ItemType Directory -Force (Split-Path $state) | Out-Null
    $temp=Get-SafePath "data/hatchery/restore-$stamp.json"
    [IO.File]::WriteAllText($temp,($s|ConvertTo-Json -Depth 100 -Compress),[Text.UTF8Encoding]::new($false))
    if(Test-Path -LiteralPath $state){[IO.File]::Replace($temp,$state,(Join-Path $archive "previous.json"))}
    else{[IO.File]::Move($temp,$state)}
    "Restored collection. Pet thoughts and music are disconnected."
    return
}
$marker=Get-SafePath "mods/hatchery/vale-install.txt"
if($Action -ne "Install" -and (!(Test-Path -LiteralPath $marker) -or (Get-Content -LiteralPath $marker -Raw).Trim() -ne "Hatchery-Windows-v1")){
    throw "Only a managed Lantern Vale installation can be updated or uninstalled."
}
foreach($key in $files.Keys){
    $path=Get-SafePath $key
    if($Action -eq "Install" -and (Test-Path -LiteralPath $path)){throw "Already exists. Left unchanged: $path"}
    if($Action -ne "Uninstall" -and !(Test-Path -LiteralPath (Join-Path $PSScriptRoot $files[$key]))){throw "Extract the complete archive first."}
}
if($Action -ne "Uninstall"){
    Test-HatcheryMod (Join-Path $PSScriptRoot $moduleFolder)
    foreach($json in $files.Values | Where-Object {$_ -like "*.json"}){
        $null=Get-Content -LiteralPath (Join-Path $PSScriptRoot $json) -Raw -Encoding UTF8 | ConvertFrom-Json
    }
}
Save-LocalState
$moved=@()
$added=@()
try{
    foreach($key in $files.Keys){
        $target=Get-SafePath $key
        if(Test-Path -LiteralPath $target){
            $backup=Get-SafePath "backups/vale-$stamp/$key"
            New-Item -ItemType Directory -Force (Split-Path $backup) | Out-Null
            Move-Item -LiteralPath $target -Destination $backup
            $moved+=$key
        }
        if($Action -ne "Uninstall"){
            New-Item -ItemType Directory -Force (Split-Path $target) | Out-Null
            $added+=$key
            Copy-Item -LiteralPath (Join-Path $PSScriptRoot $files[$key]) -Destination $target -Recurse
            if($key -eq "mods/hatchery"){
                Test-HatcheryMod $target
                [IO.File]::WriteAllText($marker,"Hatchery-Windows-v1")
                Copy-Item -LiteralPath "$PSScriptRoot/checksums.json" -Destination (Join-Path $target "vale-checksums.json")
            }
        }
    }
} catch {
    foreach($key in $added){
        $target=Get-SafePath $key
        if(Test-Path -LiteralPath $target){
            $quarantine=Get-SafePath "backups/vale-$stamp/failed/$key"
            New-Item -ItemType Directory -Force (Split-Path $quarantine) | Out-Null
            Move-Item -LiteralPath $target -Destination $quarantine
        }
    }
    foreach($key in $moved){ Move-Item -LiteralPath (Get-SafePath "backups/vale-$stamp/$key") -Destination (Get-SafePath $key) }
    throw
}
"$Action complete. Collection data retained."
if($Action -ne "Uninstall"){"Select Hatchery in Herdr. Read README.md before enabling Pet thoughts."}
