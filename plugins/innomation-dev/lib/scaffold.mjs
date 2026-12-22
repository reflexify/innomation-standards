import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from './run.mjs';
import { loadStandard, saveProject } from './config.mjs';
import { upsertStandardBlock } from './claude-md.mjs';
import { mergeGitignore } from './gitignore.mjs';
import { installGitHooks } from './hooks.mjs';

const TEMPLATES = fileURLToPath(new URL('../templates/', import.meta.url));
export const STANDARD_DIRS = ['docs', 'trao-doi', 'infra', 'media'];

export function standardIgnoreLines(standard = loadStandard()) {
  return ['trao-doi/', 'media/', ...standard.duoiFile.map((e) => `*.${e}`)];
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
  if (!fs.existsSync(path.join(root, '.git'))) runner('git', ['init'], { cwd: root });

  for (const d of STANDARD_DIRS) fs.mkdirSync(path.join(root, d), { recursive: true });

  const write = (rel, content) => {
    const file = path.join(root, rel);
    if (onlyMissing && fs.existsSync(file)) { skipped.push(rel); return; }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    created.push(rel);
  };

  write('README.md', fill(template('README.md'), vars));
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
    runner('bd', ['init', '--skip-agents', '--skip-hooks'], { cwd: root });
  }
  installGitHooks(root);
  return { created, skipped };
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
