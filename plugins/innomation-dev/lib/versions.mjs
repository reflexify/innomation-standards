import fs from 'node:fs';
import path from 'node:path';

const LOG = 'docs/phien-ban.md';
const ROW = /^\|\s*(\d+)\s*\|/;
const MISSING = `Không thấy ${LOG}. Chạy \`innomation init --fill-missing\` để tạo.`;

function readLog(root) {
  const file = path.join(root, LOG);
  if (!fs.existsSync(file)) throw new Error(MISSING);
  return { file, text: fs.readFileSync(file, 'utf8') };
}

// Tách thành các dòng (không gồm '\n'); '\r' cuối dòng được giữ trong dòng để ghi lại nguyên vẹn.
const splitLines = (text) => text.split('\n');
const eolOf = (text) => (text.includes('\r\n') ? '\r\n' : '\n');

function tableRows(lines) {
  const rows = [];
  lines.forEach((l, i) => {
    const m = ROW.exec(l);
    if (m) rows.push({ index: i, version: Number(m[1]) });
  });
  return rows;
}

const posix = (p) => p.replace(/\\/g, '/').replace(/^\.\//, '');
const escapeCell = (s) => s.replace(/\|/g, '\\|');

function setVersionLine(text, n) {
  const eol = eolOf(text);
  const lines = text.split(/\r?\n/);
  const line = `Phiên bản: ${n}`;
  const isVer = (l) => l !== undefined && /^Phiên bản:\s*\d+\s*$/.test(l);
  let h1 = -1;
  let fence = false;
  // YAML frontmatter (--- ... ---) ở đầu file: dòng Phiên bản phải nằm sau nó, và `# ` trong YAML không phải H1.
  let start = 0;
  if (/^---\s*$/.test(lines[0] ?? '')) {
    const end = lines.findIndex((l, i) => i > 0 && /^---\s*$/.test(l));
    if (end > 0) { start = end + 1; h1 = end; }
  }
  for (let i = start; i < lines.length; i++) {
    if (/^\s{0,3}(```|~~~)/.test(lines[i])) { fence = !fence; continue; }
    if (!fence && /^# /.test(lines[i])) { h1 = i; break; }
  }
  const at = h1 + 1; // h1 = -1 => dòng 1
  if (isVer(lines[at])) lines[at] = line;
  else lines.splice(at, 0, line);
  return lines.join(eol);
}

export function bumpVersion(root, { files, description, date, listOnly = [] }) {
  const { file, text } = readLog(root);
  const lines = splitLines(text);
  const rows = tableRows(lines);
  const sep = lines.findIndex((l) => /^\|\s*:?-{3,}/.test(l));
  if (!rows.length && sep < 0) throw new Error(`${LOG} không có bảng phiên bản. Chạy \`innomation init --fill-missing\` hoặc sửa file.`);
  const rels = [...files, ...listOnly].map(posix);
  const updates = [];
  for (const rel of files.map(posix)) {
    if (!/\.md$/i.test(rel)) continue;
    const abs = path.resolve(root, rel);
    if (!fs.existsSync(abs)) throw new Error(`Không thấy file ${rel} (tính từ thư mục dự án).`);
    updates.push({ abs, rel });
  }
  const next = Math.max(0, ...rows.map((r) => r.version)) + 1;
  for (const u of updates) u.text = setVersionLine(fs.readFileSync(u.abs, 'utf8'), next);

  const cr = lines.some((l) => l.endsWith('\r')) ? '\r' : '';
  const desc = description.trim().replace(/\s*[\r\n]+\s*/g, ' ');
  const row = `| ${next} | ${date} | ${rels.map(escapeCell).join(', ')} | ${escapeCell(desc)} |  |${cr}`;
  const after = rows.length ? rows[rows.length - 1].index : sep;
  lines.splice(after + 1, 0, row);

  for (const u of updates) fs.writeFileSync(u.abs, u.text);
  fs.writeFileSync(file, lines.join('\n'));
  return next;
}

export function markProduction(root, { tag } = {}) {
  const { file, text } = readLog(root);
  const lines = splitLines(text);
  const rows = tableRows(lines);
  if (!rows.length) throw new Error(`${LOG} chưa có phiên bản nào để đánh dấu production.`);
  const latest = rows.reduce((a, b) => (b.version >= a.version ? b : a));
  for (const r of rows) {
    const label = r === latest ? (tag ? ` production (${tag}) ` : ' production ') : '  ';
    lines[r.index] = lines[r.index].replace(/^(.*(?<!\\)\|)[^|]*(\|\s*)$/, (_, a, b) => `${a}${label}${b}`);
  }
  fs.writeFileSync(file, lines.join('\n'));
  return latest.version;
}
