import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

export const SCOPE = 'https://graph.microsoft.com/Sites.ReadWrite.All offline_access User.Read';
const LOGIN = 'https://login.microsoftonline.com';
const ME_URL = 'https://graph.microsoft.com/v1.0/me';
const REFRESH_MARGIN_MS = 5 * 60 * 1000;
const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };

export class NotLoggedInError extends Error {
  constructor(message = 'Chưa đăng nhập Microsoft. Chạy lại: media-sync login') {
    super(message);
    this.name = 'NotLoggedInError';
  }
}

export function tokenPath(env = process.env, platform = process.platform) {
  if (platform === 'win32') {
    const base = env.APPDATA || path.win32.join(env.USERPROFILE || os.homedir(), 'AppData', 'Roaming');
    return path.win32.join(base, 'innomation', 'media-sync', 'token.json');
  }
  const home = env.HOME || os.homedir();
  return path.posix.join(home, '.config', 'innomation', 'media-sync', 'token.json');
}

function requireIds(tenantId, clientId) {
  if (!tenantId || !clientId) {
    throw new Error(
      'Thiếu tenantId hoặc clientId của ứng dụng Microsoft. Điền vào plugins/innomation-dev/config/chuan.json '
      + '(mục sharepoint), cách làm xem docs/huong-dan-pm.md.',
    );
  }
}

const form = (obj) => new URLSearchParams(obj).toString();
const tokenUrl = (tenantId) => `${LOGIN}/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`;

async function postForm(fetch, url, obj) {
  const res = await fetch(url, { method: 'POST', headers: FORM, body: form(obj) });
  let body = {};
  try { body = await res.json(); } catch { /* thân không phải JSON */ }
  return { res, body: body || {} };
}

function describeError(prefix, body, status) {
  const code = body.error || `http_${status}`;
  const aadsts = /AADSTS\d+/.exec(body.error_description || '');
  return new Error(`${prefix} (lỗi: ${code}${aadsts ? `, ${aadsts[0]}` : ''}).`);
}

function saveToken(file, ts) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(ts, null, 2) + '\n', { mode: 0o600 });
  try { fs.chmodSync(file, 0o600); } catch { /* Windows không hỗ trợ đầy đủ */ }
}

function toTokenSet(body, now, displayName, previous = {}) {
  return {
    access_token: body.access_token,
    refresh_token: body.refresh_token || previous.refresh_token,
    expires_at: now() + Number(body.expires_in || 3600) * 1000,
    scope: body.scope || previous.scope || SCOPE,
    displayName: displayName ?? previous.displayName ?? '',
  };
}

async function fetchDisplayName(fetch, accessToken) {
  try {
    const res = await fetch(ME_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) return '';
    return (await res.json()).displayName || '';
  } catch {
    return '';
  }
}

async function finishLogin({ fetch, body, now, file }) {
  const displayName = await fetchDisplayName(fetch, body.access_token);
  const ts = toTokenSet(body, now, displayName);
  saveToken(file, ts);
  return ts;
}

