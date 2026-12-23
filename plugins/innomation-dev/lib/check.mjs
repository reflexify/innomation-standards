import fs from 'node:fs';
import path from 'node:path';
import { run } from './run.mjs';
import { loadStandard, loadProject } from './config.mjs';
import { BLOCK_BEGIN, BLOCK_END } from './claude-md.mjs';
import { hooksDir, hooksPathOverride, hooksPathWarning } from './hooks.mjs';
import { STANDARD_DIRS, standardIgnoreLines, trackedFiles } from './scaffold.mjs';

export const MIN_GIT = [2, 56, 1];
export const MAX_PATH_OK = 60;
export const pathWarning = (root) =>
  `Đường dẫn dự án dài ${root.length} ký tự (nên dưới ${MAX_PATH_OK}); đường dẫn dài làm bd dolt push/pull lỗi trên Windows. Dời về C:\\Projects\\<khach-hang>\\<du-an>.`;

export function gitVersionOk(text) {
  const m = /git version (\d+)\.(\d+)\.(\d+)/.exec(text || '');
  if (!m) return false;
  const v = [Number(m[1]), Number(m[2]), Number(m[3])];
  for (let i = 0; i < 3; i++) {
    if (v[i] !== MIN_GIT[i]) return v[i] > MIN_GIT[i];
  }
  return true;
}

const read = (root, rel) => {
  try { return fs.readFileSync(path.join(root, rel), 'utf8'); } catch { return null; }
};

export function checkProject(root, { runner = run } = {}) {
  const standard = loadStandard();
  const items = [];
  const add = (id, ok, detail) => items.push({ id, ok, detail });
  const fileItem = (id, rel) => add(id, fs.existsSync(path.join(root, rel)), fs.existsSync(path.join(root, rel)) ? `Có ${rel}` : `Thiếu ${rel}`);

  const missingDirs = STANDARD_DIRS.filter((d) => !fs.existsSync(path.join(root, d)));
  add('thu-muc', missingDirs.length === 0, missingDirs.length ? `Thiếu thư mục: ${missingDirs.join(', ')}` : 'Đủ bốn thư mục chuẩn');

  const claude = read(root, 'CLAUDE.md');
  const hasBlock = claude !== null && claude.includes(BLOCK_BEGIN) && claude.includes(BLOCK_END);
  add('claude-md', hasBlock, hasBlock ? 'CLAUDE.md có khối chuẩn' : 'CLAUDE.md thiếu khối chuẩn Innomation');

  const gi = read(root, '.gitignore');
  const have = new Set((gi ?? '').split(/\r?\n/).map((l) => l.trimEnd()));
  const missingLines = standardIgnoreLines(standard).filter((l) => !have.has(l));
  add('gitignore', missingLines.length === 0, missingLines.length ? `.gitignore thiếu: ${missingLines.join(' ')}` : '.gitignore đủ dòng chuẩn');

  let project = null;
  let projectErr = '';
  try { project = loadProject(root); } catch (e) { projectErr = ` (${e.message})`; }
  const keys = ['khachHang', 'duAn', 'loai', 'sharepoint', 'haTang'];
  const missingKeys = project ? keys.filter((k) => !(k in project)) : keys;
  add('innomation-json', project !== null && missingKeys.length === 0,
    project === null ? `Thiếu hoặc hỏng .innomation.json${projectErr}` : missingKeys.length ? `.innomation.json thiếu khoá: ${missingKeys.join(', ')}` : '.innomation.json hợp lệ');

  fileItem('phien-ban', 'docs/phien-ban.md');
  fileItem('media-md', 'docs/media.md');
  fileItem('dich-vu', 'infra/dich-vu.md');

  if (project && Array.isArray(project.haTang) && project.haTang.length > 0) fileItem('codeowners', '.github/CODEOWNERS');
  else add('codeowners', true, 'Chưa khai người hạ tầng, không cần CODEOWNERS');

  const hdir = hooksDir(root, { runner });
  const readAbs = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const badHooks = ['pre-commit', 'pre-push'].filter((h) => !readAbs(path.join(hdir, h)).includes('# innomation-hook'));
  add('git-hook', badHooks.length === 0, badHooks.length ? `Chưa cài git hook: ${badHooks.join(', ')}` : 'Đã cài pre-commit và pre-push');
  const override = hooksPathOverride(root, { runner });
  if (override) add('git-hooks-path', false, hooksPathWarning(override));

  add('duong-dan', root.length <= MAX_PATH_OK, root.length <= MAX_PATH_OK ? `Đường dẫn dự án ${root.length} ký tự` : pathWarning(root));

  const beads = fs.existsSync(path.join(root, '.beads'));
  add('beads', beads, beads ? 'Có .beads/' : 'Chưa chạy bd init (thiếu .beads/)');

  const limit = standard.gioiHanMB * 1024 * 1024;
  const big = trackedFiles(root, { runner }).filter((f) => f.size > limit);
  add('file-lon-trong-git', big.length === 0,
    big.length ? `File trên ${standard.gioiHanMB} MB đang nằm trong git: ${big.map((f) => `${f.path} (${(f.size / 1048576).toFixed(1)} MB)`).join(', ')}` : `Không có file nào trên ${standard.gioiHanMB} MB trong git`);

  const gv = runner('git', ['--version'], { cwd: root });
  const gvOk = gv.code === 0 && gitVersionOk(gv.stdout);
  add('git-version', gvOk, gvOk ? (gv.stdout || '').trim() : `Git quá cũ hoặc không có (${(gv.stdout || '').trim() || 'không chạy được'}). Cập nhật Git for Windows lên 2.56.1 trở lên, nếu không beads không đồng bộ được qua GitHub.`);

  return { ok: items.every((i) => i.ok), items };
}
