import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadStandard, loadProject, saveProject } from '../plugins/innomation-dev/lib/config.mjs';
import { run } from '../plugins/innomation-dev/lib/run.mjs';

test('loadStandard returns the standard values', () => {
  const s = loadStandard();
  assert.equal(s.beads.phienBan, '1.4.0');
  assert.equal(s.gioiHanMB, 10);
  assert.deepEqual(s.duoiFile, ['mp4','mov','avi','mkv','png','jpg','jpeg','gif','webp','heic','docx','doc','xlsx','xls','pptx','ppt','pdf','zip','rar','7z']);
  assert.equal(s.duoiFile.length, 20);
  assert.deepEqual(s.nhan.map((n) => n.name), ['epic','task','bug','y-tuong','p0','p1','p2','p3','dang-lam','bi-chan','ha-tang']);
  for (const n of s.nhan) {
    assert.match(n.color, /^[0-9a-f]{6}$/i);
    assert.ok(n.description);
  }
  assert.deepEqual(s.boQua, ['.git','node_modules','dist','build','package','.venv','coverage','.beads']);
});

test('saveProject then loadProject round-trips', () => {
  const dir = mkdtempSync(join(tmpdir(), 'chuan-'));
  const cfg = { khachHang: 'tatc', duAn: 'xga', loai: 'agentflow', sharepoint: 'Customer/TATC/XGA', repo: null, haTang: ['a'] };
  saveProject(dir, cfg);
  assert.deepEqual(loadProject(dir), cfg);
});

test('loadProject returns null when file is missing', () => {
  assert.equal(loadProject(mkdtempSync(join(tmpdir(), 'chuan-'))), null);
});

test('run returns output and never throws', () => {
  const ok = run('node', ['-e', 'process.stdout.write("ok")']);
  assert.equal(ok.code, 0);
  assert.equal(ok.stdout, 'ok');
  const bad = run('lenh-khong-ton-tai-xyz', []);
  assert.notEqual(bad.code, 0);
});
