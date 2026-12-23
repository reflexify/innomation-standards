import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from './run.mjs';
import { loadStandard } from './config.mjs';

const MARKER = '# innomation-hook';

function hookBody(name) {
  const prev = `"$(dirname "$0")/${name}.truoc-innomation"`;
  const lines = ['#!/bin/sh', MARKER];
  lines.push(`if [ -x ${prev} ]; then`);
  // Hook cũ quyết định kết quả như trước khi cài chuẩn (stdin của pre-push do hook cũ đọc, hook của innomation không cần).
  lines.push(`  ${prev} "$@" || exit $?`);
  lines.push('fi');
  lines.push('if [ -f "$HOME/.innomation/bin/innomation" ]; then');
  if (name === 'pre-commit') {
    lines.push(`  "$HOME/.innomation/bin/innomation" hook ${name}`);
    lines.push('  exit $?');
  } else {
    lines.push(`  "$HOME/.innomation/bin/innomation" hook ${name}`);
  }
  lines.push('else');
  lines.push('  echo "innomation: mở Claude Code một lần để cài công cụ (chưa có ~/.innomation/bin/innomation)."');
  lines.push('fi');
  lines.push('exit 0');
  return lines.join('\n') + '\n';
}

// Thư mục hooks mặc định của repo. Worktree: `.git` là file, hooks nằm ở thư mục chung (git-common-dir).
export function hooksDir(root, { runner = run } = {}) {
  const r = runner('git', ['rev-parse', '--git-common-dir'], { cwd: root });
  const rel = r.code === 0 ? (r.stdout || '').trim() : '';
  return path.join(rel ? path.resolve(root, rel) : path.join(root, '.git'), 'hooks');
}

// core.hooksPath đã đặt (ví dụ bd init đặt .beads/hooks) thì git không chạy hook ở thư mục mặc định.
export function hooksPathOverride(root, { runner = run } = {}) {
  const r = runner('git', ['config', '--get', 'core.hooksPath'], { cwd: root });
  return r.code === 0 ? (r.stdout || '').trim() : '';
}

export const hooksPathWarning = (p) =>
  `git đang đặt core.hooksPath = ${p}, nên hook pre-commit/pre-push của innomation sẽ không chạy. Gỡ bằng: git config --unset core.hooksPath (hoặc tự gọi hook chuẩn từ hook trong ${p}).`;

export function installGitHooks(root, { runner = run } = {}) {
  const dir = hooksDir(root, { runner });
  fs.mkdirSync(dir, { recursive: true });
  for (const name of ['pre-commit', 'pre-push']) {
    const file = path.join(dir, name);
    if (fs.existsSync(file) && !fs.readFileSync(file, 'utf8').includes(MARKER)) {
      const bak = `${file}.truoc-innomation`;
      fs.renameSync(file, fs.existsSync(bak) ? `${bak}.${Date.now()}` : bak);
    }
    fs.writeFileSync(file, hookBody(name));
    fs.chmodSync(file, 0o755);
  }
  const override = hooksPathOverride(root, { runner });
  return { dir, warnings: override ? [hooksPathWarning(override)] : [] };
}

export function preCommitCheck(root, { runner = run, limitBytes } = {}) {
  const limit = limitBytes ?? loadStandard().gioiHanMB * 1024 * 1024;
  const r = runner('git', ['diff', '--cached', '--name-only', '-z', '--diff-filter=AM'], { cwd: root });
  const tooBig = [];
  for (const p of (r.stdout || '').split('\0').filter(Boolean)) {
    let size;
    try { size = fs.statSync(path.join(root, p)).size; } catch { continue; }
    if (size > limit) tooBig.push({ path: p, size });
  }
  return { ok: tooBig.length === 0, tooBig };
}

export function prePushCheck(root, { runner = run, home = os.homedir() } = {}) {
  try {
    const shim = `${home.replace(/\\/g, '/')}/.innomation/bin/media-sync`;
    const r = runner('sh', [shim, 'status', '--short'], { cwd: root });
    return r.code === 0 ? (r.stdout || '').trim() : '';
  } catch {
    return '';
  }
}
