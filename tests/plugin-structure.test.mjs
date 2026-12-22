import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));

test('marketplace lists innomation-dev', () => {
  const m = read('.claude-plugin/marketplace.json');
  assert.equal(m.name, 'innomation');
  const p = m.plugins.find((x) => x.name === 'innomation-dev');
  assert.equal(p.source, './plugins/innomation-dev');
});

test('plugin.json has name and version', () => {
  const p = read('plugins/innomation-dev/.claude-plugin/plugin.json');
  assert.equal(p.name, 'innomation-dev');
  assert.ok(p.version);
});
