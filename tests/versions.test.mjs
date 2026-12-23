import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bumpVersion, markProduction } from '../plugins/innomation-dev/lib/versions.mjs';
import { COMMANDS } from '../plugins/innomation-dev/bin/innomation.mjs';

const SEED = `# Sổ phiên bản tài liệu

| Phiên bản | Ngày | File đổi | Mô tả | Production |
|---|---|---|---|---|
| 1 | 2026-12-18 | (khởi tạo) | Bắt đầu theo chuẩn |  |
`;

function mkRoot(seed = SEED) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ver-'));
  fs.mkdirSync(path.join(root, 'docs'));
  if (seed !== null) fs.writeFileSync(path.join(root, 'docs', 'phien-ban.md'), seed);
  return root;
}
const read = (root, f) => fs.readFileSync(path.join(root, f), 'utf8');
const write = (root, f, s) => fs.writeFileSync(path.join(root, f), s);

test('bumpVersion them dong 2, dat Phien ban o dong 2 cua .md, khong dung .docx', () => {
  const root = mkRoot();
  write(root, 'docs/a.md', '# Tiêu đề\n\nNội dung\n');
  fs.writeFileSync(path.join(root, 'docs/b.docx'), Buffer.from([1, 2, 3]));
  const n = bumpVersion(root, { files: ['docs/a.md', 'docs/b.docx'], description: 'Sửa', date: '2026-12-19' });
  assert.equal(n, 2);
  assert.ok(read(root, 'docs/phien-ban.md').includes('| 2 | 2026-12-19 | docs/a.md, docs/b.docx | Sửa |  |\n'));
  assert.equal(read(root, 'docs/a.md'), '# Tiêu đề\nPhiên bản: 2\n\nNội dung\n');
  assert.deepEqual([...fs.readFileSync(path.join(root, 'docs/b.docx'))], [1, 2, 3]);
});

test('bumpVersion lan hai thay dong Phien ban, khong them dong moi', () => {
  const root = mkRoot();
  write(root, 'a.md', '# T\n\nx\n');
  bumpVersion(root, { files: ['a.md'], description: 'm1', date: '2026-12-19' });
  const n = bumpVersion(root, { files: ['a.md'], description: 'm2', date: '2026-12-20' });
  assert.equal(n, 3);
  assert.equal(read(root, 'a.md'), '# T\nPhiên bản: 3\n\nx\n');
});

test('.md khong co tieu de: dat o dong 1, thay neu dong 1 da la Phien ban', () => {
  const root = mkRoot();
  write(root, 'a.md', 'chỉ có chữ\n');
  bumpVersion(root, { files: ['a.md'], description: 'm', date: '2026-12-19' });
  assert.equal(read(root, 'a.md'), 'Phiên bản: 2\nchỉ có chữ\n');
  bumpVersion(root, { files: ['a.md'], description: 'm', date: '2026-12-19' });
  assert.equal(read(root, 'a.md'), 'Phiên bản: 3\nchỉ có chữ\n');
});

test('tieu de # dau tien: bo qua ## va # trong khoi code', () => {
  const root = mkRoot();
  write(root, 'a.md', '## Phụ\n```\n# not heading\n```\n# Chính\ntext\n');
  bumpVersion(root, { files: ['a.md'], description: 'm', date: '2026-12-19' });
  assert.equal(read(root, 'a.md'), '## Phụ\n```\n# not heading\n```\n# Chính\nPhiên bản: 2\ntext\n');
});

test('CRLF duoc giu nguyen', () => {
  const root = mkRoot();
  write(root, 'a.md', '# T\r\nx\r\n');
  bumpVersion(root, { files: ['a.md'], description: 'm', date: '2026-12-19' });
  assert.equal(read(root, 'a.md'), '# T\r\nPhiên bản: 2\r\nx\r\n');
});

test('thoat | va gop xuong dong trong mo ta, thoat | trong ten file', () => {
  const root = mkRoot();
  bumpVersion(root, { files: ['a|b.docx'], description: 'x | y\nz\r\nw', date: '2026-12-19' });
  const t = read(root, 'docs/phien-ban.md');
  assert.ok(t.includes('| 2 | 2026-12-19 | a\\|b.docx | x \\| y z w |  |\n'));
});

test('so moi = max + 1, khong phai so dong', () => {
  const root = mkRoot(SEED.replace('| 1 |', '| 7 |'));
  assert.equal(bumpVersion(root, { files: ['x.docx'], description: 'm', date: 'd' }), 8);
});

test('duong dan Windows doi thanh POSIX', () => {
  const root = mkRoot();
  fs.mkdirSync(path.join(root, 'docs/sub'));
  write(root, 'docs/sub/a.md', '# T\n');
  bumpVersion(root, { files: ['docs\\sub\\a.md'], description: 'm', date: 'd' });
  assert.ok(read(root, 'docs/phien-ban.md').includes('| docs/sub/a.md |'));
});

