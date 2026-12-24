import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { run } from './run.mjs';
import { loadProject } from './config.mjs';
import { writeShims } from './shims.mjs';
import { bumpVersion } from './versions.mjs';
import { gitVersionOk, MIN_GIT, MAX_PATH_OK, pathWarning } from './check.mjs';
import { fixupGithub, resolveRepo, ensureGithubRepo } from './github-fixup.mjs';

const MEDIA_INDEX = 'docs/media.md';
const VERSION_LOG = 'docs/phien-ban.md';
const PUSH_HINT = 'Dữ liệu beads trên GitHub đã có thay đổi của người khác. Chạy bd dolt pull rồi thử lại; không push đè.';
const PUSH_GENERIC = 'Không đẩy được dữ liệu beads. Kiểm tra mạng, quyền ghi repo GitHub và đường dẫn dự án (nên ngắn), rồi chạy lại; không dùng --force.';
const BOOTSTRAP_HINT = 'Máy này chưa có cơ sở dữ liệu beads của dự án. Chạy bd bootstrap (nếu mới clone repo) rồi thử lại.';
const NO_DB = /no beads database found/i;
const REJECTED = /rejected|non-fast-forward|fetch first|Updates were rejected/i;

// Che token/mật khẩu có thể lọt vào thông báo lỗi của bd, git.
export function maskSecrets(s) {
  return String(s ?? '')
    .replace(/\b(?:gh[pousr]|github_pat)_[A-Za-z0-9_]+/g, '***')
    .replace(/(https?:\/\/)[^\s/@]+@/g, '$1***@');
}

// URL Dolt remote (dạng git+...) suy ra từ remote origin của git.
export function doltUrlFromOrigin(url) {
  const u = String(url || '').trim();
  if (!u) return '';
  if (u.startsWith('git+')) return u;
  const scp = /^([\w.-]+@)([\w.-]+):(?!\/\/)(.+)$/.exec(u);
  if (scp) return `git+ssh://${scp[1]}${scp[2]}/${scp[3]}`;
  // Không chép user:token trong URL https của origin sang cấu hình beads; git tự lấy quyền qua credential helper.
  return `git+${u.replace(/^(https?:\/\/)[^/@]+@/i, '$1')}`;
}

export function githubEnv({ runner = run } = {}) {
  const r = runner('gh', ['auth', 'token']);
  const token = (r.stdout || '').trim();
  if (r.code !== 0 || !token) throw new Error('Chưa đăng nhập GitHub. Chạy: gh auth login');
  return { ...process.env, GITHUB_TOKEN: token };
}

const out = (r) => `${(r.stderr || '').trim()}${r.stderr && r.stdout ? '\n' : ''}${(r.stdout || '').trim()}`;
const hasOrigin = (root, runner) => runner('git', ['remote', 'get-url', 'origin'], { cwd: root }).code === 0;
const hasBeads = (root) => fs.existsSync(path.join(root, '.beads'));

// Bảo đảm Dolt remote `origin` của beads có mặt khi git đã có origin (bd init chạy trước khi nối repo nên chưa có).
// Trả về { status: 'skip'|'ok'|'added'|'error', noDatabase?, message? }.
export function ensureDoltRemote(root, { runner = run } = {}) {
  if (!hasBeads(root)) return { status: 'skip' };
  const o = runner('git', ['remote', 'get-url', 'origin'], { cwd: root });
  if (o.code !== 0) return { status: 'skip' };
  const url = doltUrlFromOrigin(o.stdout);
  if (!url) return { status: 'skip' };
  const l = runner('bd', ['dolt', 'remote', 'list'], { cwd: root });
  if (l.code !== 0) return { status: 'error', noDatabase: NO_DB.test(out(l)), message: maskSecrets(out(l)) };
  if (/^origin\s/m.test(l.stdout || '')) return { status: 'ok' };
  // bd 1.4.0 từ chối URL trùng origin của git nếu thiếu --allow-git-origin; ở đây đúng chủ ý: dữ liệu beads nằm ở refs/dolt/data của chính repo.
  const a = runner('bd', ['dolt', 'remote', 'add', 'origin', url, '--allow-git-origin'], { cwd: root });
  if (a.code !== 0) return { status: 'error', message: maskSecrets(out(a)) };
  return { status: 'added', url };
}
const splitZ = (s) => (s || '').split('\0').filter(Boolean);

