import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, truncateSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { selectFiles } from '../plugins/innomation-dev/lib/scope.mjs';
import { loadStandard } from '../plugins/innomation-dev/lib/config.mjs';

function put(root, rel, size = 1) {
  const p = join(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, 'x');
  if (size > 1) truncateSync(p, size);
}

function makeTree() {
  const root = mkdtempSync(join(tmpdir(), 'scope-'));
  const files = [
    'README.md', 'docs/a.md', 'docs/sub/b.txt', 'trao-doi/c.txt', 'infra/d.yml', 'media/e.bin',
    'src/assets/logo.png', 'src/assets/Demo.MP4', 'src/index.ts',
    'node_modules/x/a.pdf', 'package/a.zip', 'dist/b.png', 'docs/node_modules/z.pdf',
    'trao-doi/~$bao-gia.docx', 'media/a.tmp', 'src/lock.tmp',
    'tmp-video/v.mp4', 'src/tmp-video/w.mp4', 'media/Biên bản họp #3.mp4',
    'mau/cap-phep/dau-vao/ho-so.json', 'mau/cap-phep/dau-ra/giay-phep.xml',
  ];
  for (const f of files) put(root, f);
  put(root, 'scratch/dump.bin', 11 * 1024 * 1024);
  put(root, 'scratch/small.bin', 1024);
  writeFileSync(join(root, 'media-sync.ignore'), '# comment\n\ntmp-video\n');
  return root;
}

test('selectFiles picks the right files', () => {
  const root = makeTree();
  const got = selectFiles(root, { tracked: new Set(), standard: loadStandard() });
  assert.deepEqual(got, [
    'README.md', 'docs/a.md', 'docs/sub/b.txt', 'infra/d.yml',
    'mau/cap-phep/dau-ra/giay-phep.xml', 'mau/cap-phep/dau-vao/ho-so.json', 'media/Biên bản họp #3.mp4', 'media/e.bin',
    'scratch/dump.bin', 'src/assets/Demo.MP4', 'src/assets/logo.png', 'trao-doi/c.txt',
  ]);
});

test('big file is skipped when tracked', () => {
  const root = makeTree();
  const got = selectFiles(root, { tracked: new Set(['scratch/dump.bin']), standard: loadStandard() });
  assert.ok(!got.includes('scratch/dump.bin'));
});

test('ignore file accepts relative paths', () => {
  const root = makeTree();
  writeFileSync(join(root, 'media-sync.ignore'), 'src/assets\n');
  const got = selectFiles(root, { tracked: new Set(), standard: loadStandard() });
  assert.ok(!got.some((f) => f.startsWith('src/assets/')));
  assert.ok(got.includes('tmp-video/v.mp4'));
});

test('selectFiles khong bao gio chon file bi mat, ke ca trong docs/ va infra/', () => {
  const root = mkdtempSync(join(tmpdir(), 'scope-'));
  const secrets = [
    'docs/.env', 'infra/.env.production', 'infra/.ENV.local', 'docs/cert.pem', 'infra/server.key', 'infra/a.pfx', 'infra/b.p12',
    'docs/id_rsa', 'docs/id_rsa.pub', 'infra/id_ed25519', 'infra/id_ecdsa', 'docs/kho.kdbx', 'media/x.PEM',
  ];
  for (const f of [...secrets, 'docs/ok.md', 'infra/.environment-note.md']) put(root, f);
  put(root, 'docs/.beads/x.md');
  put(root, '.beads/y.md');
  const got = selectFiles(root, { tracked: new Set(), standard: loadStandard() });
  assert.deepEqual(got, ['docs/ok.md', 'infra/.environment-note.md']);
});

test('selectFiles: .beads nam trong boQua cua chuan.json', () => {
  assert.ok(loadStandard().boQua.includes('.beads'));
});

test('selectFiles: media-sync.ignore co dau / dau dong van khop', () => {
  const root = mkdtempSync(join(tmpdir(), 'scope-'));
  put(root, 'src/assets/a.png');
  put(root, 'src/b.png');
  writeFileSync(join(root, 'media-sync.ignore'), '/src/assets\n');
  assert.deepEqual(selectFiles(root, { tracked: new Set(), standard: loadStandard() }), ['src/b.png']);
});
