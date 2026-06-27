param(
    [switch]$OpenReport
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$SyncDir = Join-Path $Root ".matrix\agent-sync"
$ReportPath = Join-Path $SyncDir "LAST_SYNC_CHECK.md"

$RequiredSyncFiles = @(
    "README.md",
    "SYNC_STATE.md",
    "OWNERSHIP.md",
    "HANDOFF_QUEUE.md",
    "VALIDATION_LOG.md"
)

$ProjectDocs = @(
    "MATRIX_HANDOFF.md",
    "docs\MATRIX_PROJECT_PLAN.md",
    "docs\ARCHITECTURE.md",
    "docs\MODULE_MAP.md",
    "docs\ROADMAP.md",
    "docs\SUCCESS_TASKS.md",
    "docs\SUCCESS_TASKS_MATRIX_MAP.md",
    "docs\SECURITY_PRIVACY.md"
)

function Get-FileStatus {
    param([string]$Path)

    if (Test-Path -LiteralPath $Path) {
        return "OK"
    }

    return "MISSING"
}

function Add-StatusTable {
    param(
        [System.Collections.Generic.List[string]]$Lines,
        [string]$Title,
        [string[]]$RelativePaths
    )

    $Lines.Add("## $Title")
    $Lines.Add("")
    $Lines.Add("| Path | Status |")
    $Lines.Add("| --- | --- |")

    foreach ($RelativePath in $RelativePaths) {
        $AbsolutePath = Join-Path $Root $RelativePath
        $Lines.Add("| ``$RelativePath`` | $(Get-FileStatus -Path $AbsolutePath) |")
    }

    $Lines.Add("")
}

$MissingRequired = @()
foreach ($File in $RequiredSyncFiles) {
    $Path = Join-Path $SyncDir $File
    if (!(Test-Path -LiteralPath $Path)) {
        $MissingRequired += $File
    }
}

$GitStatus = @()
if (Test-Path -LiteralPath (Join-Path $Root ".git")) {
    Push-Location $Root
    try {
        $GitStatus = git status --short --branch 2>&1
    }
    finally {
        Pop-Location
    }
}
else {
    $GitStatus = @("Not a git repository. Initialize git before relying on diffs as source of truth.")
}

$Lines = [System.Collections.Generic.List[string]]::new()
$Lines.Add("# MATRIX Codex-Antigravity Sync Check")
$Lines.Add("")
$Lines.Add("Updated: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')")
$Lines.Add("")
$Lines.Add("Source-of-truth folder:")
$Lines.Add("")
$Lines.Add('```text')
$Lines.Add($Root.Path)
$Lines.Add('```')
$Lines.Add("")
$Lines.Add("Mode: local coordination check only. This is not a live sync daemon and does not automate Antigravity UI actions.")
$Lines.Add("")

Add-StatusTable -Lines $Lines -Title "Required Sync Files" -RelativePaths ($RequiredSyncFiles | ForEach-Object { ".matrix\agent-sync\$_" })
Add-StatusTable -Lines $Lines -Title "Project Handoff Docs" -RelativePaths $ProjectDocs

$Lines.Add("## Git Status")
$Lines.Add("")
$Lines.Add('```text')
foreach ($Line in $GitStatus) {
    $Lines.Add([string]$Line)
}
$Lines.Add('```')
$Lines.Add("")

$Lines.Add("## Result")
$Lines.Add("")
if ($MissingRequired.Count -eq 0) {
    $Lines.Add("PASS: Required MATRIX sync files are present.")
}
else {
    $Lines.Add("FAIL: Missing required MATRIX sync files:")
    foreach ($File in $MissingRequired) {
        $Lines.Add("- ``.matrix\agent-sync\$File``")
    }
}
$Lines.Add("")
$Lines.Add("Next recommended checks:")
$Lines.Add("")
$Lines.Add("- Review ``.matrix\agent-sync\HANDOFF_QUEUE.md`` before assigning work.")
$Lines.Add("- Review ``.matrix\agent-sync\OWNERSHIP.md`` before parallel edits.")
$Lines.Add("- Update ``.matrix\agent-sync\VALIDATION_LOG.md`` after validation.")
$Lines.Add("- Treat Antigravity output as a patch proposal until reviewed by Codex or the human owner.")

Set-Content -LiteralPath $ReportPath -Value $Lines -Encoding UTF8

Write-Host "MATRIX sync folder: $SyncDir"
Write-Host "Report written: $ReportPath"
Write-Host ""

if ($MissingRequired.Count -eq 0) {
    Write-Host "PASS: Required MATRIX sync files are present."
}
else {
    Write-Host "FAIL: Missing required MATRIX sync files:"
    foreach ($File in $MissingRequired) {
        Write-Host " - .matrix\agent-sync\$File"
    }
}

Write-Host ""
Write-Host "Git:"
foreach ($Line in $GitStatus) {
    Write-Host " $Line"
}

if ($OpenReport) {
    Invoke-Item -LiteralPath $ReportPath
}

if ($MissingRequired.Count -gt 0) {
    exit 1
}

exit 0
