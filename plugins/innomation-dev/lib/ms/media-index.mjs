const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];
const HEADER = '| Đường dẫn | Kích thước | Ngày đẩy | Người đẩy | Link |';
const SEP = '|---|---|---|---|---|';

export function formatSize(bytes) {
  let n = Number(bytes) || 0;
  let i = 0;
  while (n >= 1024 && i < UNITS.length - 1) { n /= 1024; i += 1; }
  return i === 0 ? `${n} B` : `${n.toFixed(1).replace('.', ',')} ${UNITS[i]}`;
}

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');
const unesc = (s) => s.replace(/\\\|/g, '|');

function parseRows(text) {
  const rows = new Map();
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('|') || !line.endsWith('|')) continue;
    const cells = line.slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim());
    if (cells.length !== 5 || !cells[0]) continue;
    if (/^[\s:-]+$/.test(cells[0]) || cells[0] === 'Đường dẫn') continue;
    rows.set(unesc(cells[0]), cells);
  }
  return rows;
}

export function mergeMediaIndex(existing, updates, folderUrl, folderLabel = 'SharePoint') {
  const rows = parseRows(existing);
  for (const u of updates) {
    rows.set(u.path, [
      esc(u.path), formatSize(u.size), String(u.uploadedAt || '').slice(0, 10), esc(u.uploadedBy),
      u.webUrl ? `[mở](${u.webUrl})` : '',
    ]);
  }
  const body = [...rows.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, c]) => `| ${c.join(' | ')} |`);
  const folder = folderUrl ? `[${folderLabel}](${folderUrl})` : folderLabel;
  return [
    '# Danh mục file trên SharePoint', '',
    '<!-- media-sync ghi tự động, không sửa tay -->',
    `Thư mục SharePoint: ${folder}`, '',
    HEADER, SEP, ...body,
  ].join('\n') + '\n';
}
