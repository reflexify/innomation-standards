import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../plugins/innomation-dev/lib/run.mjs';
import { loadStandard } from '../plugins/innomation-dev/lib/config.mjs';
import { status, push } from '../plugins/innomation-dev/lib/ms/sync.mjs';
import { statePath, loadState } from '../plugins/innomation-dev/lib/ms/state.mjs';
import { ForbiddenError } from '../plugins/innomation-dev/lib/ms/graph.mjs';
import { NotLoggedInError } from '../plugins/innomation-dev/lib/ms/auth.mjs';
import { COMMANDS, USAGE, main } from '../plugins/innomation-dev/bin/media-sync.mjs';

const standard = loadStandard();
const PROJECT = { khachHang: 'tatc', duAn: 'xga', loai: 'khac', sharepoint: 'Customer/TATC/XGA', repo: null, haTang: [] };

function repo({ project = PROJECT, files = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mssync-'));
  run('git', ['init', '-q'], { cwd: root });
  if (project) fs.writeFileSync(path.join(root, '.innomation.json'), JSON.stringify(project));
  for (const [p, c] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
    fs.writeFileSync(path.join(root, p), c);
  }
  return root;
}

function fakeGraph(opts = {}) {
  const g = { folders: [], uploads: [], resumes: [], copies: [], failAt: opts.failAt };
  g.ensureFolder = async (p) => { g.folders.push(p); return { id: 'i', webUrl: `https://sp/${p}` }; };
  g.upload = async (local, remote, { size, resume, onSession }) => {
    g.uploads.push(remote);
    g.resumes.push(resume);
    if (opts.forbidden) throw new ForbiddenError('Du-an');
    if (opts.notLoggedIn) throw new NotLoggedInError();
    if (!resume && onSession) await onSession({ uploadUrl: `https://up/${remote}`, expirationDateTime: 'E' });
    if (g.failAt && remote.endsWith(g.failAt)) { g.failAt = null; throw new Error('mang rot'); }
    return { webUrl: `https://sp/${remote}`, id: 'x' };
  };
  g.listChildren = async () => opts.children || [];
  g.copyFolder = async (...a) => { g.copies.push(a); };
  return g;
}
const deps = (root, graph, extra = {}) => ({ root, graph, standard, now: () => Date.parse('2026-12-20T08:00:00Z'), uploadedBy: 'An', ...extra });

test('status: file moi la pending, docs/media.md va file tam khong tinh', async () => {
  const root = repo({ files: { 'media/a.txt': 'a', 'docs/media.md': '# x', 'docs/b.md': 'b', 'media/~$t.docx': 'q', 'src/code.js': 'c' } });
  const r = await status(root, deps(root));
  assert.deepEqual(r.pending, ['docs/b.md', 'media/a.txt']);
});

test('push: hai file moi duoc tai, media.md co hai dong, state ghi sha1, session xoa', async () => {
  const root = repo({ files: { 'media/a.txt': 'aaa', 'trao-doi/b.txt': 'bbb' } });
  const g = fakeGraph();
  const r = await push(root, deps(root, g));
  assert.deepEqual(r.uploaded, ['media/a.txt', 'trao-doi/b.txt']);
  assert.deepEqual(r.failed, []);
  assert.deepEqual(g.uploads, ['Customer/TATC/XGA/media/a.txt', 'Customer/TATC/XGA/trao-doi/b.txt']);
  assert.deepEqual([...new Set(g.folders)].sort(), ['Customer/TATC/XGA', 'Customer/TATC/XGA/media', 'Customer/TATC/XGA/trao-doi']);
  const st = loadState(statePath(root));
  assert.match(st['media/a.txt'].sha1, /^[0-9a-f]{40}$/);
  assert.equal(st['media/a.txt'].uploadedBy, 'An');
  assert.equal(st['media/a.txt'].uploadedAt, '2026-12-20T08:00:00.000Z');
  assert.equal(st['media/a.txt'].webUrl, 'https://sp/Customer/TATC/XGA/media/a.txt');
  assert.equal('session' in st['media/a.txt'], false);
  const md = fs.readFileSync(path.join(root, 'docs', 'media.md'), 'utf8');
  assert.equal(md.split('\n').filter((l) => /^\| (media|trao-doi)\//.test(l)).length, 2);
  assert.match(md, /\]\(https:\/\/sp\/Customer\/TATC\/XGA\)/);
  assert.deepEqual((await status(root, deps(root))).pending, []);
});

test('push: mang rot giua chung thi con session, lan sau truyen resume va xong; mot file loi khong dung file khac', async () => {
  const root = repo({ files: { 'media/a.txt': 'aaa', 'media/b.txt': 'bbb' } });
  const g = fakeGraph({ failAt: 'a.txt' });
  const r1 = await push(root, deps(root, g));
  assert.deepEqual(r1.uploaded, ['media/b.txt']);
  assert.equal(r1.failed.length, 1);
  assert.equal(r1.failed[0].path, 'media/a.txt');
  assert.match(r1.failed[0].error, /mang rot/);
  const st = loadState(statePath(root));
  assert.equal(st['media/a.txt'].session.uploadUrl, 'https://up/Customer/TATC/XGA/media/a.txt');
  const g2 = fakeGraph();
  const r2 = await push(root, deps(root, g2));
  assert.deepEqual(r2.uploaded, ['media/a.txt']);
  assert.equal(g2.resumes[0].uploadUrl, 'https://up/Customer/TATC/XGA/media/a.txt');
  assert.equal('session' in loadState(statePath(root))['media/a.txt'], false);
  const md = fs.readFileSync(path.join(root, 'docs', 'media.md'), 'utf8');
  assert.equal(md.split('\n').filter((l) => /^\| media\//.test(l)).length, 2);
});

test('push: Forbidden thanh failed voi loi nho PM; media.md khong bi tao khi khong co file nao len', async () => {
  const root = repo({ files: { 'media/a.txt': 'aaa' } });
  const r = await push(root, deps(root, fakeGraph({ forbidden: true })));
  assert.equal(r.uploaded.length, 0);
  assert.match(r.failed[0].error, /chưa có quyền.*PM/);
  assert.equal(fs.existsSync(path.join(root, 'docs', 'media.md')), false);
});

test('push: NotLoggedInError dung han va nem ra', async () => {
  const root = repo({ files: { 'media/a.txt': 'aaa', 'media/b.txt': 'b' } });
  const g = fakeGraph({ notLoggedIn: true });
  await assert.rejects(push(root, deps(root, g)), NotLoggedInError);
  assert.equal(g.uploads.length, 1);
});

test('status: cung size khac mtime cung noi dung thi khong pending, khac noi dung thi pending', async () => {
  const root = repo({ files: { 'media/a.txt': 'aaa' } });
  await push(root, deps(root, fakeGraph()));
  const f = path.join(root, 'media', 'a.txt');
  const t = new Date(Date.now() + 60000);
  fs.utimesSync(f, t, t);
  assert.deepEqual((await status(root, deps(root))).pending, []);
  fs.writeFileSync(f, 'bbb');
  fs.utimesSync(f, new Date(Date.now() + 120000), new Date(Date.now() + 120000));
  assert.deepEqual((await status(root, deps(root))).pending, ['media/a.txt']);
});

test('push: ghi docs/ neu chua co; state hong thi canh bao va coi la rong', async () => {
  const root = repo({ files: { 'media/a.txt': 'aaa' } });
  const sp = statePath(root);
  fs.mkdirSync(path.dirname(sp), { recursive: true });
  fs.writeFileSync(sp, 'hong{');
  const warns = [];
  const r = await push(root, deps(root, fakeGraph(), { warn: (m) => warns.push(m) }));
  assert.deepEqual(r.uploaded, ['media/a.txt']);
  assert.equal(warns.length, 1);
  assert.ok(fs.existsSync(path.join(root, 'docs', 'media.md')));
});

// ---- CLI ----
function io() {
  const o = { out: [], err: [] };
  o.print = (m) => o.out.push(m);
  o.eprint = (m) => o.err.push(m);
  return o;
}

test('USAGE va COMMANDS day du; lenh la khong biet tra 2', async () => {
  assert.deepEqual(Object.keys(COMMANDS).sort(), ['login', 'ls', 'mkdir', 'push', 'snapshot', 'status']);
  assert.match(USAGE, /media-sync/);
  const orig = process.stderr.write;
  process.stderr.write = () => true;
  try { assert.equal(await main(['linh-tinh']), 2); } finally { process.stderr.write = orig; }
});

test('status --short: thieu .innomation.json in loi nhac va tra 2', async () => {
  const root = repo({ project: null });
  const o = io();
  assert.equal(await COMMANDS.status(['--short'], { root, standard, ...o }), 2);
  assert.match(o.err.join('\n'), /Repo chưa có \.innomation\.json\. Chạy \/new-project hoặc \/adopt-standard\./);
});

test('status --short: pending in dung mot dong, khong pending thi im lang, ca hai ma 0', async () => {
  const root = repo({ files: { 'media/a.txt': 'a', 'media/b.txt': 'b' } });
  const o = io();
  assert.equal(await COMMANDS.status(['--short'], { root, standard, ...o }), 0);
  assert.deepEqual(o.out, ['Có 2 file chưa đẩy lên SharePoint. Chạy: media-sync push']);
  await push(root, deps(root, fakeGraph()));
  const o2 = io();
  assert.equal(await COMMANDS.status(['--short'], { root, standard, ...o2 }), 0);
  assert.deepEqual(o2.out, []);
});

test('status (khong --short) liet ke tung duong dan', async () => {
  const root = repo({ files: { 'media/a.txt': 'a' } });
  const o = io();
  assert.equal(await COMMANDS.status([], { root, standard, ...o }), 0);
  assert.ok(o.out.join('\n').includes('media/a.txt'));
});

test('status: loi bat ngo duoc bat, in stderr, ma 1, khong nem', async () => {
  const root = repo({ files: { 'media/a.txt': 'a' } });
  const o = io();
  assert.equal(await COMMANDS.status(['--short'], { root, standard: {}, ...o }), 1);
  assert.equal(o.err.length, 1);
});

test('push CLI: Forbidden tra 1 va in loi nho PM; thanh cong tra 0', async () => {
  const root = repo({ files: { 'media/a.txt': 'a' } });
  const o = io();
  assert.equal(await COMMANDS.push([], { root, standard, graph: fakeGraph({ forbidden: true }), uploadedBy: 'An', ...o }), 1);
  assert.match(o.err.join('\n') + o.out.join('\n'), /chưa có quyền/);
  const o2 = io();
  assert.equal(await COMMANDS.push([], { root, standard, graph: fakeGraph(), uploadedBy: 'An', ...o2 }), 0);
});

test('push CLI: chua dang nhap tra 1 voi loi nhac login', async () => {
  const root = repo({ files: { 'media/a.txt': 'a' } });
  const o = io();
  assert.equal(await COMMANDS.push([], { root, standard, graph: fakeGraph({ notLoggedIn: true }), uploadedBy: '', ...o }), 1);
  assert.match(o.err.join('\n'), /Chạy lại: media-sync login/);
});

test('push CLI: thieu .innomation.json tra 2', async () => {
  const root = repo({ project: null });
  const o = io();
  assert.equal(await COMMANDS.push([], { root, standard, graph: fakeGraph(), ...o }), 2);
});

test('snapshot: sharepoint khong bat dau Product/ tra 2; thieu version tra 2', async () => {
  const root = repo();
  const g = fakeGraph();
  const o = io();
  assert.equal(await COMMANDS.snapshot(['v1.0'], { root, graph: g, ...o }), 2);
  assert.match(o.err.join('\n'), /Product\//);
  assert.equal(g.copies.length, 0);
  const root2 = repo({ project: { ...PROJECT, sharepoint: 'Product/AgentFlow/dev' } });
  assert.equal(await COMMANDS.snapshot([], { root: root2, graph: g, ...io() }), 2);
  assert.equal(await COMMANDS.snapshot(['../x'], { root: root2, graph: g, ...io() }), 2);
});

test('snapshot: Product/<sp>/<thu muc> sao chep sang Product/<sp>/<version>', async () => {
  const root = repo({ project: { ...PROJECT, sharepoint: 'Product/AgentFlow/dev' } });
  const g = fakeGraph();
  assert.equal(await COMMANDS.snapshot(['v1.2.0'], { root, graph: g, ...io() }), 0);
  assert.deepEqual(g.folders, ['Product/AgentFlow']);
  assert.deepEqual(g.copies, [['Product/AgentFlow/dev', 'Product/AgentFlow', 'v1.2.0']]);
});

test('ls: in thu muc con sap xep, bo qua file', async () => {
  const g = fakeGraph({ children: [{ name: 'TATC', folder: true }, { name: 'ABC', folder: true }, { name: 'a.txt', folder: false }] });
  const o = io();
  assert.equal(await COMMANDS.ls(['Customer'], { graph: g, ...o }), 0);
  assert.deepEqual(o.out, ['ABC', 'TATC']);
  assert.equal(await COMMANDS.ls([], { graph: g, ...io() }), 2);
});

test('mkdir: tao thu muc du an va nam thu muc con, in webUrl', async () => {
  const g = fakeGraph();
  const o = io();
  assert.equal(await COMMANDS.mkdir(['Customer/TATC/XGA'], { graph: g, ...o }), 0);
  assert.deepEqual(g.folders, ['Customer/TATC/XGA', 'Customer/TATC/XGA/docs', 'Customer/TATC/XGA/trao-doi', 'Customer/TATC/XGA/infra', 'Customer/TATC/XGA/media', 'Customer/TATC/XGA/mau']);
  assert.ok(o.out.join('\n').includes('https://sp/Customer/TATC/XGA'));
});

test('login: mac dinh theo cau hinh, --browser ep trinh duyet', async () => {
  const calls = [];
  const d = (dang) => ({
    standard: { sharepoint: { tenantId: 'T', clientId: 'C', dangNhapMacDinh: dang } },
    deviceCodeLogin: async () => { calls.push('device'); return { displayName: 'An' }; },
    browserLogin: async () => { calls.push('browser'); return { displayName: 'An' }; },
    ...io(),
  });
  const a = d('device-code');
  assert.equal(await COMMANDS.login([], a), 0);
  assert.deepEqual(a.out.at(-1), 'Đã đăng nhập: An');
  assert.equal(await COMMANDS.login(['--browser'], d('device-code')), 0);
  assert.equal(await COMMANDS.login([], d('browser')), 0);
  assert.deepEqual(calls, ['device', 'browser', 'browser']);
});

async function interrupted(files) {
  const root = repo({ files });
  await push(root, deps(root, fakeGraph({ failAt: 'a.txt' })));
  const st = loadState(statePath(root));
  assert.equal(st['media/a.txt'].session.size, 3);
  assert.equal(typeof st['media/a.txt'].session.mtimeMs, 'number');
  return root;
}

test('push: file doi noi dung cung size thi khong resume, session cu bi xoa', async () => {
  const root = await interrupted({ 'media/a.txt': 'aaa' });
  const f = path.join(root, 'media', 'a.txt');
  fs.writeFileSync(f, 'bbb');
  const t = new Date(Date.now() + 60000);
  fs.utimesSync(f, t, t);
  const g = fakeGraph();
  const r = await push(root, deps(root, g));
  assert.deepEqual(r.uploaded, ['media/a.txt']);
  assert.equal(g.resumes[0], undefined);
  const e = loadState(statePath(root))['media/a.txt'];
  assert.equal('session' in e, false);
});

test('push: file doi size thi khong resume, session cu bi xoa', async () => {
  const root = await interrupted({ 'media/a.txt': 'aaa' });
  fs.writeFileSync(path.join(root, 'media', 'a.txt'), 'bbbbbb');
  const g = fakeGraph();
  const r = await push(root, deps(root, g));
  assert.deepEqual(r.uploaded, ['media/a.txt']);
  assert.equal(g.resumes[0], undefined);
  assert.equal('session' in loadState(statePath(root))['media/a.txt'], false);
});

test('push: session het han thi khong resume', async () => {
  const root = await interrupted({ 'media/a.txt': 'aaa' });
  const sp = statePath(root);
  const st = loadState(sp);
  st['media/a.txt'].session.expirationDateTime = '2026-01-01T00:00:00Z';
  fs.writeFileSync(sp, JSON.stringify(st));
  const g = fakeGraph();
  await push(root, deps(root, g));
  assert.equal(g.resumes[0], undefined);
});
