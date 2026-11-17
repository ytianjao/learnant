#!/usr/bin/env node
/**
 * Google Antigravity Lifecycle Hook Engine for Adaptive Learning Harness
 * Implements deterministic contracts for SessionStart, PreInvocation, PreToolUse, PostToolUse, and Stop.
 * Compatible with both Antigravity 2.0 (write_file/edit_file, NO_TOOL_CALL) and CLI (write_to_file/replace_file_content, model_stop).
 */
import fs from 'node:fs';
import path from 'node:path';

const eventType = process.argv[2] || '';

function readStdinJson() {
  try {
    const raw = fs.readFileSync(0, 'utf-8');
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function resolveWorkspaceRoot(payload) {
  if (Array.isArray(payload.workspacePaths) && payload.workspacePaths.length > 0) {
    return payload.workspacePaths[0];
  }
  if (typeof payload.cwd === 'string' && payload.cwd.trim()) {
    return payload.cwd;
  }
  const cwd = process.cwd();
  if ( path.basename(cwd) === '.agents' ) {
    return path.dirname(cwd);
  }
  return cwd;
}

function loadLedger(rootDir) {
  const ledgerPath = path.join(rootDir, '.state', 'mastery_ledger.json');
  if (!fs.existsSync(ledgerPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(ledgerPath, 'utf-8'));
  } catch {
    return null;
  }
}

function loadRecentProgress(rootDir, maxLines = 5) {
  const progPath = path.join(rootDir, '.state', 'session_progress.txt');
  if (!fs.existsSync(progPath)) return 'No prior session logs.';
  try {
    const lines = fs.readFileSync(progPath, 'utf-8').trim().split(/\r?\n/);
    return lines.slice(-maxLines).join('\n');
  } catch {
    return 'Unable to read session_progress.txt';
  }
}

function handleSessionStart(payload) {
  const rootDir = resolveWorkspaceRoot(payload);
  const ledger = loadLedger(rootDir);
  if (!ledger) {
    return {
      injectSteps: [
        {
          systemMessage: {
            systemMessage: 'WARNING: .state/mastery_ledger.json not found. Run bash scripts/bootstrap.sh (or pwsh scripts/bootstrap.ps1) first.',
            metadata: { source: 'harness-session-start' }
          }
        }
      ]
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  const modules = ledger.modules || [];
  const masteredCount = modules.filter(m => m.state === 'MASTERED').length;
  const pitfalls = modules.filter(m => m.state === 'PITFALL_LOGGED').map(m => `${m.id} (${m.title})`);
  const dueReviews = modules
    .filter(m => m.next_review_due && m.next_review_due <= today && m.state !== 'UNSEEN')
    .map(m => `${m.id} [due ${m.next_review_due}]`);
  const activeMod = modules.find(m => m.id === ledger.active_module_id) || modules[0];
  const recentLog = loadRecentProgress(rootDir, 5);

  const summary = [
    `=== ADAPTIVE LEARNING HARNESS STATE TELEMETRY (${today}) ===`,
    `Overall Mastery: ${masteredCount}/${modules.length} modules MASTERED.`,
    `Current Active Module: ${activeMod ? `${activeMod.id} - ${activeMod.title} [State: ${activeMod.state}, Score: ${activeMod.quiz_score ?? 'N/A'}, Mistakes: ${activeMod.mistake_count || 0}]` : 'None'}`,
    `Modules in PITFALL_LOGGED (Priority 1 Remediation): ${pitfalls.length ? pitfalls.join(', ') : 'None'}`,
    `Spaced Repetition Due Today: ${dueReviews.length ? dueReviews.join(', ') : 'None'}`,
    `Recent Shift Handover Log:\n${recentLog}`,
    `DIRECTIVE: Follow the Autonomous Session Protocol in AGENTS.md immediately.`
  ].join('\n');

  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: summary,
          metadata: { source: 'harness-session-start' }
        }
      }
    ]
  };
}

function handlePreInvocation(payload) {
  const rootDir = resolveWorkspaceRoot(payload);
  const ledger = loadLedger(rootDir);
  if (!ledger) return {};

  const activeMod = (ledger.modules || []).find(m => m.id === ledger.active_module_id);
  if (!activeMod) return {};

  if (activeMod.state === 'PROBING') {
    return {
      injectSteps: [
        {
          systemMessage: {
            systemMessage: `[HARNESS INVARIANT GUARD] Active module ${activeMod.id} (${activeMod.title}) is in PROBING state. DO NOT reveal formulas, numerical answers, or architectural fixes. Ask ONE adversarial question at a time or grade the user's latest answer strictly. If the user's answer is wrong or incomplete, invoke /capture-pitfall immediately.`,
            metadata: { source: 'harness-pre-invocation' }
          }
        }
      ]
    };
  }

  if (activeMod.state === 'PITFALL_LOGGED') {
    return {
      injectSteps: [
        {
          systemMessage: {
            systemMessage: `[HARNESS REMEDIATION GUARD] Active module ${activeMod.id} is in PITFALL_LOGGED state (Mistakes: ${activeMod.mistake_count}). Ensure the broken invariant is re-derived from first principles and re-tested via a fresh Socratic probe before advancing.`,
            metadata: { source: 'harness-pre-invocation' }
          }
        }
      ]
    };
  }

  return {};
}

