import fs from 'node:fs';

export const BASE = 'https://graph.microsoft.com/v1.0';
export const CHUNK_SIZE = 10485760; // 10 MiB, bội của 320 KiB
export const SMALL_LIMIT = 4194304; // 4 MiB
const MAX_RETRIES = 3;
const DEFAULT_RETRY_SECONDS = 5;
const MAX_RETRY_SECONDS = 60;
const COPY_POLL_MS = 2000;
const COPY_MAX_POLLS = 150;
const RETRY_STATUS = new Set([429, 503, 504]);
const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class ForbiddenError extends Error {
  constructor(libraryName) {
    super(`Bạn chưa có quyền ghi vào thư viện ${libraryName}. Nhờ PM cấp quyền.`);
    this.name = 'ForbiddenError';
  }
}

const trimSlashes = (p) => String(p || '').replace(/^\/+|\/+$/g, '');

export function encodePath(p) {
  return String(p).split('/').map(encodeURIComponent).join('/');
}

async function readJson(res) {
  try { return (await res.json()) || {}; } catch { return {}; }
}

export function createGraph({
  fetch, getToken, siteUrl, libraryName, sleep = defaultSleep,
}) {
  let drive = null;

  // auth=false cho uploadUrl và URL theo dõi sao chép (đã tự xác thực, không gửi token)
  async function send(url, { method = 'GET', headers = {}, body, auth = true, allow = [] } = {}) {
    for (let attempt = 0; ; attempt += 1) {
      const h = { ...headers };
      if (auth) h.Authorization = `Bearer ${await getToken()}`;
      const res = await fetch(url, { method, headers: h, body });
      if (res.ok || allow.includes(res.status)) return res;
      if (res.status === 401) throw new Error('Microsoft từ chối token. Chạy lại: media-sync login');
      if (res.status === 403) throw new ForbiddenError(libraryName);
      const data = await readJson(res);
      const code = (data.error && data.error.code) || 'khongRoMa';
      if (RETRY_STATUS.has(res.status)) {
        if (attempt >= MAX_RETRIES) {
          throw new Error(`Microsoft Graph vẫn báo bận sau ${MAX_RETRIES} lần thử lại (mã ${res.status}, ${code}). Thử lại sau ít phút.`);
        }
        const secs = Number(res.headers.get('Retry-After'));
        await sleep(Math.min(Number.isFinite(secs) && secs > 0 ? secs : DEFAULT_RETRY_SECONDS, MAX_RETRY_SECONDS) * 1000);
        continue;
      }
      throw new Error(`Microsoft Graph trả lỗi ${res.status} (${code}).`);
    }
  }

  const api = (p, opts) => send(`${BASE}${p}`, opts);

  async function driveId() {
    if (drive) return drive;
    const u = new URL(siteUrl);
    const sitePath = trimSlashes(u.pathname);
    const siteRes = await api(`/sites/${u.hostname}${sitePath ? `:/${sitePath}` : ''}`);
    const site = await readJson(siteRes);
    const drivesRes = await api(`/sites/${site.id}/drives`);
    const drives = (await readJson(drivesRes)).value || [];
    const found = drives.find((d) => d.name === libraryName);
    if (!found) throw new Error(`Không tìm thấy thư viện "${libraryName}" trên site ${siteUrl}. Kiểm tra lại tên thư viện với PM.`);
    drive = found.id;
    return drive;
  }

  const itemUrl = async (p) => `/drives/${await driveId()}/root:/${encodePath(trimSlashes(p))}`;

  async function ensureFolder(folderPath) {
    const d = await driveId();
    const segs = trimSlashes(folderPath).split('/').filter(Boolean);
    let last = null;
    for (let i = 0; i < segs.length; i += 1) {
      const parent = segs.slice(0, i).join('/');
      const url = parent ? `/drives/${d}/root:/${encodePath(parent)}:/children` : `/drives/${d}/root/children`;
      const res = await api(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: segs[i], folder: {}, '@microsoft.graph.conflictBehavior': 'fail' }),
        allow: [409],
      });
      if (res.status === 409) {
        if (i === segs.length - 1) {
          const got = await api(await itemUrl(segs.join('/')));
          last = await readJson(got);
        }
      } else {
        last = await readJson(res);
      }
    }
    return last ? { id: last.id, webUrl: last.webUrl } : null;
  }

  async function listChildren(p) {
    const d = await driveId();
    const clean = trimSlashes(p);
    let url = `${BASE}${clean ? `/drives/${d}/root:/${encodePath(clean)}:/children` : `/drives/${d}/root/children`}`;
    const out = [];
    while (url) {
      const data = await readJson(await send(url));
      for (const it of data.value || []) out.push({ name: it.name, folder: Boolean(it.folder) });
      url = data['@odata.nextLink'] || null;
    }
    return out;
  }

  function parseNextStart(ranges) {
    const first = Array.isArray(ranges) ? ranges[0] : null;
    if (!first) return null;
    const start = Number(String(first).split('-')[0]);
    return Number.isFinite(start) ? start : null;
  }

  async function newSession(remotePath, onSession) {
    const res = await api(`${await itemUrl(remotePath)}:/createUploadSession`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'replace' } }),
    });
    const s = await readJson(res);
    if (onSession) await onSession({ uploadUrl: s.uploadUrl, expirationDateTime: s.expirationDateTime });
    return { uploadUrl: s.uploadUrl, start: 0 };
  }

  async function upload(localPath, remotePath, { size, resume, onSession } = {}) {
    const total = size ?? fs.statSync(localPath).size;
    if (total <= SMALL_LIMIT) {
      const body = await fs.promises.readFile(localPath);
      const res = await api(`${await itemUrl(remotePath)}:/content`, {
        method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body,
      });
      const it = await readJson(res);
      return { webUrl: it.webUrl, id: it.id };
    }

    let session = null;
    if (resume && resume.uploadUrl) {
      const res = await send(resume.uploadUrl, { auth: false, allow: [404, 410] });
      if (res.ok) {
        const start = parseNextStart((await readJson(res)).nextExpectedRanges);
        if (start !== null) session = { uploadUrl: resume.uploadUrl, start };
      }
    }
    if (!session) session = await newSession(remotePath, onSession);

    const fh = await fs.promises.open(localPath, 'r');
    try {
      let offset = session.start;
      for (;;) {
        const len = Math.min(CHUNK_SIZE, total - offset);
        const buf = Buffer.alloc(len);
        const { bytesRead } = await fh.read(buf, 0, len, offset);
        if (bytesRead !== len) throw new Error(`Không đọc đủ dữ liệu từ file ${localPath} (file đổi khi đang tải?).`);
        const res = await send(session.uploadUrl, {
          method: 'PUT',
          auth: false,
          headers: {
            'Content-Length': String(len),
            'Content-Range': `bytes ${offset}-${offset + len - 1}/${total}`,
          },
          body: buf,
        });
        offset += len;
        if (offset >= total) {
          const it = await readJson(res);
          return { webUrl: it.webUrl, id: it.id };
        }
      }
    } finally {
      await fh.close();
    }
  }

  async function copyFolder(fromPath, toParentPath, newName) {
    const d = await driveId();
    const src = await readJson(await api(await itemUrl(fromPath)));
    const parent = await readJson(await api(await itemUrl(toParentPath)));
    const res = await api(`/drives/${d}/items/${src.id}/copy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentReference: { driveId: d, id: parent.id }, name: newName }),
    });
    const monitor = res.headers.get('Location');
    if (!monitor) throw new Error('Microsoft không trả địa chỉ theo dõi việc sao chép thư mục.');
    for (let i = 0; i < COPY_MAX_POLLS; i += 1) {
      const st = await readJson(await send(monitor, { auth: false }));
      if (st.status === 'completed') return;
      if (st.status === 'failed') {
        const code = (st.error && st.error.code) || 'khongRoMa';
        throw new Error(`Sao chép thư mục thất bại (${code}).`);
      }
      await sleep(COPY_POLL_MS);
    }
    throw new Error('Sao chép thư mục quá lâu, dừng chờ. Kiểm tra lại trên SharePoint.');
  }

  return { driveId, encodePath, ensureFolder, listChildren, upload, copyFolder };
}
