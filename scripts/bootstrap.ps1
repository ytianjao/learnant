# One-Click Windows PowerShell Initializer for Google Antigravity Adaptive Learning Harness
$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "[1/4] Ensuring directory structure exists..."
$Dirs = @(
  ".state",
  ".agents/rules",
  ".agents/skills/cram-module",
  ".agents/skills/socratic-grill",
  ".agents/skills/capture-pitfall/scripts",
  ".agents/agents",
  ".agents/scripts",
  "docs/modules",
  "docs/pitfalls",
  "scripts"
)
foreach ($d in $Dirs) {
  New-Item -ItemType Directory -Force -Path $d | Out-Null
}

Write-Host "[2/4] Verifying JSON schemas for .agents/hooks.json and .state/mastery_ledger.json..."
Get-Content -Raw ".agents/hooks.json" -Encoding UTF8 | ConvertFrom-Json | Out-Null
Get-Content -Raw ".state/mastery_ledger.json" -Encoding UTF8 | ConvertFrom-Json | Out-Null
Write-Host "      JSON schemas verified OK."

Write-Host "[3/4] Testing lifecycle hook engine (SessionStart)..."
$HookOut = '{}' | node ./scripts/harness-hooks.mjs SessionStart
$HookOut | ConvertFrom-Json | Out-Null
Write-Host "      Lifecycle hook engine verified OK."

Write-Host "[4/4] Initializing Git repository and creating baseline Initializer commit..."
if (-not (Test-Path ".git")) {
  git init
  git add .
  git commit -m "chore(harness): initialize Google Antigravity adaptive learning harness and 12-module ledger"
  Write-Host "      Git repository initialized and baseline commit created."
} else {
  Write-Host "      Git repository already exists. Status:"
  git status -s
}

Write-Host ""
Write-Host "=================================================================="
Write-Host " Antigravity Adaptive Learning Harness is READY."
Write-Host " Launch CLI with:  agy --mode=auto"
Write-Host " Or open folder in Google Antigravity App 2.0"
Write-Host "=================================================================="
