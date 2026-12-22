import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadStandard } from '../plugins/innomation-dev/lib/config.mjs';

const P = (rel) => fileURLToPath(new URL(`../plugins/innomation-dev/${rel}`, import.meta.url));
const read = (rel) => readFileSync(P(rel), 'utf8');
const std = loadStandard();

test('templates/gitignore has folders and all 20 extensions in order', () => {
  const lines = read('templates/gitignore').split(/\r?\n/).map((l) => l.trim());
  assert.ok(lines.includes('trao-doi/'));
  assert.ok(lines.includes('media/'));
  const ext = lines.filter((l) => l.startsWith('*.')).map((l) => l.slice(2));
  assert.equal(ext.length, 20);
  assert.deepEqual(ext, std.duoiFile);
  assert.deepEqual(ext, 'mp4 mov avi mkv png jpg jpeg gif webp heic docx doc xlsx xls pptx ppt pdf zip rar 7z'.split(' '));
});

test('core.md mentions four folders and all 11 labels', () => {
  const core = read('core.md');
  for (const d of ['docs/', 'trao-doi/', 'infra/', 'media/']) assert.ok(core.includes(d), d);
  assert.equal(std.nhan.length, 11);
  for (const n of std.nhan) assert.ok(core.includes(n.name), n.name);
  assert.ok(core.includes('type::') && core.includes('priority::') && core.includes('status::'));
});

test('claude-chuan.md mentions skills and core.md, 10-15 lines', () => {
  const t = read('templates/claude-chuan.md');
  for (const w of ['task-tracking', 'project-docs', 'core.md']) assert.ok(t.includes(w), w);
  const n = t.trim().split('\n').length;
  assert.ok(n >= 10 && n <= 15, `lines ${n}`);
});

test('phien-ban.md and media.md exact headers', () => {
  assert.equal(read('templates/phien-ban.md'),
    '# Sổ phiên bản tài liệu\n\n| Phiên bản | Ngày | File đổi | Mô tả | Production |\n|---|---|---|---|---|\n| 1 | {{NGAY}} | (khởi tạo) | Bắt đầu theo chuẩn |  |\n');
  assert.equal(read('templates/media.md'),
    '# Danh mục file trên SharePoint\n\n<!-- media-sync ghi tự động, không sửa tay -->\nThư mục SharePoint: (chưa đẩy lần nào)\n\n| Đường dẫn | Kích thước | Ngày đẩy | Người đẩy | Link |\n|---|---|---|---|---|\n');
});

test('CODEOWNERS, README and dich-vu templates', () => {
  assert.ok(read('templates/CODEOWNERS').split('\n').includes('/infra/ {{HA_TANG}}'));
  const r = read('templates/README.md');
  for (const p of ['{{DU_AN}}', '{{KHACH_HANG}}', '{{SHAREPOINT}}', '{{HA_TANG}}']) assert.ok(r.includes(p), p);
  const d = read('templates/dich-vu.md');
  for (const f of ['Mô tả', 'Protocol', 'Port', 'Domain', 'Gọi vào từ', 'Gọi ra', 'Phụ thuộc', 'Chi tiết']) assert.ok(d.includes(f), f);
});
