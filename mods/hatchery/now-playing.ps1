# Local, opt-in Spotify bridge. No login, network calls, remote machines or endpoint volume changes.
param([switch]$Probe,[switch]$Launch)
$ErrorActionPreference="Stop"
if($Launch){
    Start-Process -FilePath powershell.exe -WindowStyle Hidden -ArgumentList @("-NoLogo","-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass","-File",('"'+$PSCommandPath+'"'))
    return
}
$dir=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot "../../data/hatchery/music"))
$utf=[Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$manager=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
$metadata=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties,Windows.Media.Control,ContentType=WindowsRuntime]
$streamType=[Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime]
$randomAccess=[Windows.Storage.Streams.IRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime]
$async=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation' + [char]96 + '1'
} | Select-Object -First 1
function Wait-HatcheryResult($operation,[type]$kind){
    $task=$async.MakeGenericMethod($kind).Invoke($null,@($operation))
    if(!$task.Wait(5000)){throw 'Media session timed out'}
    return $task.GetAwaiter().GetResult()
}
function Save-HatcheryCover($art,$slot){
    if(!$art){return}
    $file=Wait-HatcheryResult ($art.OpenReadAsync()) $streamType
    try{
        # Windows PowerShell exposes the thumbnail as a COM wrapper. Read
        # through its random-access interface to obtain a typed input stream.
        $size=$randomAccess.GetProperty('Size').GetValue($file)
        if($size -gt 4194304 -or $size -lt 8){return}
        $inputStream=$randomAccess.GetMethod('GetInputStreamAt').Invoke($file,@([uint64]0))
        $buffer=[IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($inputStream)
        $copy=[IO.MemoryStream]::new()
        try{$buffer.CopyTo($copy);$bytes=$copy.ToArray()}finally{$buffer.Dispose();$copy.Dispose()}
        if($bytes[0] -eq 255 -and $bytes[1] -eq 216){$extension='jpg'}
        elseif($bytes[0] -eq 137 -and $bytes[1] -eq 80){$extension='png'}
        else{return}
        $name="art-$slot.$extension"
        [IO.File]::WriteAllBytes((Join-Path $dir $name),$bytes)
        return $name
    }finally{
        if([Runtime.InteropServices.Marshal]::IsComObject($file)){$null=[Runtime.InteropServices.Marshal]::ReleaseComObject($file)}
        elseif($file -is [IDisposable]){$file.Dispose()}
    }
}
function Get-HatcherySpotify($source){
    $source.GetSessions() | Where-Object {$_.SourceAppUserModelId -match '^(Spotify(\.exe)?|SpotifyAB\.SpotifyMusic_[a-z0-9]+!Spotify)$'} | Select-Object -First 1
}
function Get-HatcheryLevel([int]$delta){
    return [HatcheryMix]::Spotify($delta)
}
function Invoke-HatcheryRequests($session){
    foreach($item in Get-ChildItem -LiteralPath $dir -File -Filter 'request-*.txt' | Sort-Object Name){
        if($item.Name -notmatch '^request-[0-9]+-[0-9]+\.txt$'){continue}
        $action=[IO.File]::ReadAllText($item.FullName)
        Remove-Item -LiteralPath $item.FullName
        $age=([DateTime]::UtcNow-$item.LastWriteTimeUtc).TotalSeconds
        if(!$session -or $age -gt 8 -or $age -lt 0){continue}
        switch -Exact ($action){
            'toggle' {$null=Wait-HatcheryResult ($session.TryTogglePlayPauseAsync()) ([bool])}
            'next' {$null=Wait-HatcheryResult ($session.TrySkipNextAsync()) ([bool])}
            'previous' {$null=Wait-HatcheryResult ($session.TrySkipPreviousAsync()) ([bool])}
            'up' {if($volumeReady){try{$null=Get-HatcheryLevel 10}catch{}}}
            'down' {if($volumeReady){try{$null=Get-HatcheryLevel -10}catch{}}}
        }
    }
}
$source=Wait-HatcheryResult ($manager::RequestAsync()) $manager
try{Add-Type -Path (Join-Path $PSScriptRoot 'SessionVolume.cs');$volumeReady=$true}catch{$volumeReady=$false}
if($Probe){
    $hasSession=$null -ne (Get-HatcherySpotify $source)
    if($volumeReady){try{$null=[HatcheryMix]::Spotify(0)}catch{$volumeReady=$false}}
    "Read-only media probe. Session available $hasSession. Volume interface $volumeReady."
    return
}
[IO.Directory]::CreateDirectory($dir) | Out-Null
$guard=[IO.File]::Open((Join-Path $dir 'reader.lock'),'OpenOrCreate','Write','None')
try{
    $lease=Join-Path $dir 'active'
    $dest=Join-Path $dir 'track.json'
    $slot=0
    $last=''
    while((Test-Path -LiteralPath $lease) -and ([DateTime]::UtcNow-[IO.File]::GetLastWriteTimeUtc($lease)).TotalSeconds -lt 24){
        if([IO.File]::ReadAllText($lease) -eq 'off'){break}
        $now=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        $data=@{at=$now;playing=$false}
        try{
            $session=Get-HatcherySpotify $source
            Invoke-HatcheryRequests $session
            if($session){
                $info=Wait-HatcheryResult ($session.TryGetMediaPropertiesAsync()) $metadata
                $timing=$session.GetTimelineProperties()
                $data.title=$info.Title
                $data.artist=$info.Artist
                $data.album=$info.AlbumTitle
                $data.playing=$session.GetPlaybackInfo().PlaybackStatus.ToString() -eq 'Playing'
                $data.duration=[int]$timing.EndTime.TotalSeconds
                $data.position=[int]$timing.Position.TotalSeconds
                if($data.playing){$data.position+=[int]([DateTimeOffset]::UtcNow-$timing.LastUpdatedTime).TotalSeconds}
                $key=$data.title+'|'+$data.artist+'|'+$data.album
                if($key -ne $last){
                    $slot=1-$slot
                    $cover=$null
                    try{$cover=Save-HatcheryCover $info.Thumbnail $slot}catch{}
                    $last=$key
                }
                $data.art=$cover
                if($volumeReady){try{$data.level=Get-HatcheryLevel 0}catch{}}
            }else{$last=''}
        }catch{$data.error='Spotify session unavailable'}
        $temp=$dest+'.new'
        [IO.File]::WriteAllText($temp,($data|ConvertTo-Json -Compress),$utf)
        if(Test-Path -LiteralPath $dest){[IO.File]::Replace($temp,$dest,($dest+'.old'))}
        else{[IO.File]::Move($temp,$dest)}
        Start-Sleep -Milliseconds 1500
    }
}finally{$guard.Dispose()}
