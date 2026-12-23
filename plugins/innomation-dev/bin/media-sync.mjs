#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { run } from '../lib/run.mjs';
import { loadStandard, loadProject } from '../lib/config.mjs';
import {
  getAccessToken, deviceCodeLogin as realDeviceLogin, browserLogin as realBrowserLogin, NotLoggedInError,
} from '../lib/ms/auth.mjs';
import { createGraph } from '../lib/ms/graph.mjs';
import { status as getStatus, push as doPush } from '../lib/ms/sync.mjs';

export const USAGE = `Cách dùng: media-sync <lệnh> [tuỳ chọn]

  login [--browser]     Đăng nhập Microsoft (mặc định theo cấu hình, --browser ép dùng trình duyệt)
  status [--short]      Liệt kê file chưa đẩy lên SharePoint (không cần đăng nhập)
  push                  Đẩy file mới hoặc đã đổi lên SharePoint, cập nhật docs/media.md
  ls <đường dẫn>        Liệt kê thư mục con trên SharePoint
  mkdir <đường dẫn>     Tạo thư mục dự án cùng docs, trao-doi, infra, media
  snapshot <phiên bản>  Sao chép thư mục Product/... sang Product/<sản phẩm>/<phiên bản>
`;

const NO_PROJECT = 'Repo chưa có .innomation.json. Chạy /new-project hoặc /adopt-standard.';
const NOT_LOGGED_IN = 'Chạy lại: media-sync login';

function withDefaults(deps = {}) {
  const d = { ...deps };
  d.print ??= (m) => process.stdout.write(`${m}\n`);
  d.eprint ??= (m) => process.stderr.write(`${m}\n`);
  d.runner ??= run;
  d.now ??= Date.now;
  d.fetch ??= globalThis.fetch;
  d.warn ??= d.eprint;
  return d;
}

function gitRoot(d) {
  if (d.root) return d.root;
  const r = d.runner('git', ['rev-parse', '--show-toplevel'], { cwd: process.cwd() });
  return r.code === 0 && r.stdout.trim() ? r.stdout.trim() : process.cwd();
}

function sharepointConfig(d) {
  const sp = (d.standard ?? loadStandard()).sharepoint ?? {};
  return sp;
}

function getGraph(d) {
  if (d.graph) return d.graph;
  const sp = sharepointConfig(d);
  if (!sp.tenantId || !sp.clientId || !sp.siteUrl) {
    throw new Error('Thiếu cấu hình SharePoint (tenantId, clientId, siteUrl) trong plugins/innomation-dev/config/chuan.json. Nhờ PM điền, xem docs/huong-dan-pm.md.');
  }
  return createGraph({
    fetch: d.fetch,
    getToken: () => getAccessToken({ fetch: d.fetch, tenantId: sp.tenantId, clientId: sp.clientId, now: d.now }),
    siteUrl: sp.siteUrl,
    libraryName: sp.thuVien,
  });
}

function usageFail(d, msg) {
  d.eprint(msg);
  return 2;
}

// Chạy một lệnh, đổi mọi lỗi thành thông báo tiếng Việt và mã thoát 1.
async function guarded(d, fn) {
  try {
    return await fn();
  } catch (e) {
    d.eprint(e instanceof NotLoggedInError ? NOT_LOGGED_IN : e.message);
    return 1;
  }
}

function parse(argv, options, d, allowPositionals = false) {
  try {
    return parseArgs({ args: argv, options, allowPositionals });
  } catch (e) {
    d.eprint(`${e.message}\n\n${USAGE}`);
    return null;
  }
}

async function login(argv, deps) {
  const d = withDefaults(deps);
  const p = parse(argv, { browser: { type: 'boolean' } }, d);
  if (!p) return 2;
  return guarded(d, async () => {
    const sp = sharepointConfig(d);
    const useBrowser = p.values.browser || sp.dangNhapMacDinh === 'browser';
    const fn = useBrowser ? (d.browserLogin ?? realBrowserLogin) : (d.deviceCodeLogin ?? realDeviceLogin);
    const ts = await fn({
      fetch: d.fetch, tenantId: sp.tenantId, clientId: sp.clientId, print: d.print, now: d.now,
    });
    d.print(`Đã đăng nhập: ${ts.displayName || '(không rõ tên)'}`);
    return 0;
  });
}