test('thieu docs/phien-ban.md: loi tieng Viet', () => {
  const root = mkRoot(null);
  assert.throws(() => bumpVersion(root, { files: ['a.docx'], description: 'm', date: 'd' }), /innomation init --fill-missing/);
  assert.throws(() => markProduction(root, {}), /innomation init --fill-missing/);
});

test('file .md khong ton tai: loi truoc khi sua gi', () => {
  const root = mkRoot();
  write(root, 'a.md', '# T\n');
  assert.throws(() => bumpVersion(root, { files: ['a.md', 'nope.md'], description: 'm', date: 'd' }), /nope\.md/);
  assert.equal(read(root, 'a.md'), '# T\n');
  assert.equal(read(root, 'docs/phien-ban.md'), SEED);
});

test('markProduction chi dong moi nhat co production (tag), dong khac bi xoa', () => {
  const root = mkRoot();
  bumpVersion(root, { files: ['a.docx'], description: 'm', date: '2026-12-19' });
  assert.equal(markProduction(root, {}), 2);
  let t = read(root, 'docs/phien-ban.md');
  assert.ok(t.includes('| 2 | 2026-12-19 | a.docx | m | production |\n'));
  bumpVersion(root, { files: ['b.docx'], description: 'n', date: '2026-12-20' });
  assert.equal(markProduction(root, { tag: 'v1.2.0' }), 3);
  t = read(root, 'docs/phien-ban.md');
  assert.ok(t.includes('| 3 | 2026-12-20 | b.docx | n | production (v1.2.0) |\n'));
  assert.ok(t.includes('| 2 | 2026-12-19 | a.docx | m |  |\n'));
  assert.ok(t.includes('| 1 | 2026-12-18 | (khởi tạo) | Bắt đầu theo chuẩn |  |\n'));
  assert.ok(t.startsWith('# Sổ phiên bản tài liệu\n\n| Phiên bản'));
});

test('markProduction giu nguyen noi dung ngoai bang', () => {
  const root = mkRoot(SEED + '\nGhi chú | khác\n');
  assert.equal(markProduction(root, { tag: 't' }), 1);
  assert.equal(read(root, 'docs/phien-ban.md'), SEED.replace('|  |\n', '| production (t) |\n') + '\nGhi chú | khác\n');
});

test('CLI version bump / production', () => {
  const root = mkRoot();
  write(root, 'a.md', '# T\n');
  const cwd = process.cwd();
  const out = [];
  const orig = process.stdout.write;
  process.stdout.write = (s) => { out.push(String(s)); return true; };
  try {
    process.chdir(root);
    assert.equal(COMMANDS.version(['bump', '--message', 'Sửa', '--file', 'a.md']), 0);
    assert.equal(COMMANDS.version(['production', '--tag', 'v1']), 0);
    assert.equal(COMMANDS.version(['bump', '--file', 'a.md']), 2);
    assert.equal(COMMANDS.version(['bump', '--message', 'x']), 2);
    assert.equal(COMMANDS.version(['xyz']), 2);
  } finally {
    process.chdir(cwd);
    process.stdout.write = orig;
  }
  assert.ok(out.join('').includes('Đã lên phiên bản 2.'));
  assert.ok(out.join('').includes('Đã đánh dấu production cho phiên bản 2.'));
  assert.ok(read(root, 'docs/phien-ban.md').includes('production (v1)'));
  assert.match(read(root, 'docs/phien-ban.md'), /\| 2 \| \d{4}-\d{2}-\d{2} \| a\.md \| Sửa \|/);
});

test('bumpVersion: file co YAML frontmatter, khong H1 -> Phien ban sau frontmatter; lan hai cap nhat tai cho', () => {
  const root = mkRoot();
  write(root, 'a.md', '---\ntitle: x\n# ghi chu yaml\n---\nNoi dung\n');
  bumpVersion(root, { files: ['a.md'], description: 'd', date: '2026-12-23' });
  assert.equal(read(root, 'a.md'), '---\ntitle: x\n# ghi chu yaml\n---\nPhiên bản: 2\nNoi dung\n');
  bumpVersion(root, { files: ['a.md'], description: 'd', date: '2026-12-23' });
  assert.equal(read(root, 'a.md'), '---\ntitle: x\n# ghi chu yaml\n---\nPhiên bản: 3\nNoi dung\n');
});

test('bumpVersion: frontmatter va H1 -> Phien ban sau H1', () => {
  const root = mkRoot();
  write(root, 'a.md', '---\ntitle: x\n---\n# Tieu de\nNoi dung\n');
  bumpVersion(root, { files: ['a.md'], description: 'd', date: '2026-12-23' });
  assert.equal(read(root, 'a.md'), '---\ntitle: x\n---\n# Tieu de\nPhiên bản: 2\nNoi dung\n');
});
