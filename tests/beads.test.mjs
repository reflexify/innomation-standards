import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { githubEnv, syncAll, sessionStart, importIssues } from '../plugins/innomation-dev/lib/beads.mjs';

const TOKEN = 'gho_SECRETTOKEN123';
const ok = (stdout = '') => ({ code: 0, stdout, stderr: '' });
const bad = (stderr = 'loi') => ({ code: 1, stdout: '', stderr });

function mk(handlers = {}) {
  const calls = [];
  const runner = (cmd, args = [], opts = {}) => {
    calls.push({ cmd, args, opts });
    const key = `${cmd} ${args.join(' ')}`;
    for (const [pat, h] of Object.entries(handlers)) {
      if (key.startsWith(pat)) return typeof h === 'function' ? h(args, opts) : h;
    }
    if (key.startsWith('gh auth token')) return ok(`${TOKEN}\n`);
    if (key.startsWith('git merge-base')) return bad('');
    if (key.startsWith('git diff --cached')) return ok('docs/phien-ban.md\0');
    if (key.startsWith('bd config get')) return ok('');
    return ok('');
  };
  return { runner, calls };
}

function repo({ beads = true, project = { repo: 'org/r' }, docs = true } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bd-'));
  fs.mkdirSync(path.join(root, 'docs'));
  fs.writeFileSync(path.join(root, 'docs', 'phien-ban.md'), '# Phiên bản\n\n| Phiên bản | Ngày | File | Nội dung | Ghi chú |\n|---|---|---|---|---|\n');
  fs.writeFileSync(path.join(root, 'docs', 'dich-vu.md'), '# Dịch vụ\n');
  fs.writeFileSync(path.join(root, 'docs', 'media.md'), '# Media\n');
  if (beads) fs.mkdirSync(path.join(root, '.beads'));
  if (project) fs.writeFileSync(path.join(root, '.innomation.json'), JSON.stringify(project));
  return root;
}

const names = (calls) => calls.map((c) => `${c.cmd} ${c.args.join(' ')}`);
const deps = (runner, extra = {}) => ({
  runner, today: '2026-12-23', mediaStatus: async () => ({ pending: [] }), mediaPush: async () => 'ok', ...extra,
});

test('githubEnv: token tu gh auth token; loi thi throw tieng Viet', () => {
  const { runner } = mk();
  assert.equal(githubEnv({ runner }).GITHUB_TOKEN, TOKEN);
  const { runner: r2 } = mk({ 'gh auth token': bad('x') });
  assert.throws(() => githubEnv({ runner: r2 }), /Chưa đăng nhập GitHub\. Chạy: gh auth login/);
});

test('syncAll co remote: 5 buoc dung thu tu, --push-only, khong --force, token chi o bd github sync va gh', async () => {
  const root = repo();
  const order = [];
  const { runner, calls } = mk({
    'git diff --name-only': ok('docs/dich-vu.md\0'),
    'bd list': ok('[]'),
  });
  const d = deps(runner, { description: 'sua dich vu', mediaPush: async () => { order.push('media'); return 'xong'; } });
  const r = await syncAll(root, d);
  assert.equal(r.exitCode, 0, JSON.stringify(r.steps));
  assert.deepEqual(r.steps.map((s) => s.name), ['phien-ban', 'media-sync', 'commit', 'beads', 'github']);
  const n = names(calls);
  const idx = (p) => n.findIndex((x) => x.startsWith(p));
  assert.ok(idx('git commit') > -1 && idx('git commit') < idx('bd dolt push'));
  assert.ok(idx('bd dolt push') < idx('bd github sync'));
  assert.ok(idx('bd github sync') < idx('gh issue list'));
  for (const c of calls) {
    assert.ok(!c.args.includes('--force'));
    if (c.cmd === 'bd' && c.args[0] === 'github') assert.ok(c.args.includes('--push-only'));
    const hasTok = c.opts.env?.GITHUB_TOKEN === TOKEN;
    const should = (c.cmd === 'bd' && c.args[0] === 'github') || (c.cmd === 'gh' && c.args[0] === 'issue');
    assert.equal(hasTok, should, `${c.cmd} ${c.args.join(' ')}`);
  }
  assert.match(fs.readFileSync(path.join(root, 'docs', 'phien-ban.md'), 'utf8'), /\| 1 \| 2026-12-23 \| docs\/dich-vu\.md \| sua dich vu/);
  const commit = calls.find((c) => c.cmd === 'git' && c.args[0] === 'commit');
  assert.equal(commit.args[2], 'docs: phien ban tai lieu 1 va danh muc media');
  const add = calls.find((c) => c.cmd === 'git' && c.args[0] === 'add');
  assert.ok(!add.args.includes('-A') && !add.args.includes('.'));
  assert.deepEqual(add.args.slice(2), ['docs/phien-ban.md', 'docs/media.md', 'docs/dich-vu.md']);
});

