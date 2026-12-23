import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  tokenPath, deviceCodeLogin, browserLogin, getAccessToken, NotLoggedInError,
} from '../plugins/innomation-dev/lib/ms/auth.mjs';

const T = 'tenant-1';
const C = 'client-1';
const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'msauth-')), 'sub', 'token.json');
const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

// fetch giả: route theo URL, ghi lại lời gọi
function fakeFetch({ tokenReplies, devicecode, me } = {}) {
  const calls = [];
  const replies = [...(tokenReplies || [])];
  const f = async (url, opts = {}) => {
    const body = opts.body ? Object.fromEntries(new URLSearchParams(String(opts.body))) : {};
    calls.push({ url: String(url), opts, body });
    if (String(url).endsWith('/devicecode')) return devicecode || json(200, {
      device_code: 'DC', user_code: 'UC', verification_uri: 'https://x/devicelogin',
      message: 'Mở trang X và nhập mã UC', interval: 5, expires_in: 900,
    });
    if (String(url).endsWith('/oauth2/v2.0/token')) return replies.shift();
    if (String(url).endsWith('/v1.0/me')) return me || json(200, { displayName: 'Nguyễn Văn A' });
    throw new Error('url la: ' + url);
  };
  f.calls = calls;
  return f;
}
const ok = (extra = {}) => json(200, {
  access_token: 'AT', refresh_token: 'RT', expires_in: 3600, scope: 'S', ...extra,
});

test('tokenPath win32 nam duoi APPDATA, khong nam duoi repo', () => {
  const p = tokenPath({ APPDATA: 'C:\\Users\\dev\\AppData\\Roaming' }, 'win32');
  assert.ok(p.startsWith('C:\\Users\\dev\\AppData\\Roaming'));
  assert.ok(p.endsWith('innomation\\media-sync\\token.json'));
  assert.ok(!p.startsWith(process.cwd()));
});

test('tokenPath ngoai Windows la ~/.config/innomation/media-sync/token.json', () => {
  const p = tokenPath({ HOME: '/home/dev' }, 'linux');
  assert.equal(p, '/home/dev/.config/innomation/media-sync/token.json');
});

test('deviceCodeLogin: hai lan authorization_pending roi ra token, ghi file kem displayName', async () => {
  const file = tmpFile();
  const printed = [];
  const sleeps = [];
  const fetch = fakeFetch({ tokenReplies: [
    json(400, { error: 'authorization_pending' }),
    json(400, { error: 'authorization_pending' }),
    ok(),
  ] });
  const ts = await deviceCodeLogin({
    fetch, tenantId: T, clientId: C, tokenPath: file, now: () => 1000,
    print: (s) => printed.push(s), sleep: async (ms) => sleeps.push(ms),
  });
  assert.deepEqual(printed, ['Mở trang X và nhập mã UC']);
  assert.deepEqual(sleeps, [5000, 5000, 5000]);
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(saved.access_token, 'AT');
  assert.equal(saved.refresh_token, 'RT');
  assert.equal(saved.expires_at, 1000 + 3600 * 1000);
  assert.equal(saved.displayName, 'Nguyễn Văn A');
  assert.equal(saved.scope, 'S');
  assert.equal(ts.displayName, 'Nguyễn Văn A');
  const poll = fetch.calls.filter((c) => c.url.endsWith('/token'))[0];
  assert.equal(poll.body.grant_type, 'urn:ietf:params:oauth:grant-type:device_code');
  assert.equal(poll.body.device_code, 'DC');
  assert.equal(poll.body.client_id, C);
  assert.match(poll.opts.headers['Content-Type'], /x-www-form-urlencoded/);
  const dc = fetch.calls[0];
  assert.ok(dc.url.startsWith(`https://login.microsoftonline.com/${T}/oauth2/v2.0/devicecode`));
  assert.equal(dc.body.scope, 'https://graph.microsoft.com/Sites.ReadWrite.All offline_access User.Read');
  const me = fetch.calls.find((c) => c.url.endsWith('/v1.0/me'));
  assert.equal(me.opts.headers.Authorization, 'Bearer AT');
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
});

test('deviceCodeLogin: slow_down cong them 5 giay', async () => {
  const sleeps = [];
  const fetch = fakeFetch({ tokenReplies: [json(400, { error: 'slow_down' }), json(400, { error: 'authorization_pending' }), ok()] });
  await deviceCodeLogin({ fetch, tenantId: T, clientId: C, tokenPath: tmpFile(), print() {}, sleep: async (ms) => sleeps.push(ms) });
  assert.deepEqual(sleeps, [5000, 10000, 10000]);
});

