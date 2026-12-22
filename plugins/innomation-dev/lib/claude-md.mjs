export const BLOCK_BEGIN = '<!-- innomation:chuan:bat-dau -->';
export const BLOCK_END = '<!-- innomation:chuan:ket-thuc -->';

export function upsertStandardBlock(text, block) {
  const start = text.indexOf(BLOCK_BEGIN);
  if (start !== -1) {
    const endMark = text.indexOf(BLOCK_END, start);
    if (endMark !== -1) {
      return text.slice(0, start) + block + text.slice(endMark + BLOCK_END.length);
    }
  }
  if (text === '') return block + '\n';
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  return block + nl + nl + text;
}
