import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from './run.mjs';
import { loadStandard } from './config.mjs';

const MARKER = '# innomation-hook';

function hookBody(name) {
  const lines = ['#!/bin/sh', MARKER];
  const prev = `"$(dirname "$0")/${name}.truoc-innomation"`;
  lines.push(`if [ -x ${prev} ]; then`);
  lines.push(name === 'pre-commit' ? `  ${prev} "$@" || exit $?` : `  ${prev} "$@"`);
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

export function installGitHooks(root) {
  const dir = path.join(root, '.git', 'hooks');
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
