export const GITIGNORE_HEADER = '# --- innomation: chuan ---';

export function mergeGitignore(existing, standardLines, exceptions) {
  const nl = existing.includes('\r\n') ? '\r\n' : '\n';
  const have = new Set(existing.split(/\r?\n/).map((l) => l.trimEnd()));
  const add = [];
  for (const line of standardLines) {
    if (!have.has(line)) { add.push(line); have.add(line); }
  }
  for (const ex of exceptions) {
    const neg = `!${ex.path}`;
    if (!have.has(neg)) {
      add.push(`# ly do: ${ex.reason}`, neg);
      have.add(neg);
    }
  }
  if (add.length === 0) return existing;
  let out = existing;
  if (out !== '' && !out.endsWith('\n')) out += nl;
  if (!existing.split(/\r?\n/).some((l) => l.trimEnd() === GITIGNORE_HEADER)) {
    if (out !== '') out += nl;
    out += GITIGNORE_HEADER + nl;
  }
  return out + add.join(nl) + nl;
}
