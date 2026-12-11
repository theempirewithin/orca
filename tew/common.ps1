# Shared by start.ps1 and update.ps1.
$Repo = Split-Path $PSScriptRoot
$Apps = Join-Path (Split-Path $Repo) 'orca-app'
$Log = Join-Path $Apps 'update.log'
$CurrentFile = Join-Path $Apps 'current.txt'
New-Item -ItemType Directory -Force $Apps | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing

function Write-Log($text) {
    Add-Content -Path $Log -Encoding UTF8 -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $text"
}

function Get-CurrentName {
    if (Test-Path $CurrentFile) { return (Get-Content $CurrentFile -TotalCount 1).Trim() }
    return $null
}

# Passing information: a Windows notification, nothing to click.
function Show-Note($title, $text) {
    $icon = New-Object System.Windows.Forms.NotifyIcon
    $icon.Icon = New-Object System.Drawing.Icon (Join-Path $Repo 'resources\build\icon.ico')
    $icon.Visible = $true
    $icon.ShowBalloonTip(8000, $title, $text, 'None')
    Start-Sleep -Seconds 8
    $icon.Dispose()
}

# Something that needs the user: stays until closed.
function Show-Problem($title, $text) {
    [System.Windows.Forms.MessageBox]::Show($text, $title, 'OK', 'Warning') | Out-Null
}