async function status(argv, deps) {
  const d = withDefaults(deps);
  const p = parse(argv, { short: { type: 'boolean' } }, d);
  if (!p) return 2;
  try {
    const root = gitRoot(d);
    if (!loadProject(root)) return usageFail(d, NO_PROJECT);
    const { pending } = await getStatus(root, d);
    if (p.values.short) {
      if (pending.length) d.print(`Có ${pending.length} file chưa đẩy lên SharePoint. Chạy: media-sync push`);
    } else if (pending.length) {
      d.print(`Có ${pending.length} file chưa đẩy lên SharePoint:`);
      for (const f of pending) d.print(`  ${f}`);
    } else {
      d.print('Không có file nào chờ đẩy.');
    }
    return 0;
  } catch (e) {
    d.eprint(`Không kiểm tra được trạng thái: ${e.message}`);
    return 1;
  }
}

async function push(argv, deps) {
  const d = withDefaults(deps);
  if (!parse(argv, {}, d)) return 2;
  return guarded(d, async () => {
    const root = gitRoot(d);
    const project = loadProject(root);
    if (!project) return usageFail(d, NO_PROJECT);
    if (!project.sharepoint) return usageFail(d, 'File .innomation.json thiếu trường sharepoint.');
    const graph = getGraph(d);
    const r = await doPush(root, { ...d, graph, project });
    for (const f of r.uploaded) d.print(`Đã đẩy: ${f}`);
    for (const f of r.failed) d.eprint(`Lỗi: ${f.path}: ${f.error}`);
    d.print(`Xong: ${r.uploaded.length} file đã đẩy, ${r.failed.length} lỗi.`);
    return r.failed.length ? 1 : 0;
  });
}

async function ls(argv, deps) {
  const d = withDefaults(deps);
  const p = parse(argv, {}, d, true);
  if (!p) return 2;
  if (p.positionals.length !== 1) return usageFail(d, `Cần một đường dẫn\n\n${USAGE}`);
  return guarded(d, async () => {
    const children = await getGraph(d).listChildren(p.positionals[0]);
    for (const n of children.filter((c) => c.folder).map((c) => c.name).sort()) d.print(n);
    return 0;
  });
}

async function mkdir(argv, deps) {
  const d = withDefaults(deps);
  const p = parse(argv, {}, d, true);
  if (!p) return 2;
  if (p.positionals.length !== 1) return usageFail(d, `Cần một đường dẫn\n\n${USAGE}`);
  const base = p.positionals[0].replace(/^\/+|\/+$/g, '');
  return guarded(d, async () => {
    const graph = getGraph(d);
    const top = await graph.ensureFolder(base);
    for (const sub of ['docs', 'trao-doi', 'infra', 'media']) await graph.ensureFolder(`${base}/${sub}`);
    d.print(`Đã tạo thư mục: ${top?.webUrl ?? base}`);
    return 0;
  });
}

async function snapshot(argv, deps) {
  const d = withDefaults(deps);
  const p = parse(argv, {}, d, true);
  if (!p) return 2;
  const version = p.positionals[0];
  if (!version || p.positionals.length !== 1 || !/^[\w.-]+$/.test(version) || /^\.+$/.test(version)) {
    return usageFail(d, `Cần một phiên bản hợp lệ (chữ, số, dấu chấm, gạch)\n\n${USAGE}`);
  }
  return guarded(d, async () => {
    const project = loadProject(gitRoot(d));
    if (!project) return usageFail(d, NO_PROJECT);
    const segs = String(project.sharepoint || '').split('/').filter(Boolean);
    if (segs[0] !== 'Product') {
      return usageFail(d, 'snapshot chỉ dùng cho dự án Product (sharepoint bắt đầu bằng Product/). Dự án này không phải Product.');
    }
    if (segs.length < 3) {
      return usageFail(d, 'sharepoint của dự án Product cần dạng Product/<sản phẩm>/<thư mục>.');
    }
    const graph = getGraph(d);
    const parent = segs.slice(0, 2).join('/');
    await graph.ensureFolder(parent);
    await graph.copyFolder(segs.join('/'), parent, version);
    d.print(`Đã tạo bản ${parent}/${version}`);
    return 0;
  });
}

export const COMMANDS = { login, status, push, ls, mkdir, snapshot };

export async function main(argv, deps) {
  const [name, ...rest] = argv;
  const fn = Object.hasOwn(COMMANDS, name ?? '') ? COMMANDS[name] : null;
  if (!fn) {
    process.stderr.write(USAGE);
    return 2;
  }
  return fn(rest, deps);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