async function changedDocs(root, { runner, mediaStatus }) {
  const scope = ['docs', 'infra', 'mau', 'README.md'];
  let r = runner('git', ['diff', '--name-only', '-z', '@{upstream}..HEAD', '--', ...scope], { cwd: root });
  if (r.code !== 0) r = runner('git', ['ls-files', '-z', '--', ...scope], { cwd: root });
  let files = r.code === 0 ? splitZ(r.stdout) : [];

  // Bỏ file đã nằm trong (hoặc trước) commit phiên bản mới nhất: tránh lên phiên bản hai lần cho cùng commit chưa push.
  const ver = runner('git', ['rev-list', '-1', 'HEAD', '--', VERSION_LOG], { cwd: root });
  const verCommit = ver.code === 0 ? (ver.stdout || '').trim() : '';
  if (verCommit) {
    files = files.filter((f) => {
      const c = runner('git', ['rev-list', '-1', 'HEAD', '--', f], { cwd: root });
      const fc = (c.stdout || '').trim();
      if (c.code !== 0 || !fc) return true;
      return runner('git', ['merge-base', '--is-ancestor', fc, verCommit], { cwd: root }).code !== 0;
    });
  }
  const { pending = [] } = await mediaStatus(root, { runner });
  // File chỉ nằm trên SharePoint: trao-doi/, và file mẫu trong mau/ bị .gitignore chặn theo đuôi (Word, PDF, Excel, ảnh).
  const inGit = new Set(files);
  const localOnly = new Set();
  for (const p of pending) {
    if (p.startsWith('trao-doi/') || (p.startsWith('mau/') && !inGit.has(p))) { files.push(p); localOnly.add(p); }
  }
  const keep = (f) => f !== VERSION_LOG && f !== MEDIA_INDEX;
  return { files: [...new Set(files)].filter(keep), localOnly };
}

