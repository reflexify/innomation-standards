import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createGraph, ForbiddenError, CHUNK_SIZE, SMALL_LIMIT } from '../plugins/innomation-dev/lib/ms/graph.mjs';

const B = 'https://graph.microsoft.com/v1.0';
const UP = 'https://upload.example/session/abc';
const MON = 'https://monitor.example/job/1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'msgraph-'));
const allRequests = [];
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const R = (status, body, headers = {}) => new Response(
  body === undefined ? null : JSON.stringify(body), { status, headers },
);

function setup(handler, extra = {}) {
  const calls = [];
  const sleeps = [];
  const fetch = async (url, opts = {}) => {
    const c = {
      url: String(url), method: opts.method || 'GET', headers: opts.headers || {},
      body: opts.body, len: opts.body ? opts.body.length : 0,
    };
    calls.push(c);
    allRequests.push(c);
    const siteRes = base(c);
    return siteRes || handler(c, calls);
  };
  const g = createGraph({
    fetch, getToken: async () => 'TOK', siteUrl: 'https://contoso.sharepoint.com/sites/DuAn/',
    libraryName: 'Projects', sleep: async (ms) => { sleeps.push(ms); }, ...extra,
  });
  return { g, calls, sleeps };
}

function base(c) {
  if (c.url === `${B}/sites/contoso.sharepoint.com:/sites/DuAn`) return R(200, { id: 'SITE' });
  if (c.url === `${B}/sites/SITE/drives`) return R(200, { value: [{ id: 'X', name: 'Khac' }, { id: 'D', name: 'Projects' }] });
  return null;
}

const bigFile = (mib) => {
  const p = path.join(tmp, `f${mib}-${Math.random().toString(36).slice(2)}.bin`);
  fs.writeFileSync(p, Buffer.alloc(Math.round(mib * 1024 * 1024), 7));
  return p;
};

test('hang so', () => {
  assert.equal(CHUNK_SIZE, 10485760);
  assert.equal(SMALL_LIMIT, 4194304);
});

test('encodePath ma hoa tung doan', () => {
  const { g } = setup(() => R(404, {}));
  assert.equal(g.encodePath('trao-doi/Biên bản họp #3.docx'), 'trao-doi/Bi%C3%AAn%20b%E1%BA%A3n%20h%E1%BB%8Dp%20%233.docx');
});

test('driveId: tim thu vien, cache, bo qua dau / cuoi; Authorization co mat', async () => {
  const { g, calls } = setup(() => R(404, {}));
  assert.equal(await g.driveId(), 'D');
  assert.equal(await g.driveId(), 'D');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].headers.Authorization, 'Bearer TOK');
});

test('driveId: site goc va thu vien khong co', async () => {
  const calls = [];
  const fetch = async (u) => {
    calls.push(String(u));
    if (String(u) === `${B}/sites/contoso.sharepoint.com`) return R(200, { id: 'S' });
    return R(200, { value: [] });
  };
  const g = createGraph({ fetch, getToken: async () => 't', siteUrl: 'https://contoso.sharepoint.com', libraryName: 'Thu-vien-la' });
  await assert.rejects(g.driveId(), /Thu-vien-la/);
  assert.equal(calls[0], `${B}/sites/contoso.sharepoint.com`);
});

test('upload file 3 MiB: mot PUT', async () => {
  const f = bigFile(3);
  const { g, calls } = setup((c) => R(201, { id: 'I1', webUrl: 'https://w/1' }));
  const r = await g.upload(f, 'trao-doi/Biên bản #3.docx', { size: 3 * 1024 * 1024 });
  assert.deepEqual(r, { webUrl: 'https://w/1', id: 'I1' });
  const puts = calls.filter((c) => c.method === 'PUT');
  assert.equal(puts.length, 1);
  assert.equal(puts[0].url, `${B}/drives/D/root:/trao-doi/Bi%C3%AAn%20b%E1%BA%A3n%20%233.docx:/content`);
  assert.equal(puts[0].len, 3 * 1024 * 1024);
});

