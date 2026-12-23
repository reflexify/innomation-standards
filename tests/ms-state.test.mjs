import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../plugins/innomation-dev/lib/run.mjs';
import { isChanged, statePath, loadState, saveState, sha1File } from '../plugins/innomation-dev/lib/ms/state.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'msstate-'));
const entry = { size: 10, mtimeMs: 1000, sha1: 'abc' };

test('isChanged: khac size la doi, khong tinh sha1', () => {
  assert.equal(isChanged(entry, { size: 11, mtimeMs: 1000 }, () => { throw new Error('khong duoc goi'); }), true);
});

test('isChanged: cung size cung mtime la khong doi, khong tinh sha1', () => {
  assert.equal(isChanged(entry, { size: 10, mtimeMs: 1000 }, () => { throw new Error('khong duoc goi'); }), false);
});

test('isChanged: cung size khac mtime thi so sha1', () => {
  assert.equal(isChanged(entry, { size: 10, mtimeMs: 2000 }, () => 'abc'), false);
  assert.equal(isChanged(entry, { size: 10, mtimeMs: 2000 }, () => 'xyz'), true);
});

test('isChanged: chua co entry hoac entry dang tai do (khong co size) la doi', () => {
  assert.equal(isChanged(undefined, { size: 1, mtimeMs: 1 }, () => ''), true);
  assert.equal(isChanged({ session: { uploadUrl: 'u' } }, { size: 1, mtimeMs: 1 }, () => ''), true);
});

test('statePath nam trong .git/innomation, ho tro worktree', () => {
  const root = tmp();
  run('git', ['init', '-q'], { cwd: root });
  assert.equal(statePath(root), path.join(root, '.git', 'innomation', 'media-sync.json'));
  run('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--allow-empty', '-qm', 'x'], { cwd: root });
  const wt = path.join(tmp(), 'wt');
  run('git', ['worktree', 'add', '-q', wt, '-b', 'nhanh'], { cwd: root });
  const p = statePath(wt);
  assert.ok(p.replace(/\\/g, '/').includes('/.git/worktrees/'), p);
  assert.ok(p.endsWith('media-sync.json'));
});

test('saveState ghi nguyen tu, loadState doc lai; file chua co thi rong', () => {
  const file = path.join(tmp(), 'sub', 'media-sync.json');
  assert.deepEqual(loadState(file), {});
  saveState(file, { 'a/b.txt': entry });
  assert.deepEqual(loadState(file), { 'a/b.txt': entry });
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['media-sync.json']);
});

test('loadState: JSON hong thi coi la rong va canh bao', () => {
  const file = path.join(tmp(), 's.json');
  fs.writeFileSync(file, '{hong');
  const warns = [];
  assert.deepEqual(loadState(file, { warn: (m) => warns.push(m) }), {});
  assert.equal(warns.length, 1);
  assert.match(warns[0], /media-sync\.json|s\.json/);
});

test('sha1File tinh sha1 bang stream', async () => {
  const f = path.join(tmp(), 'x.bin');
  fs.writeFileSync(f, 'hello');
  assert.equal(await sha1File(f), 'aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d');
});

test('saveState: rename bi EPERM thi thu lai toi da 3 lan roi thanh cong', () => {
  const dir = tmp();
  const file = path.join(dir, 'x', 's.json');
  const orig = fs.renameSync;
  let n = 0;
  fs.renameSync = (a, b) => { n += 1; if (n < 3) { const e = new Error('perm'); e.code = 'EPERM'; throw e; } return orig(a, b); };
  try { saveState(file, { a: 1 }); } finally { fs.renameSync = orig; }
  assert.equal(n, 3);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { a: 1 });
});

test('saveState: loi khac EPERM/EBUSY throw ngay, EPERM mai thi throw sau 3 lan', () => {
  const dir = tmp();
  const orig = fs.renameSync;
  let n = 0;
  fs.renameSync = () => { n += 1; const e = new Error('x'); e.code = 'EPERM'; throw e; };
  try { assert.throws(() => saveState(path.join(dir, 's.json'), {}), /x/); } finally { fs.renameSync = orig; }
  assert.equal(n, 3);
  n = 0;
  fs.renameSync = () => { n += 1; const e = new Error('y'); e.code = 'ENOENT'; throw e; };
  try { assert.throws(() => saveState(path.join(dir, 's2.json'), {}), /y/); } finally { fs.renameSync = orig; }
  assert.equal(n, 1);
});