test('syncAll: token khong lo ra trong detail cua cac buoc', async () => {
  const root = repo();
  const { runner } = mk({ 'bd github sync': bad(`401 token ${TOKEN} invalid`), 'bd list': ok('[]') });
  const r = await syncAll(root, deps(runner));
  assert.equal(r.exitCode, 1);
  assert.ok(!JSON.stringify(r).includes(TOKEN));
  assert.match(r.steps.find((s) => s.name === 'github').detail, /\*\*\*/);
});

test('syncAll khong co remote: khong bd dolt push, co loi Chua co repo chinh thuc', async () => {
  const root = repo();
  const { runner, calls } = mk({ 'git remote get-url': bad('no') });
  const r = await syncAll(root, deps(runner));
  assert.equal(r.exitCode, 0);
  assert.ok(!names(calls).some((x) => x.startsWith('bd dolt push') || x.startsWith('bd github')));
  assert.match(r.steps.find((s) => s.name === 'beads').detail, /Chưa có repo chính thức/);
});

test('syncAll: bd dolt push loi -> khong bd github sync, exitCode 1, khong push de', async () => {
  const root = repo();
  const { runner, calls } = mk({ 'bd dolt push': bad('rejected non-fast-forward') });
  const r = await syncAll(root, deps(runner));
  assert.equal(r.exitCode, 1);
  assert.ok(!names(calls).some((x) => x.startsWith('bd github')));
  const b = r.steps.find((s) => s.name === 'beads');
  assert.equal(b.ok, false);
  assert.match(b.detail, /rejected non-fast-forward/);
  assert.match(b.detail, /không push đè/);
});

test('syncAll: file docs doi ma khong co description -> exitCode 2, khong goi mediaPush', async () => {
  const root = repo();
  let pushed = false;
  const { runner } = mk({ 'git diff --name-only': ok('docs/dich-vu.md\0') });
  const r = await syncAll(root, deps(runner, { mediaPush: async () => { pushed = true; } }));
  assert.equal(r.exitCode, 2);
  assert.equal(pushed, false);
  assert.match(r.steps[0].detail, /Cần --message/);
});

test('syncAll: khong co upstream -> dung git ls-files; tru phien-ban.md va media.md; them trao-doi chua day', async () => {
  const root = repo();
  const { runner, calls } = mk({
    'git diff --name-only': bad('no upstream'),
    'git ls-files': ok('docs/phien-ban.md\0docs/media.md\0docs/dich-vu.md\0'),
  });
  const r = await syncAll(root, deps(runner, {
    description: 'x', mediaStatus: async () => ({ pending: ['trao-doi/a.docx', 'media/b.mp4'] }),
  }));
  assert.equal(r.exitCode, 0);
  assert.ok(names(calls).some((x) => x.startsWith('git ls-files')));
  const text = fs.readFileSync(path.join(root, 'docs', 'phien-ban.md'), 'utf8');
  assert.match(text, /docs\/dich-vu\.md, trao-doi\/a\.docx \|/);
});

test('syncAll: bo qua file da nam trong commit phien ban moi nhat (khong len phien ban hai lan)', async () => {
  const root = repo();
  const { runner } = mk({
    'git diff --name-only': ok('docs/dich-vu.md\0'),
    'git rev-list -1 HEAD -- docs/phien-ban.md': ok('v1\n'),
    'git rev-list -1 HEAD -- docs/dich-vu.md': ok('f1\n'),
    'git merge-base --is-ancestor f1 v1': ok(''),
  });
  const r = await syncAll(root, deps(runner)); // khong description, van khong dung o buoc 1
  assert.equal(r.exitCode, 0);
  assert.equal(r.steps[0].detail, 'Không có tài liệu đổi');
});

test('syncAll: mediaPush loi -> buoc loi, van di tiep', async () => {
  const root = repo();
  const { runner, calls } = mk();
  const r = await syncAll(root, deps(runner, { mediaPush: async () => { throw new Error('Chạy lại: media-sync login'); } }));
  assert.equal(r.exitCode, 1);
  assert.equal(r.steps.find((s) => s.name === 'media-sync').ok, false);
  assert.ok(names(calls).some((x) => x.startsWith('bd dolt push')));
});

