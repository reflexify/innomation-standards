import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkProject } from '../plugins/innomation-dev/lib/check.mjs';
import { installGitHooks, preCommitCheck, prePushCheck } from '../plugins/innomation-dev/lib/hooks.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'hook-'));
const MB = 1024 * 1024;

function fakeRepo() {
  const root = tmp();
  fs.mkdirSync(path.join(root, '.git', 'hooks'), { recursive: true });
  return root;
}

test('installGitHooks ghi pre-commit va pre-push goi shim', () => {
  const root = fakeRepo();
  installGitHooks(root);
  const pc = fs.readFileSync(path.join(root, '.git/hooks/pre-commit'), 'utf8');
  const pp = fs.readFileSync(path.join(root, '.git/hooks/pre-push'), 'utf8');
  assert.ok(pc.startsWith('#!/bin/sh\n'));
  assert.ok(pc.includes('# innomation-hook'));
  assert.ok(pc.includes('"$HOME/.innomation/bin/innomation" hook pre-commit'));
  assert.ok(pp.includes('"$HOME/.innomation/bin/innomation" hook pre-push'));
  assert.ok(!pc.includes('set -e') && !pc.includes('\r'));
  assert.ok(pp.trimEnd().endsWith('exit 0'));
});

test('installGitHooks giu hook cu duoi ten .truoc-innomation va goi lai no', () => {
  const root = fakeRepo();
  const p = path.join(root, '.git/hooks/pre-commit');
  fs.writeFileSync(p, '#!/bin/sh\necho cu\n');
  installGitHooks(root);
  assert.equal(fs.readFileSync(p + '.truoc-innomation', 'utf8'), '#!/bin/sh\necho cu\n');
  assert.ok(fs.readFileSync(p, 'utf8').includes('"$(dirname "$0")/pre-commit.truoc-innomation" "$@"'));
});

test('installGitHooks chay lai khong doi ten hook cua minh', () => {
  const root = fakeRepo();
  installGitHooks(root);
  installGitHooks(root);
  assert.ok(!fs.existsSync(path.join(root, '.git/hooks/pre-commit.truoc-innomation')));
  assert.ok(!fs.existsSync(path.join(root, '.git/hooks/pre-push.truoc-innomation')));
});

test('preCommitCheck liet ke file lon hon gioi han', () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, 'nho.txt'), 'x'.repeat(1024));
  const big = path.join(root, 'lon.bin');
  fs.writeFileSync(big, '');
  fs.truncateSync(big, 11 * MB);
  const runner = () => ({ code: 0, stdout: 'nho.txt\0lon.bin\0mat.txt\0', stderr: '' });
  const r = preCommitCheck(root, { runner });
  assert.equal(r.ok, false);
  assert.deepEqual(r.tooBig, [{ path: 'lon.bin', size: 11 * MB }]);
});

test('preCommitCheck ok khi khong co file lon va tham so git dung', () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, 'a.txt'), 'a');
  let seen;
  const runner = (cmd, args, o) => { seen = { cmd, args, o }; return { code: 0, stdout: 'a.txt\0', stderr: '' }; };
  const r = preCommitCheck(root, { runner });
  assert.deepEqual(r, { ok: true, tooBig: [] });
  assert.equal(seen.cmd, 'git');
  assert.deepEqual(seen.args, ['diff', '--cached', '--name-only', '-z', '--diff-filter=AM']);
  assert.equal(seen.o.cwd, root);
});

test('preCommitCheck ton trong limitBytes', () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, 'a.txt'), 'abcdef');
  const runner = () => ({ code: 0, stdout: 'a.txt\0', stderr: '' });
  assert.equal(preCommitCheck(root, { runner, limitBytes: 5 }).ok, false);
});

test('prePushCheck tra chuoi nhac, khong nem loi khi runner loi', () => {
  assert.equal(prePushCheck('/r', { runner: () => ({ code: 0, stdout: 'Con 2 file\n', stderr: '' }) }), 'Con 2 file');
  assert.equal(prePushCheck('/r', { runner: () => ({ code: 1, stdout: '', stderr: 'loi' }) }), '');
  assert.equal(prePushCheck('/r', { runner: () => { throw new Error('boom'); } }), '');
});

