import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const SHAREPOINT_DIRS = new Set(['docs', 'trao-doi', 'infra', 'media', 'mau']);

// Không bao giờ đẩy lên SharePoint (kể cả nằm trong docs/ hay infra/), cũng không mở ra đọc.
const HARD_SKIP_DIRS = new Set(['.beads']);
const SECRET_NAME = /^(\.env(\..*)?|.*\.(pem|key|pfx|p12|kdbx)|id_rsa.*|id_ed25519.*|id_ecdsa.*)$/i;
export const isSecretName = (name) => SECRET_NAME.test(name);

// media-sync.ignore: one entry per line; blank lines and lines starting with '#'
// are ignored. An entry names a directory to skip, either a bare name (matches
// at any depth) or a relative path from the repo root (e.g. "src/assets").
function readIgnore(root) {
  const file = join(root, 'media-sync.ignore');
  if (!existsSync(file)) return { names: new Set(), paths: new Set() };
  const names = new Set();
  const paths = new Set();
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const entry = line.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '').replace(/\/+$/, '');
    if (!entry) continue;
    if (entry.includes('/')) paths.add(entry);
    else names.add(entry);
  }
  return { names, paths };
}

export function selectFiles(root, { tracked, standard }) {
  const skipDirs = new Set(standard.boQua);
  const ignore = readIgnore(root);
  const exts = new Set(standard.duoiFile.map((e) => e.toLowerCase()));
  const limit = standard.gioiHanMB * 1024 * 1024;
  const trackedNorm = new Set([...tracked].map((p) => p.replace(/\\/g, '/')));
  const out = [];

  function walk(dirAbs, dirRel) {
    let entries;
    try { entries = readdirSync(dirAbs, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const rel = dirRel ? `${dirRel}/${entry.name}` : entry.name;
      const abs = join(dirAbs, entry.name);
      if (entry.isDirectory()) {
        if (HARD_SKIP_DIRS.has(entry.name) || skipDirs.has(entry.name) || ignore.names.has(entry.name) || ignore.paths.has(rel)) continue;
        walk(abs, rel);
      } else if (entry.isFile()) {
        if (isSecretName(entry.name)) continue;
        if (entry.name.startsWith('~$') || entry.name.toLowerCase().endsWith('.tmp')) continue;
        if (wanted(abs, rel, entry.name)) out.push(rel);
      }
    }
  }

  function wanted(abs, rel, name) {
    if (rel === 'README.md') return true;
    if (SHAREPOINT_DIRS.has(rel.split('/')[0])) return true;
    const dot = name.lastIndexOf('.');
    if (dot > 0 && exts.has(name.slice(dot + 1).toLowerCase())) return true;
    if (trackedNorm.has(rel)) return false;
    try { return statSync(abs).size > limit; } catch { return false; }
  }

  walk(root, '');
  return out.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}
