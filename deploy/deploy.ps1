[CmdletBinding()]
param(
    [string]$HostName = $env:DOMPET_DEPLOY_HOST,
    [string]$User = "ubuntu",
    [string]$KeyPath = "..\oracle-vm\keys\oci_vm_key",
    [switch]$ListOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not $ListOnly -and [string]::IsNullOrWhiteSpace($HostName)) {
    throw "Pass -HostName <vm-ip> or set DOMPET_DEPLOY_HOST."
}

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

$resolvedKeyPath = if ([System.IO.Path]::IsPathRooted($KeyPath)) {
    $KeyPath
} else {
    [System.IO.Path]::GetFullPath((Join-Path $repoRoot $KeyPath))
}

Push-Location $repoRoot
try {
    $trackedFiles = @(git ls-files)
    if ($LASTEXITCODE -ne 0) {
        throw "git ls-files failed with exit code $LASTEXITCODE"
    }

    $existingFiles = @($trackedFiles | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf })
    if ($existingFiles.Count -eq 0) {
        throw "No tracked files found to package."
    }

    if ($ListOnly) {
        $existingFiles
        return
    }

    if (-not (Test-Path -LiteralPath $resolvedKeyPath -PathType Leaf)) {
        throw "SSH key not found at: $resolvedKeyPath"
    }

    $tempId = [Guid]::NewGuid().ToString("N")
    $listFile = Join-Path ([System.IO.Path]::GetTempPath()) "dompet-in-files-$tempId.txt"
    $tarFile = Join-Path ([System.IO.Path]::GetTempPath()) "dompet-in-src-$tempId.tgz"

    try {
        $tarExe = Join-Path $env:SystemRoot "System32\tar.exe"
        if (-not (Test-Path -LiteralPath $tarExe -PathType Leaf)) {
            $tarExe = "tar"
        }

        $utf8NoBom = [System.Text.UTF8Encoding]::new($false)
        [System.IO.File]::WriteAllText($listFile, (($existingFiles -join "`n") + "`n"), $utf8NoBom)

        Write-Host "Packaging $($existingFiles.Count) tracked files..."
        & $tarExe -czf $tarFile -T $listFile
        if ($LASTEXITCODE -ne 0) {
            throw "tar failed with exit code $LASTEXITCODE"
        }

        $remoteTarget = "${User}@${HostName}"
        Write-Host "Uploading archive to ${remoteTarget}:/tmp/dompet-in-src.tgz..."
        & scp -i $resolvedKeyPath $tarFile "${remoteTarget}:/tmp/dompet-in-src.tgz"
        if ($LASTEXITCODE -ne 0) {
            throw "scp failed with exit code $LASTEXITCODE"
        }

        $remoteCommand = "rm -rf /tmp/dompet-in-src && mkdir -p /tmp/dompet-in-src && tar xzf /tmp/dompet-in-src.tgz -C /tmp/dompet-in-src && sudo bash /tmp/dompet-in-src/deploy/remote-install.sh /tmp/dompet-in-src"
        Write-Host "Running remote installer on ${remoteTarget}..."
        # Windows PowerShell 5.1 turns native stderr (npm warnings) into errors under "Stop".
        $ErrorActionPreference = "Continue"
        & ssh -i $resolvedKeyPath $remoteTarget $remoteCommand 2>&1 | ForEach-Object { "$_" }
        $ErrorActionPreference = "Stop"
        if ($LASTEXITCODE -ne 0) {
            throw "Remote install failed with exit code $LASTEXITCODE"
        }
    } finally {
        if (Test-Path -LiteralPath $listFile) {
            Remove-Item -LiteralPath $listFile -Force
        }
        if (Test-Path -LiteralPath $tarFile) {
            Remove-Item -LiteralPath $tarFile -Force
        }
    }
} finally {
    Pop-Location
}
