import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeGitignore } from '../plugins/innomation-dev/lib/gitignore.mjs';
import { loadStandard } from '../plugins/innomation-dev/lib/config.mjs';

const std = loadStandard();
const lines = ['trao-doi/', 'media/', ...std.duoiFile.map((e) => `*.${e}`)];
const count = (text, line) => text.split(/\r?\n/).filter((l) => l.trim() === line).length;

test('keeps existing node_modules/ without duplicating, adds the rest', () => {
  const out = mergeGitignore('node_modules/\ndist\n', lines, []);
  assert.equal(count(out, 'node_modules/'), 1);
  assert.equal(std.duoiFile.length, 20);
  for (const l of lines) assert.equal(count(out, l), 1, l);
  assert.ok(out.includes('# --- innomation: chuan ---'));
});

test('does not repeat a standard line already present', () => {
  const out = mergeGitignore('media/\n*.png   \n', lines, []);
  assert.equal(count(out, 'media/'), 1);
  assert.equal(count(out, '*.png'), 1);
});

test('adds exceptions with reason', () => {
  const out = mergeGitignore('', lines, [{ path: 'docs/img/logo.png', reason: 'logo của dự án' }]);
  assert.ok(out.includes('# ly do: logo của dự án\n!docs/img/logo.png'));
});

test('idempotent', () => {
  const ex = [{ path: 'docs/img/logo.png', reason: 'logo' }];
  const once = mergeGitignore('node_modules/\n', lines, ex);
  assert.equal(mergeGitignore(once, lines, ex), once);
});

test('no change when everything already present', () => {
  const once = mergeGitignore('', lines, []);
  assert.equal(mergeGitignore(once, lines, []), once);
});

test('keeps CRLF', () => {
  const out = mergeGitignore('node_modules/\r\nmedia/\r\n', lines, [{ path: 'a.png', reason: 'r' }]);
  assert.ok(!/(^|[^\r])\n/.test(out));
  assert.equal(count(out, 'media/'), 1);
  assert.equal(mergeGitignore(out, lines, [{ path: 'a.png', reason: 'r' }]), out);
});

test('file without trailing newline', () => {
  const out = mergeGitignore('node_modules/', lines, []);
  assert.ok(out.startsWith('node_modules/\n'));
});