test('syncAll: chua dang nhap gh -> buoc github loi tieng Viet', async () => {
  const root = repo();
  const { runner } = mk({ 'gh auth token': bad('x') });
  const r = await syncAll(root, deps(runner));
  assert.equal(r.exitCode, 1);
  assert.match(r.steps.find((s) => s.name === 'github').detail, /gh auth login/);
});

test('sessionStart: bd dolt pull loi van tra output bd prime kem mot dong canh bao', () => {
  const root = repo();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const { runner } = mk({
    'git --version': ok('git version 2.39.2.windows.1\n'),
    'bd dolt pull': bad('network down'),
    'bd prime': ok('PRIME OUTPUT\n'),
  });
  const s = sessionStart(root, { runner, pluginRoot: '/p/innomation-dev', home });
  assert.ok(s.includes('PRIME OUTPUT'));
  assert.match(s, /quá cũ/);
  assert.match(s, /bd dolt pull/);
  assert.ok(fs.existsSync(path.join(home, '.innomation', 'bin', 'innomation')));
});

test('sessionStart: khong co .beads thi khong goi bd, khong throw', () => {
  const root = repo({ beads: false });
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const { runner, calls } = mk({ 'git --version': ok('git version 2.56.1.windows.2\n') });
  assert.equal(sessionStart(root, { runner, pluginRoot: '/p', home }), '');
  assert.ok(!calls.some((c) => c.cmd === 'bd'));
  const thrower = () => { throw new Error('boom'); };
  assert.doesNotThrow(() => sessionStart(root, { runner: thrower, pluginRoot: '/p', home }));
});

const ISSUES = [
  { number: 1, title: 'Loi dang nhap', body: 'mo ta', state: 'CLOSED', url: 'https://github.com/o/old/issues/1', labels: [{ name: 'bug' }, { name: 'p0' }] },
  { number: 2, title: 'Y tuong hay', body: '', state: 'OPEN', url: 'https://github.com/o/old/issues/2', labels: [{ name: 'y-tuong' }] },
];

test('importIssues: tao 2 viec dung loai, uu tien, trang thai; closed thi bd close', () => {
  const { runner, calls } = mk({ 'gh issue list': ok(JSON.stringify(ISSUES)), 'bd create': (a) => ok(a[2] === 'Loi dang nhap' ? 'x-aaa\n' : 'x-bbb\n') });
  const r = importIssues('o/old', '/root', { runner });
  assert.equal(r.created, 2);
  const creates = calls.filter((c) => c.args[0] === 'create');
  assert.deepEqual(creates[0].args.slice(0, 8), ['create', '--title', 'Loi dang nhap', '--body-file', '-', '-t', 'bug', '-p']);
  assert.ok(!creates[0].args.includes('-d'));
  assert.match(creates[0].opts.input, /Chuyển từ https:\/\/github\.com\/o\/old\/issues\/1/);
  assert.match(creates[0].opts.input, /^mo ta/);
  assert.ok(creates[1].args.includes('-s') && creates[1].args.includes('deferred'));
  assert.deepEqual(creates[1].args.slice(0, 10), ['create', '--title', 'Y tuong hay', '--body-file', '-', '-t', 'task', '-p', '2', '--silent']);
  assert.ok(creates[1].args.includes('y-tuong'));
  const closes = calls.filter((c) => c.args[0] === 'close');
  assert.equal(closes.length, 1);
  assert.equal(closes[0].args[1], 'x-aaa');
  assert.equal(r.pendingComments.length, 2);
});

test('importIssues --comment: sync roi comment link moi len issue cu khi da co external_ref', () => {
  const { runner, calls } = mk({
    'gh issue list': ok(JSON.stringify(ISSUES)),
    'bd create': (a) => ok(a[2] === 'Loi dang nhap' ? 'x-aaa\n' : 'x-bbb\n'),
    'bd show x-aaa': ok(JSON.stringify([{ external_ref: 'https://github.com/o/new/issues/9' }])),
    'bd show x-bbb': ok(JSON.stringify([{}])),
  });
  const r = importIssues('o/old', '/root', { runner, comment: true });
  assert.equal(r.commented, 1);
  assert.equal(r.pendingComments.length, 1);
  const cm = calls.find((c) => c.cmd === 'gh' && c.args[1] === 'comment');
  assert.deepEqual(cm.args.slice(0, 4), ['issue', 'comment', '1', '-R']);
  assert.match(cm.args.at(-1), /issues\/9/);
  const sync = calls.find((c) => c.args[0] === 'github');
  assert.ok(sync.args.includes('--push-only'));
});

