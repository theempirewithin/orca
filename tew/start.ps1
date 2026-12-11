# Behind the "Orca (TEW)" shortcut: starts the newest finished build, then looks for updates.
. (Join-Path $PSScriptRoot 'common.ps1')

# The official app shares this one's profile; while it runs, starting the fork only focuses it.
$official = Join-Path $env:LOCALAPPDATA 'Programs\orca\Orca.exe'
if (Get-Process -Name Orca -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $official }) {
    Show-Problem 'Offizielles Orca läuft noch' "Beende zuerst das offizielle Orca (auch das Symbol neben der Uhr) und starte dann `"Orca (TEW)`" erneut."
    exit 1
}

$name = Get-CurrentName
$exe = if ($name) { Join-Path $Apps "$name\Orca.exe" }
if (-not $exe -or -not (Test-Path $exe)) {
    Show-Problem 'Orca (TEW) nicht gefunden' "Es gibt noch keinen fertigen Build in $Apps. Sag Claude Bescheid."
    exit 1
}

Start-Process $exe
& (Join-Path $PSScriptRoot 'update.ps1')
