import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Only this existing screenshot test is approved for the reduced verification
// path. Workflow, gate, docs, dependency, application and migration edits are NOT.
export const approvedVisualFiles = new Set(['tests/dispatch/visual-preview.spec.ts']);
const sha = /^[0-9a-f]{40}$/;
const validSha = value => typeof value === 'string' && sha.test(value) && !/^0+$/.test(value);

export function visualOnly(event, context, git = args => execFileSync('git', args, {
  encoding: 'utf8', timeout: 10000, maxBuffer: 4 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
})) {
  try {
    if (context.eventName !== 'push' || event.created !== false || event.deleted !== false || event.forced !== false ||
      !validSha(event.before) || !validSha(event.after) || event.before === event.after ||
      event.after !== context.head || event.ref !== context.ref ||
      event.ref !== 'refs/heads/tms-pro-batch2b1-assignments') return false;
    if (git(['rev-parse', 'HEAD']).trim() !== event.after) return false;
    git(['merge-base', '--is-ancestor', event.before, event.after]);
    const commits = git(['rev-list', '--reverse', `${event.before}..${event.after}`]).trim().split('\n');
    if (!commits.length || commits.some(commit => !validSha(commit))) return false;
    let previous = event.before;
    let changed = false;
    for (const commit of commits) {
      // Require a complete linear push; merges and rewritten history fail closed.
      if (git(['show', '-s', '--format=%P', commit]).trim() !== previous) return false;
      const raw = git(['diff-tree', '--no-commit-id', '--raw', '-r', '-z', '--no-renames', previous, commit]);
      if (raw) {
        const tokens = raw.split('\0');
        if (tokens.pop() !== '' || tokens.length % 2) return false;
        for (let i = 0; i < tokens.length; i += 2) {
          // Existing regular files only: additions, removals, renames, symlinks,
          // executable mode changes and malformed records require regressions.
          if (!/^:100644 100644 [0-9a-f]+ [0-9a-f]+ M$/.test(tokens[i]) ||
            !approvedVisualFiles.has(tokens[i + 1])) return false;
          changed = true;
        }
      }
      previous = commit;
    }
    return changed && previous === event.after;
  } catch { return false; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let result = false;
  try {
    result = visualOnly(JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')), {
      eventName: process.env.GITHUB_EVENT_NAME, head: process.env.GITHUB_SHA, ref: process.env.GITHUB_REF,
    });
  } catch { /* Missing/malformed event data must run full regression verification. */ }
  console.log(result ? 'Verified screenshot-test-only changes; visual workflow required.' : 'Full regression verification required.');
  // Failure to publish an output fails the gate job; its dependent job runs.
  appendFileSync(process.env.GITHUB_OUTPUT, `visual_only=${result}\n`);
}
