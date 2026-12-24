import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from './run.mjs';
import { loadStandard, saveProject } from './config.mjs';
import { upsertStandardBlock } from './claude-md.mjs';
import { mergeGitignore } from './gitignore.mjs';
import { installGitHooks } from './hooks.mjs';

const TEMPLATES = fileURLToPath(new URL('../templates/', import.meta.url));
export const README_MARKER = '<!-- innomation: chuan -->';
// Năm thư mục chuẩn, cũng là năm thư mục con tạo sẵn trên SharePoint (media-sync mkdir).
export const STANDARD_DIRS = ['docs', 'trao-doi', 'infra', 'media', 'mau'];

export function standardIgnoreLines(standard = loadStandard()) {
  return ['trao-doi/', 'media/', '.beads.gate.lock', ...standard.duoiFile.map((e) => `*.${e}`)];
}

function template(name) {
  return fs.readFileSync(path.join(TEMPLATES, name), 'utf8').replace(/\r\n/g, '\n');
}

function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fill(text, vars) {
  return text.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
}

export function scaffold(root, answers, { runner = run, onlyMissing = false } = {}) {
  const created = [];
  const skipped = [];
  const standard = loadStandard();
  const haTang = answers.haTang ?? [];
  const vars = {
    DU_AN: answers.duAn,
    KHACH_HANG: answers.khachHang,
    SHAREPOINT: answers.sharepoint,
    HA_TANG: haTang.map((l) => `@${l.replace(/^@/, '')}`).join(' '),
    NGAY: today(),
  };

  fs.mkdirSync(root, { recursive: true });
  if (!fs.existsSync(path.join(root, '.git'))) {
    const g = runner('git', ['init'], { cwd: root });
    if (g.code !== 0) throw new Error(`Không chạy được git init trong ${root}: ${(g.stderr || g.stdout || '').trim()}`);
  }

  for (const d of STANDARD_DIRS) fs.mkdirSync(path.join(root, d), { recursive: true });

  // Không bao giờ ghi đè file đã có (ví dụ README do agentflow-app init viết): bỏ qua và báo.
  const write = (rel, content) => {
    const file = path.join(root, rel);
    if (fs.existsSync(file)) { skipped.push(rel); return; }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    created.push(rel);
  };

  // README đã có: khi dựng dự án mới thì thêm phần chuẩn vào cuối (một lần), giữ nguyên nội dung cũ; --fill-missing thì không đụng.
  const readmeFile = path.join(root, 'README.md');
  if (fs.existsSync(readmeFile)) {
    const cur = fs.readFileSync(readmeFile, 'utf8');
    if (onlyMissing || cur.includes(README_MARKER)) skipped.push('README.md');
    else {
      const body = fill(template('README.md'), vars).replace(/^# .*\r?\n/, `## Theo chuẩn Innomation\n\n${README_MARKER}\n`);
      fs.writeFileSync(readmeFile, `${cur.replace(/\s*$/, '')}\n\n${body}`);
      created.push('README.md');
    }
  } else write('README.md', fill(template('README.md'), vars));
  write('infra/dich-vu.md', template('dich-vu.md'));
  write('docs/phien-ban.md', fill(template('phien-ban.md'), vars));
  write('docs/media.md', template('media.md'));
  if (haTang.length > 0) write('.github/CODEOWNERS', fill(template('CODEOWNERS'), vars));

  const projectFile = path.join(root, '.innomation.json');
  if (onlyMissing && fs.existsSync(projectFile)) skipped.push('.innomation.json');
  else {
    saveProject(root, {
      khachHang: answers.khachHang, duAn: answers.duAn, loai: answers.loai,
      sharepoint: answers.sharepoint, repo: null, haTang,
    });
    created.push('.innomation.json');
  }

  // Idempotent merges: always applied.
  const merge = (rel, fn) => {
    const file = path.join(root, rel);
    const before = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    const after = fn(before ?? '');
    if (before === after) { skipped.push(rel); return; }
    fs.writeFileSync(file, after);
    created.push(rel);
  };
  merge('CLAUDE.md', (t) => upsertStandardBlock(t, template('claude-chuan.md').trimEnd()));
  merge('.gitignore', (t) => mergeGitignore(t, standardIgnoreLines(standard), []));

  if (!fs.existsSync(path.join(root, '.beads'))) {
    // Lưu ý: bd init tự `git commit` các file beads (cả file đang staged); scaffold không git add gì nên không cuốn theo file nào của dev.
    const prefix = String(answers.duAn ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const args = ['init', '--non-interactive', '--skip-agents', '--skip-hooks', ...(prefix ? ['-p', prefix] : [])];
    const b = runner('bd', args, { cwd: root });
    if (b.code !== 0) throw new Error(`bd init lỗi, chưa tạo được sổ task beads: ${(b.stderr || b.stdout || '').trim()}\nKiểm tra đã cài beads (npm install -g @beads/bd@1.4.0) rồi chạy lại innomation init --fill-missing.`);
  }
  const hooks = installGitHooks(root, { runner });
  return { created, skipped, warnings: hooks.warnings };
}

export function trackedFiles(root, { runner = run } = {}) {
  const r = runner('git', ['ls-files', '-z'], { cwd: root });
  if (r.code !== 0) return [];
  const out = [];
  for (const p of (r.stdout || '').split('\0').filter(Boolean)) {
    try { out.push({ path: p.replace(/\\/g, '/'), size: fs.statSync(path.join(root, p)).size }); } catch { /* deleted but tracked */ }
  }
  return out;
}

export function trackedBinaries(root, { runner = run, standard = loadStandard() } = {}) {
  const exts = new Set(standard.duoiFile.map((e) => e.toLowerCase()));
  return trackedFiles(root, { runner }).filter((f) => {
    const ext = path.posix.extname(f.path).slice(1).toLowerCase();
    return exts.has(ext);
  });
}
