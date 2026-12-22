import fs from 'node:fs';
import path from 'node:path';
import { run } from '../plugins/innomation-dev/lib/run.mjs';

// git chay that; bd va gh la gia.
export function fakeRunner(calls = []) {
  return (cmd, args = [], opts = {}) => {
    calls.push({ cmd, args, cwd: opts.cwd });
    if (cmd === 'git') return run(cmd, args, opts);
    if (cmd === 'bd' && args[0] === 'init') {
      fs.mkdirSync(path.join(opts.cwd, '.beads'), { recursive: true });
      return { code: 0, stdout: '', stderr: '' };
    }
    return { code: 0, stdout: '', stderr: '' };
  };
}
