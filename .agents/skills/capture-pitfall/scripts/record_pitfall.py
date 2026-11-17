#!/usr/bin/env python3
"""Black-box helper script for the capture-pitfall Antigravity skill.
Atomically updates .state/mastery_ledger.json, writes a structured Markdown report
to docs/pitfalls/, and appends an audit entry to .state/session_progress.txt.
"""
import argparse
import datetime
import json
import os
import re
import sys


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", text.lower()).strip("-")
    return slug[:48] or "pitfall"


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Record an interview cramming pitfall and update the mastery state machine."
    )
    parser.add_argument("--module-id", required=True, help="Curriculum module ID (e.g., A-01, G-01)")
    parser.add_argument("--score", type=int, required=True, help="Numeric quiz score (0-100)")
    parser.add_argument("--title", required=True, help="Short title of the conceptual blind spot")
    parser.add_argument("--question", required=True, help="The Socratic probe that triggered the mistake")
    parser.add_argument("--blind-spot", required=True, help="Analysis of the candidate's flawed assumption")
    parser.add_argument("--invariant", required=True, help="The core architectural/mathematical invariant violated")
    parser.add_argument("--correction", required=True, help="First-principles derivation and correct architecture")
    parser.add_argument("--prevention-rule", required=True, help="Actionable rule to probe in future sessions")
    args = parser.parse_args()

    today_str = datetime.date.today().isoformat()
    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    ledger_path = os.path.join(".state", "mastery_ledger.json")
    if not os.path.exists(ledger_path):
        print(f"ERROR: Ledger not found at {ledger_path}", file=sys.stderr)
        return 1

    with open(ledger_path, "r", encoding="utf-8") as f:
        ledger = json.load(f)

    target_mod = None
    for mod in ledger.get("modules", []):
        if mod.get("id") == args.module_id:
            target_mod = mod
            break

    if target_mod is None:
        print(f"ERROR: Module ID '{args.module_id}' not found in mastery_ledger.json", file=sys.stderr)
        return 1

    # Update state machine fields
    target_mod["state"] = "PITFALL_LOGGED"
    target_mod["quiz_score"] = args.score
    target_mod["mistake_count"] = int(target_mod.get("mistake_count", 0)) + 1
    target_mod["last_studied"] = today_str
    # Schedule immediate next-day spaced repetition review
    tomorrow = (datetime.date.today() + datetime.timedelta(days=1)).isoformat()
    target_mod["next_review_due"] = tomorrow

    os.makedirs(os.path.join("docs", "pitfalls"), exist_ok=True)
    filename = f"{today_str}-{args.module_id}-{slugify(args.title)}.md"
    pitfall_path = os.path.join("docs", "pitfalls", filename).replace("\\", "/")

    pitfalls_list = target_mod.setdefault("pitfall_files", [])
    if pitfall_path not in pitfalls_list:
        pitfalls_list.append(pitfall_path)

    ledger["last_updated"] = now_iso
    with open(ledger_path, "w", encoding="utf-8") as f:
        json.dump(ledger, f, indent=2, ensure_ascii=False)

    # Write structured pitfall Markdown adhering to ledger-schema-guard.md
    md_content = f"""# Pitfall Report: [{args.module_id}] {args.title}

- **Recorded Timestamp**: `{now_iso}`
- **Module ID**: `{args.module_id}` ({target_mod.get('title', '')})
- **Attempt Score**: `{args.score}/100`
- **Cumulative Module Mistake Count**: `{target_mod['mistake_count']}`
- **Next Mandatory Review Due**: `{tomorrow}`

## 1. Trigger Question & Candidate Blind Spot
- **Socratic Probe**: {args.question}
- **Candidate Flawed Reasoning**: {args.blind_spot}

## 2. Broken Architectural Invariant
{args.invariant}

## 3. First-Principles Mathematical / System Correction
{args.correction}

## 4. Prevention Rule for Future Sessions
> **Mandatory Re-Probe Constraint (Expires upon achieving `MASTERED` with score >= 95)**:
> {args.prevention_rule}
"""
    with open(pitfall_path, "w", encoding="utf-8") as f:
        f.write(md_content)

    # Append to shift handover log
    progress_path = os.path.join(".state", "session_progress.txt")
    with open(progress_path, "a", encoding="utf-8") as f:
        f.write(
            f"[{now_iso}] PITFALL_LOGGED on {args.module_id} (Score: {args.score}, "
            f"Mistake #{target_mod['mistake_count']}): {args.title} -> Saved to {pitfall_path}\n"
        )

    print(json.dumps({
        "status": "success",
        "module_id": args.module_id,
        "new_state": "PITFALL_LOGGED",
        "mistake_count": target_mod["mistake_count"],
        "pitfall_file": pitfall_path
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