test('upload file 25 MiB: 3 khuc, Content-Range dung, khong gui Authorization toi uploadUrl', async () => {
  const f = bigFile(25);
  const sessions = [];
  const { g, calls } = setup((c) => {
    if (c.url.endsWith(':/createUploadSession')) return R(200, { uploadUrl: UP, expirationDateTime: '2030-01-01T00:00:00Z' });
    if (c.url === UP && c.method === 'PUT') {
      return c.headers['Content-Range'].startsWith('bytes 20971520-')
        ? R(201, { id: 'BIG', webUrl: 'https://w/big' }) : R(202, { nextExpectedRanges: ['x-'] });
    }
    return R(500, {});
  });
  const r = await g.upload(f, 'media/a.mp4', { size: 26214400, onSession: (s) => sessions.push(s) });
  assert.deepEqual(r, { webUrl: 'https://w/big', id: 'BIG' });
  const create = calls.find((c) => c.url.endsWith(':/createUploadSession'));
  assert.equal(create.method, 'POST');
  assert.equal(JSON.parse(create.body).item['@microsoft.graph.conflictBehavior'], 'replace');
  assert.equal(create.headers.Authorization, 'Bearer TOK');
  const puts = calls.filter((c) => c.url === UP);
  assert.deepEqual(puts.map((c) => c.headers['Content-Range']), [
    'bytes 0-10485759/26214400', 'bytes 10485760-20971519/26214400', 'bytes 20971520-26214399/26214400',
  ]);
  assert.deepEqual(puts.map((c) => c.len), [10485760, 10485760, 5242880]);
  assert.ok(puts.every((c) => !('Authorization' in c.headers)));
  assert.deepEqual(sessions, [{ uploadUrl: UP, expirationDateTime: '2030-01-01T00:00:00Z' }]);
});

test('upload resume: nextExpectedRanges 10485760- chi gui khuc 2 va 3', async () => {
  const f = bigFile(25);
  const { g, calls } = setup((c) => {
    if (c.url === UP && c.method === 'GET') return R(200, { nextExpectedRanges: ['10485760-'] });
    if (c.url === UP && c.method === 'PUT') {
      return c.headers['Content-Range'].startsWith('bytes 20971520-') ? R(200, { id: 'B', webUrl: 'w' }) : R(202, {});
    }
    return R(500, {});
  });
  const r = await g.upload(f, 'media/a.mp4', { size: 26214400, resume: { uploadUrl: UP } });
  assert.equal(r.id, 'B');
  assert.ok(!calls.some((c) => c.url.endsWith('createUploadSession')));
  const get = calls.find((c) => c.method === 'GET' && c.url === UP);
  assert.ok(!('Authorization' in get.headers));
  assert.deepEqual(calls.filter((c) => c.method === 'PUT').map((c) => c.headers['Content-Range']), [
    'bytes 10485760-20971519/26214400', 'bytes 20971520-26214399/26214400',
  ]);
});

test('upload resume: dang start-end cung duoc; phien het han (404) thi tao phien moi', async () => {
  const f = bigFile(12);
  const { g, calls } = setup((c) => {
    if (c.url === UP && c.method === 'GET') return R(404, { error: { code: 'itemNotFound' } });
    if (c.url.endsWith('createUploadSession')) return R(200, { uploadUrl: 'https://upload.example/new', expirationDateTime: 'e' });
    if (c.url === 'https://upload.example/new') {
      return c.headers['Content-Range'].startsWith('bytes 10485760-') ? R(201, { id: 'N', webUrl: 'w' }) : R(202, {});
    }
    return R(500, {});
  });
  const r = await g.upload(f, 'media/b.mov', { size: 12 * 1024 * 1024, resume: { uploadUrl: UP } });
  assert.equal(r.id, 'N');
  assert.equal(calls.filter((c) => c.url === 'https://upload.example/new').length, 2);

  const h = setup((c) => {
    if (c.method === 'GET') return R(200, { nextExpectedRanges: ['10485760-12582911'] });
    return R(201, { id: 'M', webUrl: 'w' });
  });
  await h.g.upload(f, 'media/b.mov', { size: 12 * 1024 * 1024, resume: { uploadUrl: UP } });
  assert.equal(h.calls.filter((c) => c.method === 'PUT').length, 1);
});

test('ensureFolder: 409 coi nhu da co, tra ve id va webUrl cua tang sau cung', async () => {
  const { g, calls } = setup((c) => {
    if (c.method === 'POST') return R(409, { error: { code: 'nameAlreadyExists' } });
    if (c.url === `${B}/drives/D/root:/Customer/KHA/DA1/docs`) return R(200, { id: 'F', webUrl: 'https://w/docs' });
    return R(500, {});
  });
  const r = await g.ensureFolder('Customer/KHA/DA1/docs');
  assert.deepEqual(r, { id: 'F', webUrl: 'https://w/docs' });
  const posts = calls.filter((c) => c.method === 'POST');
  assert.equal(posts.length, 4);
  assert.equal(posts[0].url, `${B}/drives/D/root/children`);
  assert.equal(posts[1].url, `${B}/drives/D/root:/Customer:/children`);
  assert.equal(posts[3].url, `${B}/drives/D/root:/Customer/KHA/DA1:/children`);
  assert.deepEqual(JSON.parse(posts[0].body), { name: 'Customer', folder: {}, '@microsoft.graph.conflictBehavior': 'fail' });
});

test('ensureFolder: tao moi thi lay id tu phan hoi', async () => {
  const { g } = setup((c) => R(201, { id: 'N' + c.url.length, webUrl: 'u' }));
  const r = await g.ensureFolder('a/b');
  assert.equal(r.webUrl, 'u');
});

