import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeMediaIndex, formatSize } from '../plugins/innomation-dev/lib/ms/media-index.mjs';

const upd = (o) => ({ path: 'media/a.mp4', size: 1024, uploadedAt: '2026-12-20T08:00:00.000Z', uploadedBy: 'An', webUrl: 'https://sp/a', ...o });

test('formatSize kieu Viet', () => {
  assert.equal(formatSize(0), '0 B');
  assert.equal(formatSize(512), '512 B');
  assert.equal(formatSize(1536), '1,5 KB');
  assert.equal(formatSize(Math.round(120.5 * 1024 * 1024)), '120,5 MB');
  assert.equal(formatSize(3 * 1024 ** 3), '3,0 GB');
});

test('mergeMediaIndex tu file rong: tieu de, link thu muc, mot dong', () => {
  const md = mergeMediaIndex('', [upd({ size: Math.round(120.5 * 1024 * 1024) })], 'https://sp/folder', 'Customer/TATC/XGA');
  assert.match(md, /^# Danh mục file trên SharePoint\n/);
  assert.match(md, /<!-- media-sync ghi tự động, không sửa tay -->/);
  assert.match(md, /Thư mục SharePoint: \[Customer\/TATC\/XGA\]\(https:\/\/sp\/folder\)/);
  assert.match(md, /\| Đường dẫn \| Kích thước \| Ngày đẩy \| Người đẩy \| Link \|\n\|---\|---\|---\|---\|---\|\n/);
  assert.match(md, /\| media\/a\.mp4 \| 120,5 MB \| 2026-12-20 \| An \| \[mở\]\(https:\/\/sp\/a\) \|/);
  assert.ok(md.endsWith('\n'));
});

test('mergeMediaIndex giu dong cua nguoi khac, thay dong trung, sap theo path', () => {
  const first = mergeMediaIndex('', [upd({ path: 'media/z.mp4', uploadedBy: 'Binh' }), upd({ path: 'media/a.mp4' })], 'u', 'X/Y');
  const second = mergeMediaIndex(first, [upd({ path: 'media/a.mp4', size: 2048, uploadedBy: 'Chi' }), upd({ path: 'docs/b.pdf' })], 'u2', 'X/Y');
  const rows = second.split('\n').filter((l) => /^\| (media|docs)\//.test(l));
  assert.deepEqual(rows.map((r) => r.split(' | ')[0].slice(2)), ['docs/b.pdf', 'media/a.mp4', 'media/z.mp4']);
  assert.match(rows[1], /2,0 KB \| 2026-12-20 \| Chi/);
  assert.match(rows[2], /Binh/);
  assert.match(second, /\(u2\)/);
});

test('mergeMediaIndex thoat dau | trong o va giu ra dung khi doc lai', () => {
  const a = mergeMediaIndex('', [upd({ path: 'media/a|b.mp4', uploadedBy: 'X | Y' })], 'u', 'X/Y');
  assert.match(a, /\| media\/a\\\|b\.mp4 \|/);
  const b = mergeMediaIndex(a, [upd({ path: 'media/a|b.mp4', size: 4096 })], 'u', 'X/Y');
  assert.equal(b.split('\n').filter((l) => l.startsWith('| media/')).length, 1);
});

test('mergeMediaIndex bo qua dong hong, khong nem loi', () => {
  const existing = '# x\n\n| Đường dẫn | a |\n|---|---|\nlinh tinh\n| chi mot o |\n| media/k.mp4 | 1,0 KB | 2026-01-01 | Z | [mở](q) |\n';
  const md = mergeMediaIndex(existing, [upd()], 'u', 'X/Y');
  const rows = md.split('\n').filter((l) => /^\| media\//.test(l));
  assert.equal(rows.length, 2);
  assert.ok(!md.includes('linh tinh'));
});
