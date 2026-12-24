import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scaffold } from '../plugins/innomation-dev/lib/scaffold.mjs';
import { COMMANDS } from '../plugins/innomation-dev/bin/innomation.mjs';
import { fakeRunner } from './fake-runner.mjs';

const BIN = fileURLToPath(new URL('../plugins/innomation-dev/bin/innomation.mjs', import.meta.url));

test('COMMANDS co init, check, labels', () => {
  for (const k of ['init', 'check', 'labels']) assert.equal(typeof COMMANDS[k], 'function');
});

test('check --json tren thu muc vua dung in ok:true', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-'));
  try {
    scaffold(root, { khachHang: 'a', duAn: 'b', loai: 'khac', sharepoint: 'C/A/B', haTang: ['x'] }, { runner: fakeRunner(), onlyMissing: false });
    const r = spawnSync(process.execPath, [BIN, 'check', '--json'], { cwd: root, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(r.stdout).ok, true);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('lenh con la in huong dan, ma 2', () => {
  const r = spawnSync(process.execPath, [BIN, 'linh-tinh'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.ok(r.stderr.includes('Cách dùng') || r.stdout.includes('Cách dùng'));
});

test('COMMANDS co sync, session-start, import-issues, hook', () => {
  for (const k of ['sync', 'session-start', 'import-issues', 'hook']) assert.equal(typeof COMMANDS[k], 'function');
});

test('hook la ten la -> ma 2; hook pre-push luon ma 0', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-'));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hkhome-'));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  spawnSync('git', ['init', '-q'], { cwd: root });
  assert.equal(spawnSync(process.execPath, [BIN, 'hook', 'la'], { cwd: root, encoding: 'utf8', env }).status, 2);
  assert.equal(spawnSync(process.execPath, [BIN, 'hook', 'pre-push'], { cwd: root, encoding: 'utf8', env }).status, 0);
  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(home, { recursive: true, force: true });
});

test('hook pre-commit chan file lon va chi cach sua; session-start luon ma 0', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-'));
  spawnSync('git', ['init', '-q'], { cwd: root });
  fs.writeFileSync(path.join(root, 'big.bin'), Buffer.alloc(11 * 1024 * 1024));
  spawnSync('git', ['add', 'big.bin'], { cwd: root });
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hkhome-'));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const r = spawnSync(process.execPath, [BIN, 'hook', 'pre-commit'], { cwd: root, encoding: 'utf8', env });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /big\.bin/);
  assert.match(r.stderr, /media\//);
  const s = spawnSync(process.execPath, [BIN, 'session-start'], { cwd: root, encoding: 'utf8', env });
  assert.equal(s.status, 0);
  assert.match(r.stderr, /trên 10 MB/);
  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(home, { recursive: true, force: true });
});

test('CLI van chay khi goi qua duong dan lien ket (plugin cache cai qua symlink/junction)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-link-'));
  const pluginDir = fileURLToPath(new URL('../plugins/innomation-dev', import.meta.url));
  const link = path.join(tmp, 'plugin');
  try {
    fs.symlinkSync(pluginDir, link, 'junction');
    for (const name of ['innomation.mjs', 'media-sync.mjs']) {
      const r = spawnSync(process.execPath, [path.join(link, 'bin', name)], { encoding: 'utf8' });
      assert.match(r.stdout + r.stderr, /Cách dùng/, `${name} khong in gi khi goi qua lien ket`);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
