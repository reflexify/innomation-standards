import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Tìm bd.exe thật trên Windows để gọi không qua shell. Hàm thuần: nhận danh sách thư mục PATH và hàm exists.
export function resolveBdExe(dirs, exists = fs.existsSync) {
  for (const dir of dirs) {
    if (!dir || !exists(path.join(dir, 'bd.cmd'))) continue;
    const native = path.join(dir, 'node_modules', '@beads', 'bd', 'bin', 'bd.exe');
    if (exists(native)) return native;
  }
  for (const dir of dirs) {
    if (!dir) continue;
    const direct = path.join(dir, 'bd.exe');
    if (exists(direct)) return direct;
  }
  return null;
}

// Bọc đối số cho cmd.exe; trả null nếu có ký tự không bọc an toàn được.
export function quoteCmdArg(arg) {
  const s = String(arg);
  if (/[%^&|<>\r\n\0]/.test(s)) return null;
  return `"${s.replace(/"/g, '""')}"`;
}

let bdCache;
function realBd(env = process.env) {
  if (bdCache === undefined) {
    const raw = env.PATH ?? env.Path ?? '';
    bdCache = resolveBdExe(raw.split(path.delimiter));
  }
  return bdCache;
}

export function run(cmd, args = [], opts = {}) {
  let file = cmd;
  let spawnArgs = args;
  let shell = false;
  if (process.platform === 'win32' && cmd === 'bd') {
    const exe = realBd();
    if (exe) file = exe;
    else {
      const quoted = args.map(quoteCmdArg);
      if (quoted.includes(null)) {
        return { code: 2, stdout: '', stderr: 'Không tìm thấy bd.exe và đối số có ký tự đặc biệt (% ^ & | < > hoặc xuống dòng) nên không gọi an toàn qua cmd.exe. Cài lại beads: npm install -g @beads/bd@1.4.0' };
      }
      spawnArgs = quoted;
      shell = true;
    }
  }
  const r = spawnSync(file, spawnArgs, {
    cwd: opts.cwd,
    env: opts.env,
    input: opts.input,
    encoding: 'utf8',
    shell,
  });
  if (r.error) return { code: 127, stdout: '', stderr: r.error.message };
  return { code: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}
