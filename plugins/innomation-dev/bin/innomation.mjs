#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { run } from '../lib/run.mjs';
import { loadStandard } from '../lib/config.mjs';
import { scaffold } from '../lib/scaffold.mjs';
import { checkProject } from '../lib/check.mjs';
import { ensureLabels } from '../lib/labels.mjs';
import { bumpVersion, markProduction } from '../lib/versions.mjs';
import { syncAll, sessionStart, importIssues } from '../lib/beads.mjs';
import { preCommitCheck, prePushCheck } from '../lib/hooks.mjs';
import { status as mediaStatus } from '../lib/ms/sync.mjs';
import { main as mediaMain } from './media-sync.mjs';
import { fileURLToPath } from 'node:url';

export const USAGE = `Cách dùng: innomation <lệnh> [tuỳ chọn]

  init --customer <khách> --project <dự án> --type agentflow|khac
       --sharepoint <đường dẫn> --infra-owners <a,b> [--fill-missing]
                      Dựng dự án theo chuẩn trong thư mục hiện tại
  check [--json]      Kiểm tra dự án có đúng chuẩn không
  labels <owner/repo> Tạo 11 nhãn chuẩn trên repo GitHub
  version bump --message <nội dung> --file <a> [--file <b>...]
                      Lên phiên bản tài liệu, ghi vào docs/phien-ban.md
  version production [--tag <t>]
                      Đánh dấu production cho phiên bản mới nhất
  sync [--message <nội dung>]
                      Ghi phiên bản tài liệu, đẩy SharePoint, beads và GitHub (trước khi git push)
  session-start       Hook đầu phiên: ghi shim, kéo beads, in bd prime
  import-issues <owner/repo> [--comment]
                      Chuyển issue GitHub của repo cũ vào beads (--comment: đẩy lên GitHub rồi comment link mới lên issue cũ)
  hook pre-commit|pre-push
                      Dành cho git hook
`;

function fail(msg) {
  process.stderr.write(`${msg}\n`);
  return 2;
}

function init(argv) {
  let v;
  try {
    ({ values: v } = parseArgs({
      args: argv,
      options: {
        customer: { type: 'string' }, project: { type: 'string' }, type: { type: 'string' },
        sharepoint: { type: 'string' }, 'infra-owners': { type: 'string' }, 'fill-missing': { type: 'boolean' },
      },
    }));
  } catch (e) { return fail(e.message); }
  for (const k of ['customer', 'project', 'type', 'sharepoint']) {
    if (!v[k]) return fail(`Thiếu --${k}\n\n${USAGE}`);
  }
  if (!['agentflow', 'khac'].includes(v.type)) return fail('--type chỉ nhận agentflow hoặc khac');
  const haTang = (v['infra-owners'] ?? '').split(',').map((s) => s.trim().replace(/^@/, '')).filter(Boolean);
  let r;
  try {
    r = scaffold(process.cwd(), {
      khachHang: v.customer, duAn: v.project, loai: v.type, sharepoint: v.sharepoint, haTang,
    }, { runner: run, onlyMissing: Boolean(v['fill-missing']) });
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 1;
  }
  for (const f of r.created) process.stdout.write(`Đã tạo/cập nhật: ${f}\n`);
  for (const f of r.skipped) process.stdout.write(`Giữ nguyên: ${f}\n`);
  for (const w of r.warnings ?? []) process.stdout.write(`Cảnh báo: ${w}\n`);
  return 0;
}

function check(argv) {
  let v;
  try { ({ values: v } = parseArgs({ args: argv, options: { json: { type: 'boolean' } } })); } catch (e) { return fail(e.message); }
  const r = checkProject(process.cwd(), { runner: run });
  if (v.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    for (const i of r.items) process.stdout.write(`${i.ok ? '[ok]  ' : '[LỖI]'} ${i.id}: ${i.detail}\n`);
    process.stdout.write(r.ok ? 'Dự án đạt chuẩn.\n' : 'Dự án chưa đạt chuẩn, sửa các mục [LỖI] ở trên.\n');
  }
  return r.ok ? 0 : 1;
}

function labels(argv) {
  let positionals;
  try { ({ positionals } = parseArgs({ args: argv, options: {}, allowPositionals: true })); } catch (e) { return fail(e.message); }
  const repo = positionals[0];
  if (!repo || !repo.includes('/')) return fail(`Cần tên repo dạng owner/repo\n\n${USAGE}`);
  try {
    const r = ensureLabels(repo, loadStandard().nhan, { runner: run });
    process.stdout.write(`Nhãn mới: ${r.created.length}, cập nhật: ${r.updated.length}\n`);
    return 0;
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 1;
  }
}