export async function syncAll(root, { runner = run, mediaPush, mediaStatus, description, today } = {}) {
  const steps = [];
  const add = (name, ok, detail) => steps.push({ name, ok, detail });
  const result = (exitCode) => ({ steps, exitCode });
  let version = null;
  let bumped = [];

  // 1. phien-ban
  try {
    const { files, localOnly } = await changedDocs(root, { runner, mediaStatus: mediaStatus ?? (async (r, d) => (await import('./ms/sync.mjs')).status(r, d)) });
    if (!files.length) add('phien-ban', true, 'Không có tài liệu đổi');
    else if (!description) {
      add('phien-ban', false, 'Cần --message để ghi phiên bản tài liệu');
      return result(2);
    } else {
      // trao-doi/ và media/ không lên git: vẫn ghi vào dòng bảng phiên bản nhưng không sửa dòng "Phiên bản:" và không stage.
      const local = (f) => localOnly.has(f) || /^(trao-doi|media)\//.test(f);
      version = bumpVersion(root, { files: files.filter((f) => !local(f)), listOnly: files.filter(local), description, date: today });
      bumped = files.filter((f) => !local(f) && /\.md$/i.test(f));
      add('phien-ban', true, `Phiên bản ${version}: ${files.join(', ')}`);
    }
  } catch (e) {
    add('phien-ban', false, e.message);
    return result(1);
  }

  // 2. media-sync
  try {
    const d = mediaPush ? await mediaPush() : '';
    add('media-sync', true, typeof d === 'string' && d ? d : 'Đã đẩy lên SharePoint');
  } catch (e) {
    add('media-sync', false, e.message);
  }

  // 3. commit
  try {
    const paths = [VERSION_LOG, MEDIA_INDEX, ...bumped].filter((p) => fs.existsSync(path.join(root, p)));
    if (!paths.length) add('commit', true, 'Không có gì để commit');
    else {
      const a = runner('git', ['add', '--', ...paths], { cwd: root });
      if (a.code !== 0) throw new Error(out(a));
      const staged = splitZ(runner('git', ['diff', '--cached', '--name-only', '-z', '--', ...paths], { cwd: root }).stdout);
      if (!staged.length) add('commit', true, 'Không có gì để commit');
      else {
        const msg = version ? `docs: phien ban tai lieu ${version} va danh muc media` : 'docs: cap nhat danh muc media';
        const c = runner('git', ['commit', '-m', msg, '--', ...paths], { cwd: root });
        if (c.code !== 0) throw new Error(out(c));
        add('commit', true, msg);
      }
    }
  } catch (e) {
    add('commit', false, version ? `${e.message}\nĐã ghi phiên bản ${version} vào docs/phien-ban.md nhưng chưa commit. Hãy commit tay các file đó; đừng chạy lại sync kẻo phiên bản tăng hai lần.` : e.message);
  }

  // 4. beads
  let beadsOk = false;
  if (!hasOrigin(root, runner)) add('beads', true, 'Chưa có repo chính thức, bỏ qua đồng bộ beads');
  else if (!hasBeads(root)) add('beads', true, 'Repo chưa dùng beads (không có .beads/), bỏ qua');
  else {
    const e = ensureDoltRemote(root, { runner });
    if (e.status === 'error') add('beads', false, e.noDatabase ? BOOTSTRAP_HINT : `Không đặt được Dolt remote cho beads: ${e.message}\n${PUSH_GENERIC}`);
    else {
      const r = runner('bd', ['dolt', 'push'], { cwd: root });
      if (r.code !== 0) {
        const msg = maskSecrets(out(r));
        add('beads', false, `${msg}\n${REJECTED.test(msg) ? PUSH_HINT : PUSH_GENERIC}`);
      } else { add('beads', true, e.status === 'added' ? 'Đã đặt Dolt remote origin và đẩy dữ liệu beads' : 'Đã đẩy dữ liệu beads'); beadsOk = true; }
    }
  }

  // 5. github
  if (!beadsOk) {
    add('github', true, 'Bỏ qua vì chưa đồng bộ beads');
    return result(steps.some((s) => !s.ok) ? 1 : 0);
  }
  let env;
  try {
    env = githubEnv({ runner });
    const token = env.GITHUB_TOKEN;
    const clean = (s) => String(s).split(token).join('***');
    try {
      const repo = resolveRepo(root, { runner });
      if (!repo) add('github', true, 'Chưa biết repo GitHub (thiếu repo trong .innomation.json), bỏ qua');
      else {
        ensureGithubRepo(root, { runner });
        const s = runner('bd', ['github', 'sync', '--push-only'], { cwd: root, env });
        if (s.code !== 0) throw new Error(clean(out(s)));
        const f = fixupGithub(root, { runner, env });
        const warn = f.warnings.length ? `; cảnh báo: ${f.warnings.join(' | ')}` : '';
        add('github', true, clean(`Đã đẩy lên ${repo}; ${f.changed} issue được chỉnh nhãn/người làm${warn}`));
      }
    } catch (e) {
      add('github', false, clean(e.message));
    }
  } catch (e) {
    add('github', false, e.message);
  }
  return result(steps.some((s) => !s.ok) ? 1 : 0);
}

export function sessionStart(root, { runner = run, pluginRoot, home = os.homedir() } = {}) {
  const lines = [];
  try {
    if (pluginRoot) writeShims(pluginRoot, home);
  } catch (e) { lines.push(`innomation: không ghi được shim: ${e.message}`); }
  try {
    const g = runner('git', ['--version']);
    if (g.code === 0 && !gitVersionOk(g.stdout)) {
      lines.push(`Cảnh báo: Git ${(g.stdout || '').trim().replace('git version ', '')} quá cũ, cần từ ${MIN_GIT.join('.')} để beads đồng bộ qua GitHub. Hãy cập nhật Git for Windows.`);
    }
  } catch { /* bỏ qua */ }
  let prime = '';
  try {
    if (root.length > MAX_PATH_OK) lines.push(`Cảnh báo: ${pathWarning(root)}`);
  } catch { /* bỏ qua */ }
  try {
    if (hasBeads(root)) {
      if (hasOrigin(root, runner)) {
        const e = ensureDoltRemote(root, { runner });
        if (e.status === 'error' && e.noDatabase) lines.push(`Cảnh báo: ${BOOTSTRAP_HINT}`);
        else if (e.status === 'error') lines.push(`Cảnh báo: không đặt được Dolt remote cho beads (${e.message.split('\n')[0]}).`);
        else {
          const p = runner('bd', ['dolt', 'pull'], { cwd: root });
          if (p.code !== 0) {
            const first = maskSecrets(out(p)).split('\n')[0];
            lines.push(NO_DB.test(out(p)) ? `Cảnh báo: ${BOOTSTRAP_HINT}` : `Cảnh báo: không lấy được dữ liệu beads mới (${first}). Chạy bd dolt pull thử lại.`);
          }
        }
      }
      const r = runner('bd', ['prime'], { cwd: root });
      if (r.code === 0) prime = r.stdout || '';
    }
  } catch { /* hook đầu phiên không được lỗi */ }
  return [...lines, prime].filter(Boolean).join('\n');
}

