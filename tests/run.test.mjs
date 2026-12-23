import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveBdExe, quoteCmdArg } from '../plugins/innomation-dev/lib/run.mjs';

test('resolveBdExe: bd.cmd tren PATH -> node_modules/@beads/bd/bin/bd.exe canh no', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'npm-'));
  const other = fs.mkdtempSync(path.join(os.tmpdir(), 'other-'));
  fs.writeFileSync(path.join(dir, 'bd.cmd'), '@echo off');
  const bin = path.join(dir, 'node_modules', '@beads', 'bd', 'bin');
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(bin, 'bd.exe'), '');
  assert.equal(resolveBdExe([other, dir]), path.join(bin, 'bd.exe'));
});

test('resolveBdExe: khong co bd.cmd thi lay bd.exe truc tiep; khong co gi thi null', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bdx-'));
  assert.equal(resolveBdExe([dir]), null);
  fs.writeFileSync(path.join(dir, 'bd.exe'), '');
  assert.equal(resolveBdExe(['', dir]), path.join(dir, 'bd.exe'));
});

test('resolveBdExe: bd.cmd nhung thieu bd.exe native -> null (de roi vao nhanh quote)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bdy-'));
  fs.writeFileSync(path.join(dir, 'bd.cmd'), '');
  assert.equal(resolveBdExe([dir]), null);
});

test('quoteCmdArg: bo dau nhay kep, nhan doi nhay trong; tu choi ky tu nguy hiem', () => {
  assert.equal(quoteCmdArg('a b'), '"a b"');
  assert.equal(quoteCmdArg('say "hi"'), '"say ""hi"""');
  assert.equal(quoteCmdArg('--title'), '"--title"');
  for (const bad of ['a%PATH%', 'a^b', 'a&b', 'a|b', 'a<b', 'a>b', 'a\nb', 'a\rb']) assert.equal(quoteCmdArg(bad), null, bad);
});
