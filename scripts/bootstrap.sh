#!/usr/bin/env bash
# One-Click Initializer Script for Google Antigravity Adaptive Learning Harness

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

echo "[1/4] Ensuring directory structure exists..."
mkdir -p \
  .state \
  .agents/rules \
  .agents/skills/cram-module \
  .agents/skills/socratic-grill \
  .agents/skills/capture-pitfall/scripts \
  .agents/agents \
  .agents/scripts \
  docs/modules \
  docs/pitfalls \
  scripts

echo "[2/4] Setting executable permissions (0755) on hooks, statusline, and black-box skill scripts..."
chmod +x scripts/statusline.sh || true
chmod +x scripts/harness-hooks.mjs || true
chmod +x .agents/scripts/harness-hooks.mjs || true
chmod +x .agents/skills/capture-pitfall/scripts/record_pitfall.py || true

PYTHON_BIN="python3"
if ! command -v python3 >/dev/null 2>&1; then
  PYTHON_BIN="python"
fi

echo "[3/4] Verifying JSON schemas for .agents/hooks.json and .state/mastery_ledger.json..."
"$PYTHON_BIN" -m json.tool .agents/hooks.json > /dev/null
"$PYTHON_BIN" -m json.tool .state/mastery_ledger.json > /dev/null
echo "      JSON schemas verified OK."

echo "[4/4] Initializing Git repository and creating baseline Initializer commit..."
if [ ! -d ".git" ]; then
  git init
  git add .
  git commit -m "chore(harness): initialize Google Antigravity adaptive learning harness and 12-module ledger"
  echo "      Git repository initialized and baseline commit created."
else
  echo "      Git repository already exists. Status:"
  git status -s
fi

echo ""
echo "=================================================================="
echo " Antigravity Adaptive Learning Harness is READY."
echo " Launch CLI with:  agy --mode=auto"
echo " Or open folder in Google Antigravity App 2.0"
echo "=================================================================="