export async function deviceCodeLogin({
  fetch = globalThis.fetch, tenantId, clientId, print = console.log,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  now = Date.now, tokenPath: file = tokenPath(),
}) {
  requireIds(tenantId, clientId);
  const dc = await postForm(fetch, `${LOGIN}/${encodeURIComponent(tenantId)}/oauth2/v2.0/devicecode`,
    { client_id: clientId, scope: SCOPE });
  if (!dc.res.ok) {
    const text = `${dc.body.error || ''} ${dc.body.error_description || ''}`;
    if (/AADSTS53003|AADSTS50199/.test(text)) {
      throw new Error('Tổ chức đang chặn đăng nhập bằng mã thiết bị. Chạy: media-sync login --browser');
    }
    throw describeError('Không xin được mã đăng nhập Microsoft', dc.body, dc.res.status);
  }
  print(dc.body.message);
  let interval = Number(dc.body.interval || 5);
  for (;;) {
    await sleep(interval * 1000);
    const { res, body } = await postForm(fetch, tokenUrl(tenantId), {
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      client_id: clientId,
      device_code: dc.body.device_code,
    });
    if (res.ok && body.access_token) return finishLogin({ fetch, body, now, file });
    if (body.error === 'authorization_pending') continue;
    if (body.error === 'slow_down') { interval += 5; continue; }
    if (body.error === 'expired_token') throw new Error('Mã đăng nhập đã hết hạn. Chạy lại: media-sync login');
    if (body.error === 'access_denied') throw new Error('Bạn đã từ chối đăng nhập trên trang Microsoft. Chạy lại: media-sync login');
    throw describeError('Đăng nhập Microsoft thất bại', body, res.status);
  }
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

export function defaultOpenUrl(url) {
  const [cmd, args] = process.platform === 'win32'
    ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  const child = spawn(cmd, args, { stdio: 'ignore', detached: true });
  child.on('error', () => {});
  child.unref();
}

const PAGE = (msg) => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>media-sync</title></head>`
  + `<body style="font-family:sans-serif"><h2>${msg}</h2><p>Bạn có thể đóng tab này và quay lại cửa sổ dòng lệnh.</p></body></html>`;

export function defaultListen({ timeoutMs = 5 * 60 * 1000 } = {}) {
  return new Promise((resolveListen, rejectListen) => {
    let settle;
    let fail;
    const codePromise = new Promise((res, rej) => { settle = res; fail = rej; });
    codePromise.catch(() => {});
    const server = http.createServer((req, res) => {
      const q = new URL(req.url, 'http://localhost').searchParams;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      if (q.get('error')) {
        res.end(PAGE('Đăng nhập không thành công.'));
        fail(new Error(`Đăng nhập Microsoft thất bại (lỗi: ${q.get('error')}).`));
      } else if (q.get('code')) {
        res.end(PAGE('Đăng nhập thành công.'));
        settle({ code: q.get('code'), state: q.get('state') });
      } else {
        res.statusCode = 404;
        res.end(PAGE('Không tìm thấy mã đăng nhập.'));
      }
    });
    server.on('error', rejectListen);
    server.listen(0, () => {
      const timer = setTimeout(() => fail(new Error('Hết thời gian chờ đăng nhập trên trình duyệt. Chạy lại: media-sync login --browser')), timeoutMs);
      timer.unref();
      resolveListen({
        port: server.address().port,
        waitForCode: () => codePromise,
        close() { clearTimeout(timer); server.close(); server.closeAllConnections?.(); },
      });
    });
  });
}

export async function browserLogin({
  fetch = globalThis.fetch, tenantId, clientId, openUrl = defaultOpenUrl,
  listen = defaultListen, now = Date.now, tokenPath: file = tokenPath(), print = console.log,
}) {
  requireIds(tenantId, clientId);
  const verifier = b64url(crypto.randomBytes(32));
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  const state = b64url(crypto.randomBytes(16));
  const server = await listen();
  try {
    const redirectUri = `http://localhost:${server.port}`;
    const url = `${LOGIN}/${encodeURIComponent(tenantId)}/oauth2/v2.0/authorize?` + form({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      response_mode: 'query',
      scope: SCOPE,
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
    print(`Nếu trình duyệt không tự mở, mở link sau: ${url}`);
    await openUrl(url);
    const got = await server.waitForCode();
    if (got.state !== state) throw new Error('Đăng nhập bị từ chối: giá trị state không khớp, hãy chạy lại media-sync login --browser');
    const { res, body } = await postForm(fetch, tokenUrl(tenantId), {
      grant_type: 'authorization_code',
      client_id: clientId,
      code: got.code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
      scope: SCOPE,
    });
    if (!res.ok || !body.access_token) throw describeError('Đăng nhập Microsoft thất bại', body, res.status);
    return await finishLogin({ fetch, body, now, file });
  } finally {
    server.close();
  }
}

export async function getAccessToken({
  fetch = globalThis.fetch, tenantId, clientId, now = Date.now, tokenPath: file = tokenPath(),
}) {
  requireIds(tenantId, clientId);
  let saved;
  try {
    saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    throw new NotLoggedInError('Chưa đăng nhập Microsoft. Chạy: media-sync login');
  }
  if (saved.access_token && saved.expires_at - now() > REFRESH_MARGIN_MS) return saved.access_token;
  try {
    if (!saved.refresh_token) throw new Error('no refresh token');
    const { res, body } = await postForm(fetch, tokenUrl(tenantId), {
      grant_type: 'refresh_token',
      client_id: clientId,
      refresh_token: saved.refresh_token,
      scope: SCOPE,
    });
    if (!res.ok || !body.access_token) throw new Error(body.error || `http_${res.status}`);
    saveToken(file, toTokenSet(body, now, undefined, saved));
    return body.access_token;
  } catch {
    throw new NotLoggedInError('Phiên đăng nhập Microsoft đã hết hạn hoặc không làm mới được. Chạy lại: media-sync login');
  }
}
