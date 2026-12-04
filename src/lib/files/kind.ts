// Определяет, чем открыть файл: по расширению и по началу содержимого (ссылки журнала часто без расширения).

export type Kind = 'docx' | 'pptx' | 'xlsx' | 'pdf' | 'zip' | 'rar' | 'image' | 'ipynb' | 'code' | 'text' | 'binary';

export const IMAGE_MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };
export const CODE = ['py', 'js', 'ts', 'jsx', 'tsx', 'java', 'c', 'h', 'cpp', 'hpp', 'cc', 'cs', 'go', 'rs', 'kt', 'php', 'rb', 'sh', 'sql', 'html', 'htm', 'css', 'scss', 'json', 'xml', 'yml', 'yaml', 'svelte', 'vue', 'lua', 'swift', 'r', 'bat', 'ini', 'toml'];
export const TEXT = ['txt', 'md', 'csv', 'log', 'tsv', 'rtf'];

export const extOf = (name: string) => (name.split('?')[0]?.split('.').pop() ?? '').toLowerCase();

export function detectKind(name: string, b: Uint8Array): Kind {
  const ext = extOf(name);
  if (ext === 'ipynb') return 'ipynb';
  if (ext in IMAGE_MIME || (b[0] === 0x89 && b[1] === 0x50) || (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x47 && b[1] === 0x49)) return 'image';
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'pdf';
  if (b[0] === 0x52 && b[1] === 0x61 && b[2] === 0x72 && b[3] === 0x21) return 'rar';
  const zipped = b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
  // Расширение может врать (ссылка без имени): архивы и PDF подтверждаем сигнатурой.
  if (['docx', 'pptx', 'xlsx'].includes(ext)) return ext as Kind;
  if (ext === 'zip' && zipped) return 'zip';
  if (zipped) return 'zip';
  if (CODE.includes(ext)) return 'code';
  if (TEXT.includes(ext)) return 'text';
  return b.subarray(0, 2000).includes(0) ? 'binary' : 'text';
}

/** Для zip-контейнера Office: смотрим внутрь и понимаем, что это на самом деле. */
export function officeKind(names: string[]): 'docx' | 'pptx' | 'xlsx' | null {
  if (names.some((n) => n.startsWith('word/'))) return 'docx';
  if (names.some((n) => n.startsWith('ppt/'))) return 'pptx';
  if (names.some((n) => n.startsWith('xl/'))) return 'xlsx';
  return null;
}
