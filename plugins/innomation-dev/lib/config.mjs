import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const STANDARD_PATH = fileURLToPath(new URL('../config/chuan.json', import.meta.url));

export function loadStandard() {
  return JSON.parse(readFileSync(STANDARD_PATH, 'utf8'));
}

export function loadProject(root) {
  const file = join(root, '.innomation.json');
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function saveProject(root, cfg) {
  writeFileSync(join(root, '.innomation.json'), JSON.stringify(cfg, null, 2) + '\n');
}
