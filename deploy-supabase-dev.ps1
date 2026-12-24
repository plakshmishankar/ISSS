[CmdletBinding(SupportsShouldProcess)]
param([switch]$Apply, [string[]]$ExpectedPending = @())
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Set-Location $PSScriptRoot
$ref = 'seazofttgbqqbvtkcykr'
function Invoke-Checked([string]$Command, [string[]]$Arguments) {
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Command failed; deployment stopped" }
}
$gitRoot = (& git rev-parse --show-toplevel | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or [IO.Path]::GetFullPath($gitRoot) -ne [IO.Path]::GetFullPath($PSScriptRoot)) { throw 'Run only from the verified ISSS repository root' }
Invoke-Checked node @('scripts/verify-migrations.mjs')
Invoke-Checked node @('scripts/check-secrets.mjs')
# This workflow supports the project's verified CLI v3 interface only.
$version = (& supabase --version | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $version -notmatch '^3\.') { throw 'Supabase CLI v3 is required; review changed CLI flags before upgrading' }
$projects = & supabase projects list --output json | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Could not verify hosted identity' }
if (-not ($projects | Where-Object { $_.id -eq $ref -and $_.name -eq 'sangam-dev' })) { throw 'Development identity mismatch' }
$history = & supabase migration list "--remote=$ref" | Out-String
if ($LASTEXITCODE -ne 0) { throw 'Migration history unavailable' }
Write-Output $history
$remote = @()
$pending = @()
foreach ($line in ($history -split "`n")) {
    $cells = $line.Split('|') | ForEach-Object { $_.Trim() }
    if ($cells.Count -ge 2 -and ($cells[0] -match '^\d{12}$' -or $cells[1] -match '^\d{12}$')) {
        if ($cells[1] -match '^\d{12}$') { $remote += $cells[1] }
        if ($cells[0] -match '^\d{12}$' -and $cells[1] -eq '') { $pending += $cells[0] }
    }
}
if ($remote.Count -eq 0) { throw 'Unrecognised or empty remote history; inspect manually' }
$local = @(Get-ChildItem -LiteralPath 'supabase/migrations' -Filter '*.sql' | ForEach-Object { $_.BaseName.Split('_')[0] })
if (@($remote | Where-Object { $_ -notin $local }).Count) { throw 'Remote-only migrations found' }
if ($Apply -and (($pending | Sort-Object) -join ',') -ne (($ExpectedPending | Sort-Object) -join ',')) { throw 'Pending migrations differ from the explicit reviewed list' }
Invoke-Checked supabase @('db', 'push', "--remote=$ref", '--skip-vault', '--dry-run')
if (-not $Apply) { Write-Output 'Dry run only. Review pending migrations before -Apply.'; return }
Invoke-Checked npm @('run', 'lint')
Invoke-Checked npm @('run', 'typecheck')
Invoke-Checked npm @('test', '--', '--no-file-parallelism')
Invoke-Checked npm @('run', 'build', '--', '--mode', 'test')
Invoke-Checked npm @('run', 'e2e')
if ($PSCmdlet.ShouldProcess('sangam-dev only', 'Apply reviewed migrations and deploy four Edge Functions')) {
    Invoke-Checked supabase @('db', 'push', "--remote=$ref", '--skip-vault')
    foreach ($name in @('invite', 'manage-users', 'content-media', 'welfare-intake')) {
        $arguments = @('functions', 'deploy', $name, "--remote=$ref", '--use-api')
        if ($name -ne 'invite') { $arguments += '--no-verify-jwt' }
        Invoke-Checked supabase $arguments
    }
    Invoke-Checked supabase @('migration', 'list', "--remote=$ref")
    Invoke-Checked supabase @('functions', 'list', "--remote=$ref")
    Invoke-Checked node @('--use-system-ca', 'scripts/check-live-dev.mjs')
    Write-Output 'Deployment commands completed. Verify remote versions, Auth signup settings and authenticated/anonymous smoke tests before acceptance.'
}