function mapIssue(issue) {
  const names = (issue.labels ?? []).map((l) => (typeof l === 'string' ? l : l.name));
  const type = names.includes('epic') ? 'epic' : names.includes('bug') ? 'bug' : 'task';
  const p = names.map((n) => /^p([0-3])$/.exec(n)).find(Boolean);
  return {
    type,
    priority: p ? Number(p[1]) : 2,
    ideas: names.includes('y-tuong'),
    haTang: names.includes('ha-tang'),
    closed: String(issue.state).toUpperCase() === 'CLOSED',
  };
}

export function importIssues(sourceRepo, root, { runner = run, comment = false } = {}) {
  const l = runner('gh', ['issue', 'list', '-R', sourceRepo, '--state', 'all', '--limit', '1000', '--json', 'number,title,body,labels,state,url'], { cwd: root });
  if (l.code !== 0) throw new Error(`Không đọc được issue của ${sourceRepo}: ${(l.stderr || '').trim()}`);
  let list;
  try { list = JSON.parse(l.stdout || '[]'); } catch { throw new Error(`Kết quả gh issue list của ${sourceRepo} không đọc được.`); }
  let created = 0;
  const pendingComments = [];
  for (const issue of list) {
    const m = mapIssue(issue);
    const desc = `${(issue.body || '').trim()}\n\nChuyển từ ${issue.url}`.trim();
    const args = ['create', '--title', issue.title, '--body-file', '-', '-t', m.type, '-p', String(m.priority), '--silent'];
    const labels = [m.ideas && 'y-tuong', m.haTang && 'ha-tang'].filter(Boolean);
    if (labels.length) args.push('-l', labels.join(','));
    if (m.ideas && !m.closed) args.push('-s', 'deferred');
    const r = runner('bd', args, { cwd: root, input: desc });
    const id = (r.stdout || '').trim().split(/\r?\n/).pop();
    if (r.code !== 0 || !id) throw new Error(`Không tạo được việc "${issue.title}" trong beads: ${out(r)}`);
    if (m.closed) {
      const c = runner('bd', ['close', id, '-r', `Đã đóng trên ${issue.url}`], { cwd: root });
      if (c.code !== 0) throw new Error(`Không đóng được việc ${id}: ${out(c)}`);
    }
    created++;
    pendingComments.push({ id, number: issue.number, url: issue.url });
  }
  if (!comment) return { created, pendingComments, commented: 0 };

  // Số issue mới chỉ có sau `bd github sync`: đẩy trước, rồi việc nào chưa có external_ref thì để lại trong pendingComments.
  let note = '';
  try {
    ensureGithubRepo(root, { runner });
    const env = githubEnv({ runner });
    const s = runner('bd', ['github', 'sync', '--push-only'], { cwd: root, env });
    if (s.code !== 0) note = `bd github sync lỗi: ${out(s).split(env.GITHUB_TOKEN).join('***')}`;
  } catch (e) { note = e.message; }
  const remaining = [];
  let commented = 0;
  for (const p of pendingComments) {
    const s = runner('bd', ['show', p.id, '--json'], { cwd: root });
    const ref = (() => { try { const j = JSON.parse(s.stdout || '[]'); return (Array.isArray(j) ? j[0] : j)?.external_ref; } catch { return null; } })();
    if (!ref || !/\/issues\/\d+/.test(ref)) { remaining.push(p); continue; }
    const c = runner('gh', ['issue', 'comment', String(p.number), '-R', sourceRepo, '--body', `Đã chuyển sang ${ref}`], { cwd: root });
    if (c.code === 0) commented++; else remaining.push(p);
  }
  return { created, pendingComments: remaining, commented, note };
}
