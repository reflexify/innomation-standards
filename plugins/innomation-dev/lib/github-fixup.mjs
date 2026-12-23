import { run } from './run.mjs';
import { loadProject } from './config.mjs';

export const MANAGED_LABELS = ['epic', 'task', 'bug', 'y-tuong', 'p0', 'p1', 'p2', 'p3', 'dang-lam', 'bi-chan', 'ha-tang'];
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;

function parseJson(text, fallback) {
  try { return JSON.parse(text || ''); } catch { return fallback; }
}

export function resolveRepo(root, { runner = run } = {}) {
  const fromProject = loadProject(root)?.repo;
  if (fromProject && REPO.test(fromProject)) return fromProject;
  const r = runner('bd', ['config', 'get', 'github.repository'], { cwd: root });
  const v = r.code === 0 ? (r.stdout || '').trim() : '';
  return REPO.test(v) ? v : null;
}

export function desiredLabels(issue) {
  const want = new Set();
  want.add(issue.issue_type === 'epic' || issue.issue_type === 'bug' ? issue.issue_type : 'task');
  const p = Number(issue.priority);
  if (Number.isInteger(p) && p >= 0) want.add(`p${Math.min(p, 3)}`);
  if (issue.status === 'in_progress') want.add('dang-lam');
  if (issue.status === 'blocked') want.add('bi-chan');
  for (const l of issue.labels ?? []) if (l === 'y-tuong' || l === 'ha-tang') want.add(l);
  return want;
}

export function fixupGithub(root, { runner = run, env } = {}) {
  const warnings = [];
  const repo = resolveRepo(root, { runner });
  if (!repo) return { changed: 0, warnings, skipped: 'Chưa biết repo GitHub (thiếu repo trong .innomation.json và github.repository của beads), bỏ qua gắn nhãn.' };
  const opts = { cwd: root, env };

  const bd = runner('bd', ['list', '--all', '--json', '--limit', '0'], { cwd: root });
  if (bd.code !== 0) throw new Error(`Không đọc được danh sách việc từ beads: ${(bd.stderr || bd.stdout || '').trim()}`);
  const issues = parseJson(bd.stdout, []);

  const gh = runner('gh', ['issue', 'list', '-R', repo, '--state', 'all', '--limit', '1000', '--json', 'number,labels,assignees'], opts);
  if (gh.code !== 0) throw new Error(`Không đọc được issue trên ${repo}: ${(gh.stderr || '').trim()}`);
  const current = new Map();
  for (const i of parseJson(gh.stdout, [])) {
    current.set(i.number, {
      labels: new Set((i.labels ?? []).map((l) => l.name)),
      assignees: new Set((i.assignees ?? []).map((a) => a.login)),
    });
  }

  let changed = 0;
  for (const issue of Array.isArray(issues) ? issues : []) {
    const m = /\/issues\/(\d+)\s*$/.exec(issue.external_ref || '');
    if (!m) continue;
    const n = Number(m[1]);
    const cur = current.get(n);
    if (!cur) continue;
    const want = desiredLabels(issue);
    const add = [...want].filter((l) => !cur.labels.has(l));
    const remove = MANAGED_LABELS.filter((l) => cur.labels.has(l) && !want.has(l));
    const login = issue.assignee && LOGIN.test(issue.assignee) && !cur.assignees.has(issue.assignee) ? issue.assignee : null;
    if (!add.length && !remove.length && !login) continue;
    const args = ['issue', 'edit', String(n), '-R', repo];
    if (add.length) args.push('--add-label', add.join(','));
    if (remove.length) args.push('--remove-label', remove.join(','));
    if (login) args.push('--add-assignee', login);
    const r = runner('gh', args, opts);
    if (r.code !== 0) { warnings.push(`Không sửa được issue #${n}: ${(r.stderr || '').trim()}`); continue; }
    changed++;
  }
  return { changed, warnings };
}

// Bảo đảm beads biết repo GitHub: ưu tiên repo trong .innomation.json, đặt vào github.repository nếu khác.
export function ensureGithubRepo(root, { runner = run } = {}) {
  const repo = resolveRepo(root, { runner });
  const projRepo = loadProject(root)?.repo;
  if (repo && projRepo && REPO.test(projRepo)) {
    const cur = (runner('bd', ['config', 'get', 'github.repository'], { cwd: root }).stdout || '').trim();
    if (cur !== projRepo) runner('bd', ['config', 'set', 'github.repository', projRepo], { cwd: root });
  }
  return repo;
}
