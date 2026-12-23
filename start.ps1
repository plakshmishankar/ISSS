$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$vite = Join-Path $root 'node_modules\vite\bin\vite.js'
if (-not (Test-Path -LiteralPath $vite)) { throw 'Run npm ci in ISSS first.' }
$node = (Get-Command node.exe).Source
$arguments = '"' + $vite + '" --host 127.0.0.1 --port 4173 --strictPort --bypass-lock'
$existing = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
    Where-Object { $_.CommandLine -and $_.CommandLine.EndsWith($arguments, [StringComparison]::OrdinalIgnoreCase) }
if (-not $existing) {
    $process = Start-Process -FilePath $node -ArgumentList $arguments -WorkingDirectory $root -WindowStyle Hidden -PassThru
    try {
        for ($attempt = 0; $attempt -lt 40; $attempt++) {
            if ($process.HasExited) { throw 'ISSS Vite exited. Check that port 4173 is free.' }
            try {
                Invoke-WebRequest 'http://127.0.0.1:4173/admin' -UseBasicParsing -TimeoutSec 1 | Out-Null
                if (-not $process.HasExited) { break }
            } catch {}
            Start-Sleep -Milliseconds 250
        }
        if ($attempt -eq 40) { throw 'ISSS did not become ready on port 4173.' }
    } catch {
        if (-not $process.HasExited) { $process.Kill() }
        throw
    }
}
Write-Output 'ISSS running at http://127.0.0.1:4173/admin'