test('importIssues: tieu de bat dau bang - va noi dung nhieu dong an toan (--title, stdin)', () => {
  const evil = [{ number: 3, title: '--rf "x" & calc', body: 'a\nb %PATH% ^', state: 'OPEN', url: 'https://github.com/o/old/issues/3', labels: [] }];
  const { runner, calls } = mk({ 'gh issue list': ok(JSON.stringify(evil)), 'bd create': ok('x-ccc\n') });
  importIssues('o/old', '/root', { runner });
  const c = calls.find((x) => x.args[0] === 'create');
  assert.equal(c.args[1], '--title');
  assert.equal(c.args[2], '--rf "x" & calc');
  assert.match(c.opts.input, /a\nb %PATH% \^/);
});

test('syncAll: file trao-doi vao bang phien ban nhung khong sua dong Phien ban va khong git add', async () => {
  const root = repo();
  fs.mkdirSync(path.join(root, 'trao-doi'));
  fs.writeFileSync(path.join(root, 'trao-doi', 'x.md'), '# X\n');
  const { runner, calls } = mk({ 'git diff --name-only': ok('docs/dich-vu.md\0') });
  const r = await syncAll(root, deps(runner, { description: 'd', mediaStatus: async () => ({ pending: ['trao-doi/x.md'] }) }));
  assert.equal(r.exitCode, 0, JSON.stringify(r.steps));
  assert.equal(fs.readFileSync(path.join(root, 'trao-doi', 'x.md'), 'utf8'), '# X\n');
  assert.match(fs.readFileSync(path.join(root, 'docs', 'phien-ban.md'), 'utf8'), /docs\/dich-vu\.md, trao-doi\/x\.md/);
  assert.match(fs.readFileSync(path.join(root, 'docs', 'dich-vu.md'), 'utf8'), /Phiên bản: 1/);
  const add = calls.find((c) => c.cmd === 'git' && c.args[0] === 'add');
  assert.ok(!add.args.some((a) => a.startsWith('trao-doi')));
});

test('syncAll: commit loi sau khi len phien ban -> goi y commit tay', async () => {
  const root = repo();
  const { runner } = mk({ 'git diff --name-only': ok('docs/dich-vu.md\0'), 'git commit': bad('hook fail') });
  const r = await syncAll(root, deps(runner, { description: 'd' }));
  const c = r.steps.find((s) => s.name === 'commit');
  assert.equal(c.ok, false);
  assert.match(c.detail, /commit tay các file đó; đừng chạy lại sync/);
});

test('importIssues --comment: dat github.repository tu .innomation.json truoc khi sync', () => {
  const root = repo();
  const { runner, calls } = mk({ 'gh issue list': ok('[]') });
  importIssues('o/old', root, { runner, comment: true });
  const n = names(calls);
  const set = n.findIndex((x) => x.startsWith('bd config set github.repository org/r'));
  assert.ok(set > -1 && set < n.findIndex((x) => x.startsWith('bd github sync')));
});

const ORIGIN = { 'git remote get-url': ok('https://github.com/o/r.git\n') };

test('syncAll: chua co Dolt remote -> bd dolt remote add origin git+... (--allow-git-origin) truoc bd dolt push', async () => {
  const root = repo();
  const { runner, calls } = mk({ ...ORIGIN, 'bd dolt remote list': ok('No remotes configured.\n') });
  const r = await syncAll(root, deps(runner));
  const n = names(calls);
  const add = n.findIndex((x) => x.startsWith('bd dolt remote add origin git+https://github.com/o/r.git'));
  assert.ok(add > -1, n.join('\n'));
  assert.ok(n[add].includes('--allow-git-origin'));
  assert.ok(add < n.findIndex((x) => x.startsWith('bd dolt push')));
  assert.equal(r.steps.find((s) => s.name === 'beads').ok, true);
});

test('syncAll: da co Dolt remote origin -> khong add lai', async () => {
  const root = repo();
  const { runner, calls } = mk({ ...ORIGIN, 'bd dolt remote list': ok('origin  git+https://github.com/o/r.git\n') });
  await syncAll(root, deps(runner));
  assert.ok(!names(calls).some((x) => x.startsWith('bd dolt remote add')));
});

test('syncAll: origin dang ssh scp -> git+ssh://', async () => {
  const root = repo();
  const { runner, calls } = mk({ 'git remote get-url': ok('git@github.com:o/r.git\n'), 'bd dolt remote list': ok('No remotes configured.\n') });
  await syncAll(root, deps(runner));
  assert.ok(names(calls).some((x) => x.startsWith('bd dolt remote add origin git+ssh://git@github.com/o/r.git')));
});