test('listChildren: theo nextLink, goc "" va "/"', async () => {
  const { g, calls } = setup((c) => {
    if (c.url === `${B}/drives/D/root:/trao-doi/Bi%C3%AAn:/children`) {
      return R(200, { value: [{ name: 'a', folder: {} }], '@odata.nextLink': 'https://graph.microsoft.com/v1.0/next?p=2' });
    }
    if (c.url.endsWith('next?p=2')) return R(200, { value: [{ name: 'b.pdf', file: {} }] });
    if (c.url === `${B}/drives/D/root/children`) return R(200, { value: [] });
    return R(500, {});
  });
  assert.deepEqual(await g.listChildren('trao-doi/Biên'), [{ name: 'a', folder: true }, { name: 'b.pdf', folder: false }]);
  assert.deepEqual(await g.listChildren(''), []);
  assert.deepEqual(await g.listChildren('/'), []);
  assert.ok(calls.some((c) => c.url === `${B}/drives/D/root/children`));
});

test('403 nem ForbiddenError voi loi tieng Viet', async () => {
  const { g } = setup(() => R(403, { error: { code: 'accessDenied' } }));
  await assert.rejects(g.listChildren('x'), (e) => {
    assert.ok(e instanceof ForbiddenError);
    assert.equal(e.message, 'Bạn chưa có quyền ghi vào thư viện Projects. Nhờ PM cấp quyền.');
    return true;
  });
});

test('401 bao chay lai media-sync login; loi khac co ma Graph, khong lo token', async () => {
  const a = setup(() => R(401, {}));
  await assert.rejects(a.g.listChildren('x'), /media-sync login/);
  const b = setup(() => R(400, { error: { code: 'invalidRequest', message: 'm' } }));
  await assert.rejects(b.g.listChildren('x'), (e) => /400/.test(e.message) && /invalidRequest/.test(e.message) && !/TOK/.test(e.message));
});

test('429/503 doi Retry-After roi thu lai; qua 3 lan thi bao loi', async () => {
  let n = 0;
  const a = setup((c) => {
    if (c.url.includes('/children')) { n += 1; return n === 1 ? R(429, {}, { 'Retry-After': '7' }) : n === 2 ? R(503, {}) : R(200, { value: [] }); }
    return R(500, {});
  });
  assert.deepEqual(await a.g.listChildren('x'), []);
  assert.deepEqual(a.sleeps, [7000, 5000]);

  const b = setup(() => R(504, {}));
  await assert.rejects(b.g.listChildren('x'), /504/);
  assert.equal(b.calls.filter((c) => c.url.includes('/children')).length, 4);
  assert.equal(b.sleeps.length, 3);
});

test('Retry-After lon hon 60 giay bi cat con 60 giay', async () => {
  let n = 0;
  const a = setup((c) => (c.url.includes('/children') ? (++n === 1 ? R(429, {}, { 'Retry-After': '3600' }) : R(200, { value: [] })) : R(500, {})));
  await a.g.listChildren('x');
  assert.deepEqual(a.sleeps, [60000]);
});

test('copyFolder: 202 + Location, poll khong gui Authorization den khi completed', async () => {
  let polls = 0;
  const { g, calls, sleeps } = setup((c) => {
    if (c.url === `${B}/drives/D/root:/Customer/KHA/DA1/docs`) return R(200, { id: 'SRC' });
    if (c.url === `${B}/drives/D/root:/Customer/KHA/DA1/snap`) return R(200, { id: 'PAR' });
    if (c.method === 'POST' && c.url === `${B}/drives/D/items/SRC/copy`) return R(202, undefined, { Location: MON });
    if (c.url === MON) { polls += 1; return polls < 3 ? R(202, { status: 'inProgress' }) : R(200, { status: 'completed' }); }
    return R(500, {});
  });
  await g.copyFolder('Customer/KHA/DA1/docs', 'Customer/KHA/DA1/snap', 'v1');
  const post = calls.find((c) => c.method === 'POST');
  assert.deepEqual(JSON.parse(post.body), { parentReference: { driveId: 'D', id: 'PAR' }, name: 'v1' });
  const mon = calls.filter((c) => c.url === MON);
  assert.equal(mon.length, 3);
  assert.ok(mon.every((c) => !('Authorization' in c.headers)));
  assert.deepEqual(sleeps, [2000, 2000]);
});

test('copyFolder: failed thi bao loi tieng Viet', async () => {
  const { g } = setup((c) => {
    if (c.url.includes('/root:/')) return R(200, { id: 'I' });
    if (c.method === 'POST') return R(202, undefined, { Location: MON });
    return R(200, { status: 'failed', error: { code: 'boom' } });
  });
  await assert.rejects(g.copyFolder('a', 'b', 'c'), /Sao chép thư mục thất bại/);
});

test('khong co yeu cau DELETE nao', () => {
  assert.ok(allRequests.length > 10);
  assert.ok(!allRequests.some((c) => c.method === 'DELETE'));
});
