#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { run } from '../lib/run.mjs';
import { loadStandard } from '../lib/config.mjs';
import { scaffold } from '../lib/scaffold.mjs';
import { checkProject } from '../lib/check.mjs';
import { ensureLabels } from '../lib/labels.mjs';

export const USAGE = `Cách dùng: innomation <lệnh> [tuỳ chọn]

  init --customer <khách> --project <dự án> --type agentflow|khac
       --sharepoint <đường dẫn> --infra-owners <a,b> [--fill-missing]
                      Dựng dự án theo chuẩn trong thư mục hiện tại
  check [--json]      Kiểm tra dự án có đúng chuẩn không
  labels <owner/repo> Tạo 11 nhãn chuẩn trên repo GitHub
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
  const r = scaffold(process.cwd(), {
    khachHang: v.customer, duAn: v.project, loai: v.type, sharepoint: v.sharepoint, haTang,
  }, { runner: run, onlyMissing: Boolean(v['fill-missing']) });
  for (const f of r.created) process.stdout.write(`Đã tạo/cập nhật: ${f}\n`);
  for (const f of r.skipped) process.stdout.write(`Giữ nguyên: ${f}\n`);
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

export const COMMANDS = { init, check, labels };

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
  process.exitCode = main(process.argv.slice(2));
}
