# Creates the "Orca (TEW)" shortcut on the desktop and in the Start menu.
$repo = Split-Path $PSScriptRoot
$shell = New-Object -ComObject WScript.Shell
foreach ($folder in 'Desktop', 'Programs') {
    $link = $shell.CreateShortcut((Join-Path ([Environment]::GetFolderPath($folder)) 'Orca (TEW).lnk'))
    $link.TargetPath = 'powershell.exe'
    $link.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSScriptRoot\start.ps1`""
    $link.WorkingDirectory = $repo
    $link.IconLocation = Join-Path $repo 'resources\build\icon.ico'
    $link.Save()
    Write-Output $link.FullName
}
