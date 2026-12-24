import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scaffold, trackedBinaries } from '../plugins/innomation-dev/lib/scaffold.mjs';
import { fakeRunner } from './fake-runner.mjs';
import { run } from '../plugins/innomation-dev/lib/run.mjs';
import { loadStandard } from '../plugins/innomation-dev/lib/config.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'scaf-'));
const answers = { khachHang: 'tatc', duAn: 'xga', loai: 'agentflow', sharepoint: 'Customer/TATC/XGA', haTang: ['alice', 'bob'] };

test('scaffold tao du file va goi git init, bd init', () => {
  const root = tmp();
  try {
    const calls = [];
    const r = scaffold(root, answers, { runner: fakeRunner(calls), onlyMissing: false });
    for (const f of ['README.md', 'infra/dich-vu.md', 'docs/phien-ban.md', 'docs/media.md', '.github/CODEOWNERS', '.innomation.json', 'CLAUDE.md', '.gitignore']) {
      assert.ok(fs.existsSync(path.join(root, f)), f);
      assert.ok(r.created.includes(f), `created ${f}`);
    }
    for (const d of ['docs', 'trao-doi', 'infra', 'media', 'mau']) assert.ok(fs.statSync(path.join(root, d)).isDirectory());
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, '.innomation.json'), 'utf8')),
      { khachHang: 'tatc', duAn: 'xga', loai: 'agentflow', sharepoint: 'Customer/TATC/XGA', repo: null, haTang: ['alice', 'bob'] });
    assert.ok(fs.readFileSync(path.join(root, '.github/CODEOWNERS'), 'utf8').includes('/infra/ @alice @bob'));
    assert.ok(fs.readFileSync(path.join(root, 'docs/phien-ban.md'), 'utf8').match(/\| 1 \| \d{4}-\d{2}-\d{2} \|/));
    assert.ok(fs.readFileSync(path.join(root, 'README.md'), 'utf8').includes('# xga'));
    assert.ok(calls.some((c) => c.cmd === 'git' && c.args[0] === 'init'));
    assert.ok(calls.some((c) => c.cmd === 'bd' && c.args.join(' ') === 'init --non-interactive --skip-agents --skip-hooks -p xga'));
    assert.ok(fs.existsSync(path.join(root, '.git/hooks/pre-commit')));
    assert.ok(fs.readFileSync(path.join(root, '.gitignore'), 'utf8').includes('*.docx'));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('scaffold lan hai onlyMissing khong ghi de', () => {
  const root = tmp();
  try {
    scaffold(root, answers, { runner: fakeRunner(), onlyMissing: false });
    fs.writeFileSync(path.join(root, 'README.md'), 'sua tay\n');
    const calls = [];
    const r = scaffold(root, answers, { runner: fakeRunner(calls), onlyMissing: true });
    assert.deepEqual(r.created, []);
    assert.ok(r.skipped.includes('README.md'));
    assert.equal(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), 'sua tay\n');
    assert.ok(!calls.some((c) => (c.cmd === 'git' && c.args[0] === 'init') || c.cmd === 'bd'));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('scaffold khong co haTang thi khong tao CODEOWNERS', () => {
  const root = tmp();
  try {
    scaffold(root, { ...answers, haTang: [] }, { runner: fakeRunner(), onlyMissing: false });
    assert.ok(!fs.existsSync(path.join(root, '.github/CODEOWNERS')));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('trackedBinaries liet ke file co duoi trong danh sach, ten co dau', () => {
  const root = tmp();
  try {
    run('git', ['init'], { cwd: root });
    fs.mkdirSync(path.join(root, 'tai lieu'));
    fs.writeFileSync(path.join(root, 'tai lieu', 'Biên bản.pdf'), 'abc');
    fs.writeFileSync(path.join(root, 'a.txt'), 'x');
    run('git', ['add', '-f', '.'], { cwd: root });
    const r = trackedBinaries(root, { runner: run, standard: loadStandard() });
    assert.deepEqual(r, [{ path: 'tai lieu/Biên bản.pdf', size: 3 }]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('scaffold: git init loi -> throw tieng Viet', () => {
  const root = tmp();
  try {
    const runner = (cmd) => (cmd === 'git' ? { code: 1, stdout: '', stderr: 'no git' } : { code: 0, stdout: '', stderr: '' });
    assert.throws(() => scaffold(root, answers, { runner }), /Không chạy được git init/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('scaffold: bd init loi -> throw tieng Viet', () => {
  const root = tmp();
  try {
    const inner = fakeRunner();
    const runner = (cmd, args, o) => (cmd === 'bd' ? { code: 1, stdout: '', stderr: 'boom' } : inner(cmd, args, o));
    assert.throws(() => scaffold(root, answers, { runner }), /bd init lỗi.*boom/s);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('scaffold khong ghi de README da co, them phan chuan vao cuoi mot lan', async () => {
  const { scaffold } = await import('../plugins/innomation-dev/lib/scaffold.mjs');
  const fsx = await import('node:fs'); const osx = await import('node:os'); const px = await import('node:path');
  const dir = fsx.mkdtempSync(px.join(osx.tmpdir(), 'scf-readme-'));
  fsx.mkdirSync(px.join(dir, '.git')); fsx.mkdirSync(px.join(dir, '.beads'));
  fsx.writeFileSync(px.join(dir, 'README.md'), '# App cua SDK\n\nNoi dung goc.\n');
  fsx.writeFileSync(px.join(dir, 'CLAUDE.md'), '# SDK\n');
  const runner = () => ({ code: 0, stdout: '', stderr: '' });
  const answers = { khachHang: 'skhcn', duAn: 'bcvt', loai: 'agentflow', sharepoint: 'Customer/SKHCN/BCVT', haTang: ['a'] };
  scaffold(dir, answers, { runner });
  scaffold(dir, answers, { runner });
  const r = fsx.readFileSync(px.join(dir, 'README.md'), 'utf8');
  assert.ok(r.startsWith('# App cua SDK'));
  assert.match(r, /Noi dung goc\./);
  assert.equal(r.split('## Theo chuẩn Innomation').length, 2);
  assert.match(r, /Customer\/SKHCN\/BCVT/);
});
