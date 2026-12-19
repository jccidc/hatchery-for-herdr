# Path is a literal argument, never PowerShell source. Launch via the user's default app.
param(
    [Parameter(Mandatory)][ValidateSet("Document","Folder")][string]$Kind,
    [Parameter(Mandatory)][string]$Target
)
$ErrorActionPreference = "Stop"
if ($Target -notmatch '^[A-Za-z]:\\[^:]*$') { exit 1 }
if ($Kind -eq "Folder") {
    if (![IO.Directory]::Exists($Target)) { exit 2 }
} elseif (![IO.File]::Exists($Target)) {
    exit 2
}
$info = [Diagnostics.ProcessStartInfo]::new()
$info.FileName = $Target
$info.UseShellExecute = $true
$info.Verb = "open"
$info.WindowStyle = [Diagnostics.ProcessWindowStyle]::Normal
[Diagnostics.Process]::Start($info) | Out-Null