test('deviceCodeLogin: AADSTS53003 goi y --browser', async () => {
  const fetch = fakeFetch({ devicecode: json(400, { error: 'invalid_request', error_description: 'AADSTS53003: Blocked by Conditional Access' }) });
  await assert.rejects(
    deviceCodeLogin({ fetch, tenantId: T, clientId: C, tokenPath: tmpFile(), print() {}, sleep: async () => {} }),
    /Tổ chức đang chặn đăng nhập bằng mã thiết bị\. Chạy: media-sync login --browser/,
  );
});

test('deviceCodeLogin: AADSTS50199 cung goi y --browser', async () => {
  const fetch = fakeFetch({ devicecode: json(400, { error: 'x', error_description: 'AADSTS50199: ...' }) });
  await assert.rejects(
    deviceCodeLogin({ fetch, tenantId: T, clientId: C, tokenPath: tmpFile(), print() {}, sleep: async () => {} }),
    /login --browser/,
  );
});

test('deviceCodeLogin: expired_token va access_denied bao tieng Viet', async () => {
  const run = (err) => deviceCodeLogin({
    fetch: fakeFetch({ tokenReplies: [json(400, { error: err })] }),
    tenantId: T, clientId: C, tokenPath: tmpFile(), print() {}, sleep: async () => {},
  });
  await assert.rejects(run('expired_token'), /Mã đăng nhập đã hết hạn\. Chạy lại: media-sync login/);
  await assert.rejects(run('access_denied'), /đã từ chối/);
});

test('deviceCodeLogin: loi khac co ma error, khong lo token', async () => {
  const fetch = fakeFetch({ devicecode: json(500, { error: 'server_error' }) });
  await assert.rejects(
    deviceCodeLogin({ fetch, tenantId: T, clientId: C, tokenPath: tmpFile(), print() {}, sleep: async () => {} }),
    (e) => /server_error/.test(e.message) && !/DC|AT/.test(e.message.replace(/server_error/, '')),
  );
});

test('thieu tenantId/clientId: loi tieng Viet chi toi chuan.json va huong-dan-pm.md', async () => {
  const pat = /config\/chuan\.json.*docs\/huong-dan-pm\.md/s;
  await assert.rejects(deviceCodeLogin({ fetch: fakeFetch(), tenantId: '', clientId: C }), pat);
  await assert.rejects(browserLogin({ fetch: fakeFetch(), tenantId: T, clientId: '' }), pat);
  await assert.rejects(getAccessToken({ fetch: fakeFetch(), tenantId: '', clientId: '' }), pat);
});

function seedToken(file, expiresAt) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({
    access_token: 'OLD', refresh_token: 'RT0', expires_at: expiresAt, scope: 'S', displayName: 'A',
  }));
}

test('getAccessToken: lam moi khi con 4 phut, giu displayName', async () => {
  const file = tmpFile();
  const now = 10_000_000;
  seedToken(file, now + 4 * 60 * 1000);
  const fetch = fakeFetch({ tokenReplies: [ok({ access_token: 'NEW', refresh_token: 'RT1' })] });
  const at = await getAccessToken({ fetch, tenantId: T, clientId: C, tokenPath: file, now: () => now });
  assert.equal(at, 'NEW');
  assert.equal(fetch.calls[0].body.grant_type, 'refresh_token');
  assert.equal(fetch.calls[0].body.refresh_token, 'RT0');
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(saved.refresh_token, 'RT1');
  assert.equal(saved.displayName, 'A');
  assert.equal(saved.expires_at, now + 3600 * 1000);
});

test('getAccessToken: khong lam moi khi con 10 phut', async () => {
  const file = tmpFile();
  const now = 10_000_000;
  seedToken(file, now + 10 * 60 * 1000);
  const fetch = fakeFetch();
  const at = await getAccessToken({ fetch, tenantId: T, clientId: C, tokenPath: file, now: () => now });
  assert.equal(at, 'OLD');
  assert.equal(fetch.calls.length, 0);
});

