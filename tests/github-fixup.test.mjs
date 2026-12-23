import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fixupGithub } from '../plugins/innomation-dev/lib/github-fixup.mjs';

const ok = (stdout = '') => ({ code: 0, stdout, stderr: '' });

function setup({ beads, gh, project = { repo: 'o/r' }, editFail = [] }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fx-'));
  if (project) fs.writeFileSync(path.join(root, '.innomation.json'), JSON.stringify(project));
  const calls = [];
  const runner = (cmd, args, opts = {}) => {
    calls.push({ cmd, args, opts });
    if (cmd === 'bd' && args[0] === 'list') return ok(JSON.stringify(beads));
    if (cmd === 'bd' && args[0] === 'config') return { code: 1, stdout: '', stderr: '' };
    if (cmd === 'gh' && args[1] === 'list') return ok(JSON.stringify(gh));
    if (cmd === 'gh' && args[1] === 'edit') return editFail.includes(args[2]) ? { code: 1, stdout: '', stderr: 'boom' } : ok();
    return ok();
  };
  const edits = () => calls.filter((c) => c.cmd === 'gh' && c.args[1] === 'edit').map((c) => c.args);
  return { root, runner, calls, edits };
}
const ref = (n) => `https://github.com/o/r/issues/${n}`;
const lab = (...n) => n.map((name) => ({ name }));

test('viec -p 0 ma GitHub chi co nhan beads -> gh issue edit --add-label p0 (kem task)', () => {
  const t = setup({
    beads: [{ id: 'a', issue_type: 'task', priority: 0, status: 'open', external_ref: ref(5), labels: [] }],
    gh: [{ number: 5, labels: lab('type::task', 'priority::critical'), assignees: [] }],
  });
  const r = fixupGithub(t.root, { runner: t.runner, env: { GITHUB_TOKEN: 'x' } });
  assert.equal(r.changed, 1);
  assert.deepEqual(t.edits(), [['issue', 'edit', '5', '-R', 'o/r', '--add-label', 'task,p0']]);
  assert.equal(t.calls.find((c) => c.args[1] === 'edit').opts.env.GITHUB_TOKEN, 'x');
  // 1 lan doc GitHub duy nhat
  assert.equal(t.calls.filter((c) => c.cmd === 'gh' && c.args[1] === 'list').length, 1);
});

test('map day du: epic, feature->task, p4->p3, dang-lam, bi-chan, y-tuong, ha-tang', () => {
  const t = setup({
    beads: [
      { issue_type: 'epic', priority: 1, status: 'in_progress', external_ref: ref(1), labels: ['ha-tang'] },
      { issue_type: 'feature', priority: 4, status: 'blocked', external_ref: ref(2), labels: ['y-tuong', 'khac'] },
    ],
    gh: [{ number: 1, labels: [], assignees: [] }, { number: 2, labels: [], assignees: [] }],
  });
  fixupGithub(t.root, { runner: t.runner });
  assert.deepEqual(t.edits(), [
    ['issue', 'edit', '1', '-R', 'o/r', '--add-label', 'epic,p1,dang-lam,ha-tang'],
    ['issue', 'edit', '2', '-R', 'o/r', '--add-label', 'task,p3,bi-chan,y-tuong'],
  ]);
});

test('khong diff thi khong goi edit; chi go nhan thuoc tap quan ly', () => {
  const t = setup({
    beads: [
      { issue_type: 'bug', priority: 2, status: 'open', external_ref: ref(1), labels: [] },
      { issue_type: 'task', priority: 2, status: 'open', external_ref: ref(2), labels: [] },
      { issue_type: 'task', priority: 2, status: 'open', labels: [] }, // chua sync
    ],
    gh: [
      { number: 1, labels: lab('bug', 'p2', 'type::bug'), assignees: [] },
      { number: 2, labels: lab('task', 'p2', 'dang-lam', 'p0', 'status::in_progress', 'tuy-y'), assignees: [] },
    ],
  });
  const r = fixupGithub(t.root, { runner: t.runner });
  assert.equal(r.changed, 1);
  assert.deepEqual(t.edits(), [['issue', 'edit', '2', '-R', 'o/r', '--remove-label', 'p0,dang-lam']]);
});

test('assignee hop le duoc them; ten khong phai login thi bo qua; edit loi -> canh bao, tiep tuc', () => {
  const t = setup({
    beads: [
      { issue_type: 'task', priority: 2, status: 'open', external_ref: ref(1), assignee: 'thinh0304', labels: [] },
      { issue_type: 'task', priority: 2, status: 'open', external_ref: ref(2), assignee: 'Nguyen Van A', labels: [] },
      { issue_type: 'task', priority: 2, status: 'open', external_ref: ref(3), assignee: 'bob', labels: [] },
    ],
    gh: [
      { number: 1, labels: lab('task', 'p2'), assignees: [] },
      { number: 2, labels: lab('task', 'p2'), assignees: [] },
      { number: 3, labels: lab('task', 'p2'), assignees: [] },
    ],
    editFail: ['1'],
  });
  const r = fixupGithub(t.root, { runner: t.runner });
  assert.equal(r.changed, 1);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /#1/);
  assert.deepEqual(t.edits().map((a) => a[2]), ['1', '3']);
  assert.deepEqual(t.edits()[1].slice(-2), ['--add-assignee', 'bob']);
});

test('khong biet repo -> bo qua kem ghi chu, khong goi gh', () => {
  const t = setup({ beads: [], gh: [], project: null });
  const r = fixupGithub(t.root, { runner: t.runner });
  assert.equal(r.changed, 0);
  assert.match(r.skipped, /repo/);
  assert.ok(!t.calls.some((c) => c.cmd === 'gh'));
});
