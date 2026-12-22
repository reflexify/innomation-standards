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
