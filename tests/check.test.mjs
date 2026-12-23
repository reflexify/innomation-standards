import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkProject, gitVersionOk } from '../plugins/innomation-dev/lib/check.mjs';
import { scaffold } from '../plugins/innomation-dev/lib/scaffold.mjs';
import { run } from '../plugins/innomation-dev/lib/run.mjs';
import { fakeRunner } from './fake-runner.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'chk-'));
const answers = { khachHang: 'tatc', duAn: 'xga', loai: 'khac', sharepoint: 'Customer/TATC/XGA', haTang: ['alice'] };
const item = (r, id) => r.items.find((i) => i.id === id);

test('gitVersionOk', () => {
  assert.equal(gitVersionOk('git version 2.56.1.windows.2'), true);
  assert.equal(gitVersionOk('git version 2.57.0'), true);
  assert.equal(gitVersionOk('git version 3.0.0'), true);
  assert.equal(gitVersionOk('git version 2.39.2.windows.1'), false);
  assert.equal(gitVersionOk('git version 2.56.0'), false);
  assert.equal(gitVersionOk('loi'), false);
});

test('checkProject ok ngay sau scaffold, thieu dich-vu thi sai', () => {
  const root = tmp();
  try {
    scaffold(root, answers, { runner: fakeRunner(), onlyMissing: false });
    const r = checkProject(root, { runner: run });
    assert.deepEqual(r.items.filter((i) => !i.ok), []);
    assert.equal(r.ok, true);
    for (const id of ['thu-muc', 'claude-md', 'gitignore', 'innomation-json', 'phien-ban', 'media-md', 'dich-vu', 'codeowners', 'git-hook', 'beads', 'file-lon-trong-git', 'git-version']) {
      assert.ok(item(r, id), id);
    }
    fs.rmSync(path.join(root, 'infra/dich-vu.md'));
    const r2 = checkProject(root, { runner: run });
    assert.equal(item(r2, 'dich-vu').ok, false);
    assert.equal(r2.ok, false);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('checkProject bao file lon dang duoc git theo doi', () => {
  const root = tmp();
  try {
    scaffold(root, answers, { runner: fakeRunner(), onlyMissing: false });
    fs.writeFileSync(path.join(root, 'big.bin'), Buffer.alloc(11 * 1024 * 1024));
    run('git', ['add', 'big.bin'], { cwd: root });
    const r = checkProject(root, { runner: run });
    assert.equal(item(r, 'file-lon-trong-git').ok, false);
    assert.ok(item(r, 'file-lon-trong-git').detail.includes('big.bin'));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('checkProject thu muc trong khong co gi', () => {
  const root = tmp();
  try {
    const r = checkProject(root, { runner: run });
    assert.equal(r.ok, false);
    assert.equal(item(r, 'innomation-json').ok, false);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('check: duong dan goc dai hon 60 ky tu -> muc duong-dan khong ok kem goi y', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chk-'));
  const long = path.join(root, 'a'.repeat(30), 'b'.repeat(30));
  fs.mkdirSync(long, { recursive: true });
  const item = checkProject(long).items.find((i) => i.id === 'duong-dan');
  assert.equal(item.ok, false);
  assert.match(item.detail, /C:\\Projects\\<khach-hang>\\<du-an>/);
});
