import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Đúng khi module có URL `moduleUrl` là file node được gọi trực tiếp.
// So theo đường dẫn thật: plugin cài qua Claude Code thường nằm sau symlink/junction,
// khi đó import.meta.url (đường dẫn thật) khác process.argv[1] (đường dẫn liên kết).
export function isMain(moduleUrl, argv1 = process.argv[1]) {
  if (!argv1) return false;
  try {
    return fs.realpathSync(fileURLToPath(moduleUrl)) === fs.realpathSync(argv1);
  } catch {
    return false;
  }
}
