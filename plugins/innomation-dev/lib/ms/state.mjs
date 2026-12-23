import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { run } from '../run.mjs';

export function statePath(root, { runner = run } = {}) {
  const r = runner('git', ['rev-parse', '--git-dir'], { cwd: root });
  const gitDir = r.code === 0 && r.stdout.trim() ? path.resolve(root, r.stdout.trim()) : path.join(root, '.git');
  return path.join(gitDir, 'innomation', 'media-sync.json');
}

export function loadState(file, { warn = () => {} } = {}) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return {}; }
  try {
    const v = JSON.parse(text);
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    throw new Error('không phải object');
  } catch {
    warn(`Cảnh báo: file trạng thái ${file} bị hỏng, coi như chưa đẩy file nào.`);
    return {};
  }
}

export function saveState(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

export function isChanged(entry, stat, sha1Of) {
  if (!entry || entry.size !== stat.size) return true;
  if (entry.mtimeMs === stat.mtimeMs) return false;
  return entry.sha1 !== sha1Of();
}

export function sha1File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha1');
    const s = fs.createReadStream(file);
    s.on('error', reject);
    s.on('data', (c) => h.update(c));
    s.on('end', () => resolve(h.digest('hex')));
  });
}
