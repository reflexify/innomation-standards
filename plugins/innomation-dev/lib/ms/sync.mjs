import fs from 'node:fs';
import path from 'node:path';
import { run } from '../run.mjs';
import { loadStandard, loadProject } from '../config.mjs';
import { selectFiles } from '../scope.mjs';
import { trackedFiles } from '../scaffold.mjs';
import { NotLoggedInError, tokenPath } from './auth.mjs';
import { statePath, loadState, saveState, isChanged, sha1File } from './state.mjs';
import { mergeMediaIndex } from './media-index.mjs';

export const MEDIA_INDEX = 'docs/media.md';

function candidates(root, { runner = run, standard = loadStandard() } = {}) {
  const tracked = trackedFiles(root, { runner }).map((f) => f.path);
  return selectFiles(root, { tracked, standard }).filter((p) => p !== MEDIA_INDEX);
}

async function needsPush(root, rel, entry) {
  const stat = fs.statSync(path.join(root, rel));
  let sha1 = null;
  if (entry && entry.size === stat.size && entry.mtimeMs !== stat.mtimeMs) sha1 = await sha1File(path.join(root, rel));
  return { stat, changed: isChanged(entry, stat, () => sha1) };
}

export async function status(root, deps = {}) {
  const state = loadState(statePath(root, deps), { warn: deps.warn });
  const pending = [];
  for (const rel of candidates(root, deps)) {
    if ((await needsPush(root, rel, state[rel])).changed) pending.push(rel);
  }
  return { pending };
}

function readUploader(file = tokenPath()) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).displayName || ''; } catch { return ''; }
}

export async function push(root, deps) {
  const { graph, runner = run, now = Date.now, warn } = deps;
  const project = deps.project ?? loadProject(root);
  if (!project || !project.sharepoint) throw new Error('Repo chưa có .innomation.json hoặc thiếu trường sharepoint.');
  const base = String(project.sharepoint).replace(/^\/+|\/+$/g, '');
  const uploadedBy = deps.uploadedBy ?? readUploader(deps.tokenFile);
  const file = statePath(root, { runner });
  const state = loadState(file, { warn });
  const uploaded = [];
  const failed = [];
  const folders = new Map();
  const ensure = (p) => {
    if (!folders.has(p)) folders.set(p, graph.ensureFolder(p));
    return folders.get(p);
  };

  for (const rel of candidates(root, deps)) {
    const entry = state[rel];
    const { stat, changed } = await needsPush(root, rel, entry);
    if (!changed) continue;
    const abs = path.join(root, rel);
    const dir = path.posix.dirname(rel);
    const remoteDir = dir === '.' ? base : `${base}/${dir}`;
    try {
      await ensure(remoteDir);
      const sha1 = await sha1File(abs);
      const sess = entry?.session;
      const expired = sess?.expirationDateTime && Date.parse(sess.expirationDateTime) <= now();
      const usable = sess && sess.size === stat.size && sess.mtimeMs === stat.mtimeMs && !expired;
      if (sess && !usable) {
        delete state[rel].session;
        saveState(file, state);
      }
      const result = await graph.upload(abs, `${base}/${rel}`, {
        size: stat.size,
        resume: usable ? sess : undefined,
        onSession: async (session) => {
          state[rel] = { ...(state[rel] || {}), session: { ...session, size: stat.size, mtimeMs: stat.mtimeMs } };
          saveState(file, state);
        },
      });
      state[rel] = {
        size: stat.size, mtimeMs: stat.mtimeMs, sha1, webUrl: result?.webUrl,
        uploadedAt: new Date(now()).toISOString(), uploadedBy,
      };
      saveState(file, state);
      uploaded.push(rel);
    } catch (e) {
      if (e instanceof NotLoggedInError) throw e;
      failed.push({ path: rel, error: e.message });
    }
  }

  if (uploaded.length) {
    const folder = await ensure(base);
    const index = path.join(root, MEDIA_INDEX);
    let existing = '';
    try { existing = fs.readFileSync(index, 'utf8'); } catch { /* chưa có */ }
    const updates = uploaded.map((p) => ({ path: p, ...state[p] }));
    fs.mkdirSync(path.dirname(index), { recursive: true });
    fs.writeFileSync(index, mergeMediaIndex(existing, updates, folder?.webUrl ?? '', base));
  }
  return { uploaded, failed };
}
