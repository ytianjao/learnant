#!/usr/bin/env bash
# Google Antigravity Custom Status Line for Adaptive Learning Harness
# Reads CLI telemetry JSON from stdin and combines with .state/mastery_ledger.json

set -euo pipefail

STDIN_JSON=$(cat)

PYTHON_BIN="python3"
if ! command -v python3 >/dev/null 2>&1; then
  PYTHON_BIN="python"
fi

"$PYTHON_BIN" -c '
import sys, json, os

try:
    telemetry = json.loads(sys.argv[1]) if sys.argv[1].strip() else {}
except Exception:
    telemetry = {}

cwd = telemetry.get("cwd") or os.getcwd()
ledger_path = os.path.join(cwd, ".state", "mastery_ledger.json")

mastered = 0
total = 0
active_id = "NONE"
active_state = "IDLE"
pitfalls = 0

if os.path.exists(ledger_path):
    try:
        with open(ledger_path, "r", encoding="utf-8") as f:
            ledger = json.load(f)
        modules = ledger.get("modules", [])
        total = len(modules)
        mastered = sum(1 for m in modules if m.get("state") == "MASTERED")
        pitfalls = sum(m.get("mistake_count", 0) for m in modules)
        active_id = ledger.get("active_module_id", "NONE")
        for m in modules:
            if m.get("id") == active_id:
                active_state = m.get("state", "UNSEEN")
                break
    except Exception:
        pass

model_obj = telemetry.get("model") or {}
model_name = model_obj.get("display_name") or "Gemini 4 Argon"
effort = model_obj.get("effort") or "high"

ctx = telemetry.get("context_window") or {}
used_pct = ctx.get("used_percentage") or 0.0
agent_state = (telemetry.get("agent_state") or "idle").upper()
cost_obj = telemetry.get("cost") or {}
total_usd = cost_obj.get("total_usd") or 0.0

# ANSI colors
RESET = "\033[0m"
BOLD = "\033[1m"
BLUE = "\033[38;5;33m"
GREEN = "\033[38;5;40m"
YELLOW = "\033[38;5;214m"
RED = "\033[38;5;196m"
CYAN = "\033[38;5;45m"

ctx_color = GREEN if used_pct < 50 else (YELLOW if used_pct < 75 else RED)
state_color = CYAN if active_state in ("EXPLAINED", "PROBING") else (RED if active_state == "PITFALL_LOGGED" else GREEN)

pct_mastery = int((mastered / total) * 100) if total > 0 else 0
bar_filled = int(pct_mastery / 10)
bar = "█" * bar_filled + "░" * (10 - bar_filled)

print(
    f"{BOLD}{BLUE}[L5/Anthropic Harness]{RESET} "
    f"Mastery: {GREEN}{bar} {mastered}/{total} ({pct_mastery}%){RESET} | "
    f"Active: {BOLD}{active_id}{RESET} [{state_color}{active_state}{RESET}] | "
    f"Pitfalls: {RED}{pitfalls}{RESET} | "
    f"Agent: {agent_state} ({model_name}/{effort}) | "
    f"Ctx: {ctx_color}{used_pct:.1f}%{RESET} | "
    f"${total_usd:.3f}"
)
' "$STDIN_JSON"
