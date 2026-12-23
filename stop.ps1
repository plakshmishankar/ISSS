$ErrorActionPreference = 'Stop'
$vite = Join-Path $PSScriptRoot 'node_modules\vite\bin\vite.js'
$arguments = '"' + $vite + '" --host 127.0.0.1 --port 4173 --strictPort --bypass-lock'
$servers = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
    Where-Object { $_.CommandLine -and $_.CommandLine.EndsWith($arguments, [StringComparison]::OrdinalIgnoreCase) }
foreach ($server in $servers) { Stop-Process -Id $server.ProcessId }
Write-Output 'ISSS script-managed development server is stopped.'
