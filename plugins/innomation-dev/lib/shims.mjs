import fs from 'node:fs';
import path from 'node:path';

export function writeShims(pluginRoot, home) {
  const dir = path.join(home, '.innomation', 'bin');
  fs.mkdirSync(dir, { recursive: true });
  const root = pluginRoot.replace(/\\/g, '/').replace(/\/+$/, '');
  for (const name of ['innomation', 'media-sync']) {
    const file = path.join(dir, name);
    fs.writeFileSync(file, `#!/bin/sh\nexec node "${root}/bin/${name}.mjs" "$@"\n`);
    fs.chmodSync(file, 0o755);
  }
}
