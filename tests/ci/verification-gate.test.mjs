import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { visualOnly } from '../../scripts/ci/verification-gate.mjs';

const before = 'a'.repeat(40), after = 'b'.repeat(40);
const path = 'tests/dispatch/visual-preview.spec.ts';
const event = { before, after, ref: 'refs/heads/tms-pro-batch2b1-assignments', created: false, deleted: false, forced: false };
const context = { eventName: 'push', head: after, ref: event.ref };
const record = (file = path, metadata = ':100644 100644 abc def M') => `${metadata}\0${file}\0`;
function fakeGit(raw = record(), overrides = {}) {
  return args => {
    if (args[0] in overrides) return overrides[args[0]];
    return ({ 'rev-parse': after, 'merge-base': '', 'rev-list': after, show: before, 'diff-tree': raw })[args[0]];
  };
}
test('approved existing visual test permits reduced verification without message marker', () => {
  assert.equal(visualOnly(event, context, fakeGit()), true);
});
for (const file of ['src/app/page.tsx', 'supabase/migrations/new.sql', 'package-lock.json', 'package.json',
  '.github/workflows/visual-preview.yml', '.github/workflows/batch1-verification.yml', 'scripts/ci/verification-gate.mjs',
  'docs/batch2b-acceptance.md', 'tests/dispatch/visual-preview.spec.ts.bak']) {
  test(`mixed changes require regressions: ${file}`, () => assert.equal(visualOnly(
    { ...event, head_commit: { message: '[visual-only]' } }, context, fakeGit(record() + record(file))), false));
}
for (const [name, patch] of Object.entries({ newBranch: { created: true }, deleted: { deleted: true },
  forced: { forced: true }, missingFlag: { forced: undefined }, zeroBase: { before: '0'.repeat(40) },
  malformedBase: { before: '--all' }, emptyRange: { before: after }, differentHead: { after: 'c'.repeat(40) } })) {
  test(`ambiguous event requires regressions: ${name}`, () => assert.equal(visualOnly({ ...event, ...patch }, context, fakeGit()), false));
}
test('non-push events require regressions', () => assert.equal(visualOnly(event, { ...context, eventName: 'workflow_dispatch' }, fakeGit()), false));
test('wrong checkout requires regressions', () => assert.equal(visualOnly(event, context, fakeGit(record(), { 'rev-parse': before })), false));
test('missing history or failed Git requires regressions', () => assert.equal(visualOnly(event, context, () => { throw Error('unavailable'); }), false));
test('merge history requires regressions', () => assert.equal(visualOnly(event, context, fakeGit(record(), { show: `${before} ${after}` })), false));
test('empty diff requires regressions', () => assert.equal(visualOnly(event, context, fakeGit('')), false));
test('malformed diff requires regressions', () => assert.equal(visualOnly(event, context, fakeGit('invalid')), false));
for (const metadata of [':000000 100644 000 abc A', ':100644 000000 abc 000 D', ':100644 120000 abc def T', ':100644 100755 abc def M']) {
  test(`unsafe file status requires regressions: ${metadata}`, () => assert.equal(visualOnly(event, context, fakeGit(record(path, metadata))), false));
}
test('actual Git: multi-commit approved push passes; reverted application edit still fails', () => {
  const root = mkdtempSync(join(tmpdir(), 'tms-gate-'));
  const git = args => execFileSync('git', ['-c', 'user.name=Gate Test', '-c', 'user.email=gate@example.test', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const save = (file, value) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), value); };
  const commit = () => { git(['add', '.']); git(['commit', '-m', 'synthetic']); return git(['rev-parse', 'HEAD']).trim(); };
  try {
    git(['init']); save(path, 'initial'); save('src/app.ts', 'original'); const base = commit();
    save(path, 'first'); commit(); save(path, 'second'); const visualHead = commit();
    assert.equal(visualOnly({ ...event, before: base, after: visualHead }, { ...context, head: visualHead }, git), true);
    save('src/app.ts', 'changed'); commit(); save('src/app.ts', 'original'); const final = commit();
    assert.equal(visualOnly({ ...event, before: base, after: final }, { ...context, head: final }, git), false);
  } finally {
    // Delete only this newly created synthetic test repository, never a checkout.
    if (dirname(realpathSync(root)) === realpathSync(tmpdir()) && basename(root).startsWith('tms-gate-')) rmSync(root, { recursive: true });
  }
});