test('getAccessToken: lam moi that bai thi NotLoggedInError', async () => {
  const file = tmpFile();
  seedToken(file, 0);
  const fetch = fakeFetch({ tokenReplies: [json(400, { error: 'invalid_grant', error_description: 'AADSTS70000' })] });
  await assert.rejects(
    getAccessToken({ fetch, tenantId: T, clientId: C, tokenPath: file, now: () => 5 }),
    (e) => e instanceof NotLoggedInError && e.name === 'NotLoggedInError' && /Chạy lại: media-sync login/.test(e.message),
  );
});

test('getAccessToken: mat mang khi lam moi cung la NotLoggedInError; thieu file token cung vay', async () => {
  const file = tmpFile();
  seedToken(file, 0);
  const boom = async () => { throw new Error('ECONNRESET'); };
  await assert.rejects(getAccessToken({ fetch: boom, tenantId: T, clientId: C, tokenPath: file, now: () => 5 }), NotLoggedInError);
  await assert.rejects(getAccessToken({ fetch: boom, tenantId: T, clientId: C, tokenPath: tmpFile() }), NotLoggedInError);
});

function fakeListen(reply) {
  const state = { closed: false };
  const listen = async () => ({
    port: 54321,
    waitForCode: async () => (typeof reply === 'function' ? reply(state) : reply),
    close() { state.closed = true; },
  });
  return { listen, state };
}

test('browserLogin: PKCE S256, verifier khop challenge, redirect localhost', async () => {
  const file = tmpFile();
  let opened;
  const { listen, state } = fakeListen(() => ({ code: 'CODE', state: new URL(opened).searchParams.get('state') }));
  const fetch = fakeFetch({ tokenReplies: [ok()] });
  const ts = await browserLogin({
    fetch, tenantId: T, clientId: C, tokenPath: file, now: () => 0,
    openUrl: async (u) => { opened = u; }, listen,
  });
  const u = new URL(opened);
  assert.equal(u.origin + u.pathname, `https://login.microsoftonline.com/${T}/oauth2/v2.0/authorize`);
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(u.searchParams.get('redirect_uri'), 'http://localhost:54321');
  assert.equal(u.searchParams.get('response_type'), 'code');
  assert.equal(u.searchParams.get('client_id'), C);
  const ex = fetch.calls.find((c) => c.url.endsWith('/token'));
  assert.equal(ex.body.grant_type, 'authorization_code');
  assert.equal(ex.body.code, 'CODE');
  assert.equal(ex.body.redirect_uri, 'http://localhost:54321');
  const challenge = crypto.createHash('sha256').update(ex.body.code_verifier).digest('base64url');
  assert.equal(challenge, u.searchParams.get('code_challenge'));
  assert.equal(ts.displayName, 'Nguyễn Văn A');
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).access_token, 'AT');
  assert.equal(state.closed, true);
});

test('browserLogin: state lech thi loi, khong doi code lay token, van dong may chu', async () => {
  const { listen, state } = fakeListen({ code: 'CODE', state: 'SAI' });
  const fetch = fakeFetch({ tokenReplies: [ok()] });
  await assert.rejects(
    browserLogin({ fetch, tenantId: T, clientId: C, tokenPath: tmpFile(), openUrl: async () => {}, listen }),
    /state/,
  );
  assert.equal(fetch.calls.length, 0);
  assert.equal(state.closed, true);
});

test('browserLogin: in link dang nhap qua print de du phong', async () => {
  let opened;
  const printed = [];
  const { listen } = fakeListen(() => ({ code: 'CODE', state: new URL(opened).searchParams.get('state') }));
  await browserLogin({
    fetch: fakeFetch({ tokenReplies: [ok()] }), tenantId: T, clientId: C, tokenPath: tmpFile(),
    openUrl: async (u) => { opened = u; }, listen, print: (m) => printed.push(m),
  });
  assert.ok(printed.some((m) => m.includes('Nếu trình duyệt không tự mở, mở link sau:') && m.includes(opened)));
});

test('defaultListen: nhan code qua ca localhost lan 127.0.0.1 (dual-stack)', async () => {
  const { defaultListen } = await import('../plugins/innomation-dev/lib/ms/auth.mjs');
  const s = await defaultListen();
  try {
    const p = s.waitForCode();
    const res = await globalThis.fetch(`http://localhost:${s.port}/?code=C1&state=S1`);
    assert.equal(res.status, 200);
    assert.deepEqual(await p, { code: 'C1', state: 'S1' });
    const res2 = await globalThis.fetch(`http://127.0.0.1:${s.port}/`);
    assert.equal(res2.status, 404);
  } finally { s.close(); }
});