function handlePreToolUse(payload) {
  const toolCall = payload.toolCall || {};
  const toolName = toolCall.name || '';
  const args = toolCall.args || {};

  // 1. Guard shell commands
  if (toolName === 'run_command') {
    const cmd = String(args.CommandLine || '');
    const forbiddenPatterns = [/rm\s+-rf/i, /git\s+reset\s+--hard/i, /harness-hooks\.mjs/i];
    for (const pat of forbiddenPatterns) {
      if (pat.test(cmd)) {
        return {
          decision: 'deny',
          reason: `Harness Safety Gate: Destructive or self-modifying command blocked (${cmd}).`
        };
      }
    }
    return { decision: 'allow' };
  }

  // 2. Guard edits to .state/mastery_ledger.json (supports both write_file/edit_file and write_to_file/replace_file_content)
  const targetFile = String(args.Path || args.TargetFile || '').replace(/\\/g, '/');
  if (targetFile.endsWith('mastery_ledger.json')) {
    const rootDir = resolveWorkspaceRoot(payload);
    const currentLedger = loadLedger(rootDir);
    let candidateContent = '';

    if (toolName === 'write_file' || toolName === 'write_to_file') {
      candidateContent = String(args.Content ?? args.CodeContent ?? '');
    } else if ((toolName === 'edit_file' || toolName === 'replace_file_content') && currentLedger) {
      const rawCurrent = fs.readFileSync(path.join(rootDir, '.state', 'mastery_ledger.json'), 'utf-8');
      const targetStr = String(args.Target ?? args.TargetContent ?? '');
      const replacementStr = String(args.Replacement ?? args.ReplacementContent ?? '');
      candidateContent = rawCurrent.split(targetStr).join(replacementStr);
    }

    if (candidateContent) {
      let parsedNew;
      try {
        parsedNew = JSON.parse(candidateContent);
      } catch (err) {
        return {
          decision: 'deny',
          reason: `Schema Guard Violation: Proposed edit to mastery_ledger.json produces invalid JSON (${err.message}). Fix syntax and retry.`
        };
      }

      const newModules = parsedNew.modules || [];
      for (const mod of newModules) {
        if (mod.state === 'MASTERED') {
          const score = Number(mod.quiz_score ?? 0);
          const evidence = String(mod.verification_evidence || '').trim();
          if (score < 85 || evidence.length < 15) {
            return {
              decision: 'deny',
              reason: `Pedagogical Invariant Violation on module ${mod.id}: Cannot transition to MASTERED unless quiz_score >= 85 (got ${score}) and verification_evidence (min 15 chars) documents the exact blind-test proof solved by the candidate.`
            };
          }
        }
      }
    }
  }

  return { decision: 'allow' };
}

function handlePostToolUse(payload) {
  const rootDir = resolveWorkspaceRoot(payload);
  const auditDir = path.join(rootDir, '.state');
  try {
    if (fs.existsSync(auditDir)) {
      const entry = {
        timestamp: new Date().toISOString(),
        conversationId: payload.conversationId || '',
        stepIdx: payload.stepIdx ?? -1,
        tool: payload.toolCall?.name || 'unknown',
        error: payload.error || ''
      };
      fs.appendFileSync(path.join(auditDir, 'tool_audit.jsonl'), JSON.stringify(entry) + '\n', 'utf-8');
    }
  } catch {
    // Non-blocking audit logging
  }
  return {};
}

function handleStop(payload) {
  const rootDir = resolveWorkspaceRoot(payload);
  const ledger = loadLedger(rootDir);
  if (!ledger) return { decision: 'allow' };

  // Avoid infinite continuation loops: cap automatic Stop continuations at 2 per turn sequence
  const execNum = Number(payload.executionNum ?? 0);
  const reason = payload.terminationReason || 'NO_TOOL_CALL';
  const isNormalModelStop = reason === 'NO_TOOL_CALL' || reason === 'model_stop';
  if (execNum >= 2 || payload.continuationActive === true || !isNormalModelStop) {
    return { decision: 'allow' };
  }

  const activeMod = (ledger.modules || []).find(m => m.id === ledger.active_module_id);
  if (!activeMod) return { decision: 'allow' };

  // If the agent explained a module but tried to stop before transitioning to PROBING and asking Question 1:
  if (activeMod.state === 'EXPLAINED') {
    return {
      decision: 'continue',
      reason: `Harness Auto-Advancement Gate: Module ${activeMod.id} (${activeMod.title}) is currently in 'EXPLAINED' state. Do not yield yet—immediately transition its state to 'PROBING' in .state/mastery_ledger.json and present Socratic Blind Test Round 1 (Capacity & Bottleneck Math) to the candidate.`
    };
  }

  return { decision: 'allow' };
}

// Main dispatcher
const payload = readStdinJson();
let response = {};

switch (eventType) {
  case 'SessionStart':
    response = handleSessionStart(payload);
    break;
  case 'PreInvocation':
    response = handlePreInvocation(payload);
    break;
  case 'PreToolUse':
    response = handlePreToolUse(payload);
    break;
  case 'PostToolUse':
    response = handlePostToolUse(payload);
    break;
  case 'Stop':
    response = handleStop(payload);
    break;
  default:
    response = {};
}

process.stdout.write(JSON.stringify(response));
process.exit(0);
