import { test } from 'node:test';
import assert from 'node:assert/strict';
import { upsertStandardBlock } from '../plugins/innomation-dev/lib/claude-md.mjs';

const BEGIN = '<!-- innomation:chuan:bat-dau -->';
const END = '<!-- innomation:chuan:ket-thuc -->';
const block = (s) => `${BEGIN}\n${s}\n${END}`;

test('inserts block at top of a file without one, old content after', () => {
  const old = '# Dự án\n\nGhi chú riêng.\n';
  const out = upsertStandardBlock(old, block('chuẩn v1'));
  assert.ok(out.startsWith(BEGIN));
  assert.ok(out.endsWith(old));
});

test('inserts into empty text', () => {
  const out = upsertStandardBlock('', block('a'));
  assert.ok(out.includes(block('a')));
});

test('replaces old block and keeps the rest byte for byte', () => {
  const tail = '\n\n# Riêng\r\n  dòng  \n\n';
  const text = `đầu\n${block('cũ')}${tail}`;
  const out = upsertStandardBlock(text, block('mới'));
  assert.equal(out, `đầu\n${block('mới')}${tail}`);
});

test('idempotent', () => {
  const once = upsertStandardBlock('# X\n', block('a'));
  assert.equal(upsertStandardBlock(once, block('a')), once);
  const twice = upsertStandardBlock(once, block('b'));
  assert.equal(upsertStandardBlock(twice, block('b')), twice);
});

test('block text containing $& is inserted literally', () => {
  const out = upsertStandardBlock(`${block('x')}\n`, block('giá $& và $1'));
  assert.ok(out.includes('giá $& và $1'));
});
