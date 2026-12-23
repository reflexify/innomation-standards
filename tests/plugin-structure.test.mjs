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

// --- lệnh slash, skill, hook ---
import { readdirSync } from 'node:fs';
import { COMMANDS as INNOMATION_COMMANDS } from '../plugins/innomation-dev/bin/innomation.mjs';
import { COMMANDS as MEDIA_COMMANDS } from '../plugins/innomation-dev/bin/media-sync.mjs';

const PLUGIN = new URL('../plugins/innomation-dev/', import.meta.url);
const text = (rel) => readFileSync(new URL(rel, PLUGIN), 'utf8');

function frontmatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(m, 'thiếu frontmatter');
  const out = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([a-z-]+):\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2].replace(/^"(.*)"$/, '$1');
  }
  return out;
}

const commandFiles = ['new-project', 'create-repo', 'connect-repo', 'adopt-standard'];
const skillNames = ['task-tracking', 'project-docs'];
const docs = [
  ...commandFiles.map((n) => `commands/${n}.md`),
  ...skillNames.map((n) => `skills/${n}/SKILL.md`),
];

test('đủ bốn lệnh slash, mỗi lệnh có description', () => {
  assert.deepEqual(readdirSync(new URL('commands/', PLUGIN)).sort(), commandFiles.map((n) => `${n}.md`).sort());
  for (const n of commandFiles) {
    const fm = frontmatter(text(`commands/${n}.md`));
    assert.ok(fm.description && fm.description.length > 10, `${n}: thiếu description`);
  }
  assert.ok(frontmatter(text('commands/adopt-standard.md'))['argument-hint'].includes('--check'));
});

test('mỗi skill có name khớp thư mục và description', () => {
  for (const n of skillNames) {
    const fm = frontmatter(text(`skills/${n}/SKILL.md`));
    assert.equal(fm.name, n);
    assert.ok(fm.description && fm.description.length > 20, `${n}: thiếu description`);
  }
});

test('lệnh dẫn tới core.md thay vì chép quy tắc', () => {
  for (const n of commandFiles) assert.match(text(`commands/${n}.md`), /\$\{CLAUDE_PLUGIN_ROOT\}\/core\.md/, n);
  for (const n of skillNames) assert.match(text(`skills/${n}/SKILL.md`), /core\.md/, n);
});

test('mọi lệnh con CLI được nhắc trong lệnh và skill đều tồn tại', () => {
  // innomation <lenh>, media-sync <lenh>, kể cả dạng shim và `bin/innomation.mjs" <lenh>`;
  // bỏ qua "innomation-dev", ".innomation.json", tên marketplace đứng một mình.
  const re = /(?<![\w.-])(innomation|media-sync)(?:\.mjs)?"?[ \t]+([a-z][a-z-]*)(?![\p{L}-])/gu;
  let found = 0;
  for (const rel of docs) {
    for (const m of text(rel).matchAll(re)) {
      const table = m[1] === 'innomation' ? INNOMATION_COMMANDS : MEDIA_COMMANDS;
      assert.ok(Object.hasOwn(table, m[2]), `${rel}: "${m[0]}" không có trong COMMANDS của ${m[1]}`);
      found += 1;
    }
  }
  assert.ok(found >= 10, `chỉ tìm thấy ${found} lời gọi CLI`);
});

test('hooks.json gọi innomation session-start', () => {
  assert.deepEqual(JSON.parse(text('hooks/hooks.json')), {
    hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs" session-start' }] }] },
  });
});