function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function version(argv) {
  const [sub, ...rest] = argv;
  if (sub !== 'bump' && sub !== 'production') return fail(`Cần version bump hoặc version production\n\n${USAGE}`);
  let v;
  try {
    ({ values: v } = parseArgs({
      args: rest,
      options: { message: { type: 'string' }, file: { type: 'string', multiple: true }, tag: { type: 'string' } },
    }));
  } catch (e) { return fail(e.message); }
  try {
    if (sub === 'bump') {
      if (!v.message) return fail(`Thiếu --message\n\n${USAGE}`);
      if (!v.file?.length) return fail(`Cần ít nhất một --file\n\n${USAGE}`);
      const n = bumpVersion(process.cwd(), { files: v.file, description: v.message, date: today() });
      process.stdout.write(`Đã lên phiên bản ${n}.\n`);
    } else {
      const n = markProduction(process.cwd(), { tag: v.tag });
      process.stdout.write(`Đã đánh dấu production cho phiên bản ${n}.\n`);
    }
    return 0;
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 1;
  }
}

function gitRoot() {
  const r = run('git', ['rev-parse', '--show-toplevel'], { cwd: process.cwd() });
  return r.code === 0 && r.stdout.trim() ? r.stdout.trim() : process.cwd();
}

async function sync(argv) {
  let v;
  try { ({ values: v } = parseArgs({ args: argv, options: { message: { type: 'string' } } })); } catch (e) { return fail(e.message); }
  const root = gitRoot();
  const mediaPush = async () => {
    const lines = [];
    const code = await mediaMain(['push'], { root, runner: run, print: (m) => lines.push(m), eprint: (m) => lines.push(m) });
    if (code !== 0) throw new Error(lines.join('\n'));
    return lines.join('\n');
  };
  const r = await syncAll(root, { runner: run, mediaPush, mediaStatus, description: v.message, today: today() });
  for (const s of r.steps) process.stdout.write(`${s.ok ? '✓' : '✗'} ${s.name}: ${s.detail}\n`);
  return r.exitCode;
}

function sessionStartCmd() {
  try {
    const pluginRoot = fileURLToPath(new URL('..', import.meta.url));
    const text = sessionStart(gitRoot(), { runner: run, pluginRoot });
    if (text) process.stdout.write(text.endsWith('\n') ? text : `${text}\n`);
  } catch (e) {
    process.stderr.write(`innomation: ${e.message}\n`);
  }
  return 0;
}

function importIssuesCmd(argv) {
  let p;
  try { p = parseArgs({ args: argv, options: { comment: { type: 'boolean' } }, allowPositionals: true }); } catch (e) { return fail(e.message); }
  const src = p.positionals[0];
  if (!src || !src.includes('/')) return fail(`Cần tên repo dạng owner/repo\n\n${USAGE}`);
  try {
    const r = importIssues(src, gitRoot(), { runner: run, comment: Boolean(p.values.comment) });
    process.stdout.write(`Đã tạo ${r.created} việc trong beads.\n`);
    if (p.values.comment) process.stdout.write(`Đã comment link mới lên ${r.commented} issue cũ.\n`);
    if (r.pendingComments.length) {
      process.stdout.write(`Còn ${r.pendingComments.length} issue cũ chưa được comment link mới${r.note ? ` (${r.note})` : ''}.\n`);
    }
    return 0;
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 1;
  }
}

function hook(argv) {
  const [name] = argv;
  if (name === 'pre-commit') {
    const r = preCommitCheck(gitRoot());
    if (r.ok) return 0;
    process.stderr.write(`Có file quá lớn (trên ${loadStandard().gioiHanMB} MB) trong lần commit này:\n`);
    for (const f of r.tooBig) process.stderr.write(`  ${f.path}  (${(f.size / 1024 / 1024).toFixed(1)} MB)\n`);
    process.stderr.write('Cách sửa: chuyển file vào media/ hoặc trao-doi/ (chỉ lên SharePoint, không vào git), rồi chạy media-sync push.\n');
    return 1;
  }
  if (name === 'pre-push') {
    try {
      const msg = prePushCheck(gitRoot());
      if (msg) process.stdout.write(`${msg}\n`);
    } catch { /* không bao giờ chặn push */ }
    return 0;
  }
  return fail(`Cần hook pre-commit hoặc pre-push\n\n${USAGE}`);
}

export const COMMANDS = { init, check, labels, version, sync, 'session-start': sessionStartCmd, 'import-issues': importIssuesCmd, hook };

export function main(argv) {
  const [name, ...rest] = argv;
  const fn = Object.hasOwn(COMMANDS, name ?? '') ? COMMANDS[name] : null;
  if (!fn) {
    process.stderr.write(USAGE);
    return 2;
  }
  return fn(rest);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  Promise.resolve(main(process.argv.slice(2))).then((code) => { process.exitCode = code; });
}
