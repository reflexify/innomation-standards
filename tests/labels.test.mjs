import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureLabels } from '../plugins/innomation-dev/lib/labels.mjs';
import { loadStandard } from '../plugins/innomation-dev/lib/config.mjs';

test('ensureLabels goi gh label create 11 lan voi -R', () => {
  const calls = [];
  const runner = (cmd, args) => {
    calls.push({ cmd, args });
    if (args[1] === 'list') return { code: 0, stdout: JSON.stringify([{ name: 'bug' }]), stderr: '' };
    return { code: 0, stdout: '', stderr: '' };
  };
  const labels = loadStandard().nhan;
  const r = ensureLabels('reflexify/x', labels, { runner });
  const creates = calls.filter((c) => c.args[0] === 'label' && c.args[1] === 'create');
  assert.equal(creates.length, 11);
  for (const c of creates) {
    assert.equal(c.cmd, 'gh');
    assert.ok(c.args.includes('--force'));
    assert.equal(c.args[c.args.indexOf('-R') + 1], 'reflexify/x');
  }
  assert.deepEqual(r.updated, ['bug']);
  assert.equal(r.created.length, 10);
});

test('ensureLabels nem loi khi gh that bai', () => {
  const runner = () => ({ code: 1, stdout: '', stderr: 'nope' });
  assert.throws(() => ensureLabels('a/b', [{ name: 'x', color: 'fff', description: 'd' }], { runner }), /nope/);
});