test('syncAll: loi push khong phai tu choi -> khong goi y bd dolt pull, hien loi cua bd (da che token)', async () => {
  const root = repo();
  const { runner } = mk({ ...ORIGIN, 'bd dolt remote list': ok('origin x\n'), 'bd dolt push': bad('Error: could not resolve host gho_ABCDEF123') });
  const r = await syncAll(root, deps(runner));
  const b = r.steps.find((s) => s.name === 'beads');
  assert.equal(b.ok, false);
  assert.doesNotMatch(b.detail, /người khác đã thay đổi|bd dolt pull/);
  assert.match(b.detail, /could not resolve host/);
  assert.doesNotMatch(b.detail, /gho_ABCDEF123/);
  assert.match(b.detail, /Không đẩy được dữ liệu beads/);
});

test('syncAll: chua co co so du lieu beads -> goi y bd bootstrap', async () => {
  const root = repo();
  const { runner } = mk({ ...ORIGIN, 'bd dolt remote list': bad('Error: no beads database found') });
  const r = await syncAll(root, deps(runner));
  assert.match(r.steps.find((s) => s.name === 'beads').detail, /bd bootstrap/);
});

test('sessionStart: chua co Dolt remote -> add truoc bd dolt pull', () => {
  const root = repo();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const { runner, calls } = mk({ ...ORIGIN, 'git --version': ok('git version 2.56.1.windows.2\n'), 'bd dolt remote list': ok('No remotes configured.\n') });
  sessionStart(root, { runner, pluginRoot: '/p', home });
  const n = names(calls);
  assert.ok(n.findIndex((x) => x.startsWith('bd dolt remote add')) < n.findIndex((x) => x.startsWith('bd dolt pull')));
});

test('sessionStart: clone moi chua co database -> nhac bd bootstrap, khong nhac bd dolt pull thu lai', () => {
  const root = repo();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const { runner, calls } = mk({ ...ORIGIN, 'git --version': ok('git version 2.56.1.windows.2\n'), 'bd dolt remote list': bad('Error: no beads database found'), 'bd prime': ok('P\n') });
  const s = sessionStart(root, { runner, pluginRoot: '/p', home });
  assert.match(s, /bd bootstrap/);
  assert.doesNotMatch(s, /bd dolt pull/);
  assert.ok(!names(calls).some((x) => x.startsWith('bd bootstrap') || x.startsWith('bd dolt pull')));
});

test('sessionStart: bd dolt pull bao no beads database found -> nhac bd bootstrap', () => {
  const root = repo();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const { runner } = mk({ 'git --version': ok('git version 2.56.1.windows.2\n'), 'bd dolt pull': bad('Error: no beads database found') });
  assert.match(sessionStart(root, { runner, pluginRoot: '/p', home }), /bd bootstrap/);
});

test('doltUrlFromOrigin: bo user:token trong URL https', async () => {
  const { doltUrlFromOrigin } = await import('../plugins/innomation-dev/lib/beads.mjs');
  assert.equal(doltUrlFromOrigin('https://user:ghp_abc@github.com/o/r.git'), 'git+https://github.com/o/r.git');
  assert.equal(doltUrlFromOrigin('https://github.com/o/r.git'), 'git+https://github.com/o/r.git');
  assert.equal(doltUrlFromOrigin('git@github.com:o/r.git'), 'git+ssh://git@github.com/o/r.git');
});

test('syncAll: mau/ nam trong pham vi git cua so phien ban; file mau chi tren SharePoint duoc ghi nhung khong stage', async () => {
  const root = repo();
  const { runner, calls } = mk({
    'git diff --name-only': bad('no upstream'),
    'git ls-files': ok('mau/cap-phep/dau-vao/ho-so.json\0'),
  });
  const r = await syncAll(root, deps(runner, {
    description: 'x', mediaStatus: async () => ({ pending: ['mau/cap-phep/dau-vao/to-khai.docx', 'mau/cap-phep/dau-vao/ho-so.json'] }),
  }));
  assert.equal(r.exitCode, 0);
  assert.ok(names(calls).some((x) => x.startsWith('git ls-files') && x.includes(' mau')));
  const text = fs.readFileSync(path.join(root, 'docs', 'phien-ban.md'), 'utf8');
  assert.match(text, /mau\/cap-phep\/dau-vao\/ho-so\.json, mau\/cap-phep\/dau-vao\/to-khai\.docx \|/);
  assert.ok(!names(calls).some((x) => x.startsWith('git add') && x.includes('to-khai.docx')));
});