test('prePushCheck chay media-sync qua sh', () => {
  let seen;
  prePushCheck('/r', { home: '/h', runner: (cmd, args, o) => { seen = { cmd, args, o }; return { code: 0, stdout: '', stderr: '' }; } });
  assert.equal(seen.cmd, 'sh');
  assert.deepEqual(seen.args, ['/h/.innomation/bin/media-sync', 'status', '--short']);
  assert.equal(seen.o.cwd, '/r');
});

test('preCommitCheck bat file lon ten tieng Viet trong repo git that', () => {
  const root = tmp();
  const g = (...a) => { const r = spawnSync('git', a, { cwd: root, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  g('init', '-q');
  const f = path.join(root, 'Biên bản họp.mp4');
  fs.writeFileSync(f, '');
  fs.truncateSync(f, 11 * MB);
  g('add', '-A');
  const r = preCommitCheck(root);
  assert.equal(r.ok, false);
  assert.deepEqual(r.tooBig, [{ path: 'Biên bản họp.mp4', size: 11 * MB }]);
});

test('installGitHooks khong ghi de ban sao luu cu', () => {
  const root = fakeRepo();
  const p = path.join(root, '.git/hooks/pre-commit');
  fs.writeFileSync(p + '.truoc-innomation', 'CU1');
  fs.writeFileSync(p, '#!/bin/sh\necho moi\n');
  installGitHooks(root);
  assert.equal(fs.readFileSync(p + '.truoc-innomation', 'utf8'), 'CU1');
  const extra = fs.readdirSync(path.dirname(p)).filter((n) => n.startsWith('pre-commit.truoc-innomation.'));
  assert.equal(extra.length, 1);
  assert.match(fs.readFileSync(path.join(path.dirname(p), extra[0]), 'utf8'), /echo moi/);
});

test('hook pre-push cu: ma thoat cua hook cu duoc giu (|| exit $?)', () => {
  const root = fakeRepo();
  installGitHooks(root);
  const pp = fs.readFileSync(path.join(root, '.git/hooks/pre-push'), 'utf8');
  assert.ok(pp.includes('pre-push.truoc-innomation" "$@" || exit $?'));
  assert.ok(pp.includes('hook pre-push') && pp.trimEnd().endsWith('exit 0'));
});

function realRepo() {
  const root = tmp();
  spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
  spawnSync('git', ['-c', 'user.email=a@b.c', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'x'], { cwd: root });
  return root;
}

test('installGitHooks trong git worktree (.git la file): cai vao thu muc hooks chung, khong ENOTDIR', () => {
  const main = realRepo();
  const wt = path.join(tmp(), 'wt');
  const r = spawnSync('git', ['worktree', 'add', '-q', wt, '-b', 'nhanh'], { cwd: main, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.statSync(path.join(wt, '.git')).isFile());
  const info = installGitHooks(wt);
  assert.ok(fs.readFileSync(path.join(main, '.git/hooks/pre-commit'), 'utf8').includes('# innomation-hook'));
  assert.deepEqual(info.warnings, []);
  const c = checkProject(wt);
  assert.equal(c.items.find((i) => i.id === 'git-hook').ok, true);
});

test('installGitHooks tao thu muc hooks neu thieu', () => {
  const root = realRepo();
  fs.rmSync(path.join(root, '.git/hooks'), { recursive: true, force: true });
  installGitHooks(root);
  assert.ok(fs.existsSync(path.join(root, '.git/hooks/pre-push')));
});

test('core.hooksPath da dat: installGitHooks tra canh bao, check bao git-hooks-path khong ok', () => {
  const root = realRepo();
  spawnSync('git', ['config', 'core.hooksPath', '.beads/hooks'], { cwd: root });
  const info = installGitHooks(root);
  assert.equal(info.warnings.length, 1);
  assert.match(info.warnings[0], /core\.hooksPath = \.beads\/hooks.*không chạy/);
  const item = checkProject(root).items.find((i) => i.id === 'git-hooks-path');
  assert.equal(item.ok, false);
  assert.match(item.detail, /\.beads\/hooks/);
});
