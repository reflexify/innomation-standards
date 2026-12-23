import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeShims } from '../plugins/innomation-dev/lib/shims.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'shim-'));

test('writeShims ghi hai shim dung duong dan voi dau /', () => {
  const home = tmp();
  writeShims('C:\\plug\\innomation-dev', home);
  const a = fs.readFileSync(path.join(home, '.innomation', 'bin', 'innomation'), 'utf8');
  const b = fs.readFileSync(path.join(home, '.innomation', 'bin', 'media-sync'), 'utf8');
  assert.equal(a, '#!/bin/sh\nexec node "C:/plug/innomation-dev/bin/innomation.mjs" "$@"\n');
  assert.equal(b, '#!/bin/sh\nexec node "C:/plug/innomation-dev/bin/media-sync.mjs" "$@"\n');
  assert.ok(!a.includes('\r'));
});

test('writeShims ghi de khi goi lan hai voi root khac', () => {
  const home = tmp();
  writeShims('/a/b', home);
  writeShims('/c/d', home);
  const a = fs.readFileSync(path.join(home, '.innomation', 'bin', 'innomation'), 'utf8');
  assert.match(a, /\/c\/d\/bin\/innomation\.mjs/);
  assert.doesNotMatch(a, /\/a\/b/);
});

test('writeShims ghi them .cmd cho Windows goi node voi %*', () => {
  const home = tmp();
  writeShims('C:\\plug\\innomation-dev', home);
  for (const n of ['innomation', 'media-sync']) {
    const c = fs.readFileSync(path.join(home, '.innomation', 'bin', `${n}.cmd`), 'utf8');
    assert.equal(c, `@echo off\r\nnode "C:/plug/innomation-dev/bin/${n}.mjs" %*\r\n`);
  }
});
