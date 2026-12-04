// Небольшой разбор Markdown без {@html}: на выходе дерево, которое рисуют Svelte-компонент и генератор .docx.

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'strong' | 'em' | 'del'; c: Inline[] }
  | { t: 'code'; v: string }
  | { t: 'link'; href: string; c: Inline[] };

export type Block =
  | { t: 'h'; level: 1 | 2 | 3; c: Inline[] }
  | { t: 'p'; c: Inline[] }
  | { t: 'list'; ordered: boolean; items: { depth: number; c: Inline[] }[] }
  | { t: 'code'; lang: string; v: string }
  | { t: 'quote'; c: Inline[] }
  | { t: 'hr' }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] };

const INLINE =
  /(`+)([^`]+?)\1|\*\*(.+?)\*\*|__(.+?)__|~~(.+?)~~|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*(?!\s)([^*]+?)(?<!\s)\*|(?<![\p{L}\d])_(?!\s)([^_]+?)(?<!\s)_(?![\p{L}\d])/u;

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let rest = src;
  while (rest) {
    const m = INLINE.exec(rest);
    if (!m) {
      out.push({ t: 'text', v: rest });
      break;
    }
    if (m.index > 0) out.push({ t: 'text', v: rest.slice(0, m.index) });
    if (m[2] !== undefined) out.push({ t: 'code', v: m[2].trim() });
    else if (m[3] !== undefined) out.push({ t: 'strong', c: parseInline(m[3]) });
    else if (m[4] !== undefined) out.push({ t: 'strong', c: parseInline(m[4]) });
    else if (m[5] !== undefined) out.push({ t: 'del', c: parseInline(m[5]) });
    else if (m[6] !== undefined) out.push({ t: 'link', href: m[7] ?? '', c: parseInline(m[6]) });
    else out.push({ t: 'em', c: parseInline(m[8] ?? m[9] ?? '') });
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => parseInline(c.trim()));

const isSep = (l: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-');

export function parseMarkdown(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ t: 'p', c: parseInline(para.join('\n')) });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const fence = /^\s*```([\w+#.-]*)\s*$/.exec(line);
    if (fence) {
      flush();
      const body: string[] = [];
      for (i++; i < lines.length && !/^\s*```\s*$/.test(lines[i] ?? ''); i++) body.push(lines[i] ?? '');
      out.push({ t: 'code', lang: fence[1] ?? '', v: body.join('\n') });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    const h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      flush();
      out.push({ t: 'h', level: Math.min(3, (h[1] ?? '#').length) as 1 | 2 | 3, c: parseInline(h[2] ?? '') });
      continue;
    }
    if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) {
      flush();
      out.push({ t: 'hr' });
      continue;
    }
    if (line.includes('|') && isSep(lines[i + 1] ?? '')) {
      flush();
      const head = cells(line);
      const rows: Inline[][][] = [];
      for (i += 2; i < lines.length && (lines[i] ?? '').includes('|') && (lines[i] ?? '').trim(); i++) rows.push(cells(lines[i] ?? ''));
      i--;
      out.push({ t: 'table', head, rows });
      continue;
    }
    const li = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) {
      flush();
      const ordered = /\d/.test(li[2] ?? '');
      const prev = out.at(-1);
      const item = { depth: Math.min(2, Math.floor((li[1] ?? '').replace(/\t/g, '  ').length / 2)), c: parseInline(li[3] ?? '') };
      if (prev?.t === 'list' && prev.ordered === ordered) prev.items.push(item);
      else out.push({ t: 'list', ordered, items: [item] });
      continue;
    }
    const q = /^\s*>\s?(.*)$/.exec(line);
    if (q) {
      flush();
      const prev = out.at(-1);
      if (prev?.t === 'quote') prev.c.push({ t: 'text', v: '\n' }, ...parseInline(q[1] ?? ''));
      else out.push({ t: 'quote', c: parseInline(q[1] ?? '') });
      continue;
    }
    // Строка продолжения пункта списка (с отступом) присоединяется к последнему пункту.
    const prev = out.at(-1);
    if (prev?.t === 'list' && /^\s{2,}\S/.test(line) && !para.length) {
      const last = prev.items.at(-1);
      if (last) last.c.push({ t: 'text', v: ' ' }, ...parseInline(line.trim()));
      continue;
    }
    para.push(line.trim());
  }
  flush();
  return out;
}

export const plain = (c: Inline[]): string => c.map((n) => (n.t === 'text' || n.t === 'code' ? n.v : plain(n.c))).join('');
