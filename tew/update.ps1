# Brings the fork to the newest official release and builds it.
# The finished build is used from the next start on; a running Orca is never touched.
#   -Publish  only copies an already finished dist\win-unpacked into the app folder.
param([switch]$Publish)

. (Join-Path $PSScriptRoot 'common.ps1')

$mutex = New-Object System.Threading.Mutex($false, 'TewOrcaUpdate')
if (-not $mutex.WaitOne(0)) { exit 0 }

function Invoke-Git {
    $out = & git -C $Repo @args 2>&1 | ForEach-Object { "$_" }
    $script:GitOk = ($LASTEXITCODE -eq 0)
    if (-not $script:GitOk) { Write-Log "git $($args -join ' '): $($out -join ' | ')" }
    return $out
}

# Newest commit that changes the app itself; edits to the scripts in tew\ need no rebuild.
function Get-AppCommit { Invoke-Git log -1 --format=%h -- . ':(exclude)tew' }

function Publish-Build($name) {
    $target = Join-Path $Apps $name
    robocopy (Join-Path $Repo 'dist\win-unpacked') $target /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Copying the build failed (robocopy $LASTEXITCODE)" }
    $previous = Get-CurrentName
    Set-Content -Path $CurrentFile -Value $name -Encoding ASCII

    # Keep the new and the previous build, plus any build that still has a running process.
    $running = Get-Process | ForEach-Object { $_.Path } | Where-Object { $_ }
    Get-ChildItem $Apps -Directory | Where-Object { $_.Name -ne $name -and $_.Name -ne $previous } |
        ForEach-Object {
            $dir = $_.FullName
            if (-not ($running | Where-Object { $_.StartsWith("$dir\") })) {
                Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
            }
        }
}

try {
    # An earlier run may have been cut off (shutdown) in the middle of a rebase.
    if ((Test-Path (Join-Path $Repo '.git\rebase-merge')) -or (Test-Path (Join-Path $Repo '.git\rebase-apply'))) {
        Invoke-Git rebase --abort | Out-Null
    }
    $base = Invoke-Git config tew.base
    $head = Get-AppCommit

    if ($Publish) {
        Publish-Build "$base-$head"
        exit 0
    }

    try {
        $latest = (Invoke-RestMethod 'https://api.github.com/repos/stablyai/orca/releases/latest' `
                -Headers @{ 'User-Agent' = 'orca-updater' } -TimeoutSec 20).tag_name
    } catch {
        Write-Log "Update check failed: $($_.Exception.Message)"
        $latest = $base
    }
    if ($latest -notmatch '^v\d+\.\d+\.\d+$') { $latest = $base }

    $isNewRelease = $latest -ne $base
    if (-not $isNewRelease -and (Get-CurrentName) -eq "$base-$head") { exit 0 }

    # Do not retry the same failing combination on every start.
    $failedFile = Join-Path $Apps 'failed.txt'
    $attempt = "$latest $head"
    if ((Test-Path $failedFile) -and (Get-Content $failedFile -TotalCount 1) -eq $attempt) { exit 0 }

    $branch = Invoke-Git rev-parse --abbrev-ref HEAD
    $changes = Invoke-Git status --porcelain
    if ($branch -ne 'tew' -or $changes) {
        Write-Log "Skipped: branch '$branch' or uncommitted changes in $Repo"
        exit 0
    }

    $before = Invoke-Git rev-parse HEAD
    if ($isNewRelease) {
        Invoke-Git fetch upstream tag $latest --no-tags | Out-Null
        if (-not $GitOk) { exit 1 }
        Invoke-Git rebase --onto $latest $base tew | Out-Null
        if (-not $GitOk) {
            Invoke-Git rebase --abort | Out-Null
            Set-Content $failedFile $attempt
            Show-Problem 'Orca-Update nicht übernommen' "Deine Änderungen passen nicht mehr zu $latest.`n`nDu arbeitest mit der bisherigen Version weiter. Sag Claude: `"Löse das Orca-Update`".`n`nDetails: $Log"
            exit 1
        }
        # Recorded at once: if the build is cut off, the next start only rebuilds.
        Invoke-Git config tew.base $latest | Out-Null
    }

    $note = if ($isNewRelease) { "Version $latest" } else { 'Deine neuen Änderungen' }
    Show-Note 'Orca-Update läuft' "$note wird im Hintergrund gebaut (etwa 15 Minuten). Du kannst normal weiterarbeiten."

    # Child processes inherit this, so the build does not slow down the work in front.
    (Get-Process -Id $PID).PriorityClass = 'BelowNormal'
    Write-Log "Building $latest"
    & cmd.exe /c "`"$(Join-Path $Repo 'tew\build.cmd')`" > `"$(Join-Path $Apps 'build.log')`" 2>&1"

    if ($LASTEXITCODE -ne 0) {
        if ($isNewRelease) {
            Invoke-Git reset --keep $before | Out-Null
            Invoke-Git config tew.base $base | Out-Null
        }
        Set-Content $failedFile $attempt
        Write-Log 'Build failed'
        Show-Problem 'Orca-Update fehlgeschlagen' "$note ließ sich nicht bauen.`n`nDu arbeitest mit der bisherigen Version weiter. Sag Claude: `"Löse das Orca-Update`".`n`nDetails: $Apps\build.log"
        exit 1
    }

    $head = Get-AppCommit
    Publish-Build "$latest-$head"
    Remove-Item $failedFile -ErrorAction SilentlyContinue
    Write-Log "Ready: $latest-$head"
    Show-Note 'Orca-Update fertig' "$note ist ab dem nächsten Start aktiv."
} catch {
    Write-Log "Error: $($_.Exception.Message)"
    Show-Problem 'Orca-Update fehlgeschlagen' "$($_.Exception.Message)`n`nDetails: $Log"
    exit 1
} finally {
    $mutex.ReleaseMutex()
}
