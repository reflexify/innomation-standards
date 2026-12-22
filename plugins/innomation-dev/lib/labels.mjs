import { run } from './run.mjs';

export function ensureLabels(repo, labels, { runner = run } = {}) {
  const existing = new Set();
  const list = runner('gh', ['label', 'list', '-R', repo, '--json', 'name', '--limit', '200']);
  if (list.code === 0) {
    try { for (const l of JSON.parse(list.stdout || '[]')) existing.add(l.name); } catch { /* treat as none */ }
  }
  const created = [];
  const updated = [];
  for (const l of labels) {
    const r = runner('gh', ['label', 'create', l.name, '--color', l.color, '--description', l.description, '--force', '-R', repo]);
    if (r.code !== 0) throw new Error(`Không tạo được nhãn ${l.name} trên ${repo}: ${(r.stderr || '').trim()}`);
    (existing.has(l.name) ? updated : created).push(l.name);
  }
  return { created, updated };
}
