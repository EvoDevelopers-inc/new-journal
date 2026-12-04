// Достаёт текст из файлов задания: txt и код, docx, pptx, xlsx, html, pdf (простые). Работает и в service worker, и на странице.

export const MAX_CHARS = 24_000;
const dec = new TextDecoder('utf-8', { fatal: false });
export const decodeUtf8 = (b: Uint8Array) => dec.decode(b);

async function inflate(data: Uint8Array, format: 'deflate-raw' | 'deflate'): Promise<Uint8Array> {
  const stream = new Blob([data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer]).stream().pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Читает записи zip по центральному каталогу. */
export async function unzip(buf: Uint8Array, all = false): Promise<Map<string, Uint8Array>> {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66_000); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('Не zip-архив');
  const count = v.getUint16(end + 10, true);
  let p = v.getUint32(end + 16, true);
  const out = new Map<string, Uint8Array>();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const csize = v.getUint32(p + 20, true);
    const nlen = v.getUint16(p + 28, true);
    const elen = v.getUint16(p + 30, true);
    const clen = v.getUint16(p + 32, true);
    const lho = v.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nlen));
    const start = lho + 30 + v.getUint16(lho + 26, true) + v.getUint16(lho + 28, true);
    const raw = buf.subarray(start, start + csize);
    if (all ? !name.endsWith('/') : /\.(xml|rels)$/i.test(name)) out.set(name, method === 0 ? raw : method === 8 ? await inflate(raw, 'deflate-raw') : new Uint8Array());
    p += 46 + nlen + elen + clen;
  }
  return out;
}

const unxml = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&');

function docxText(xml: string): string {
  return unxml(
    xml
      .replace(/<w:tab\/>/g, '\t')
      .replace(/<w:br[^>]*\/>/g, '\n')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<\/w:tc>/g, ' | ')
      .replace(/<[^>]+>/g, ''),
  );
}

async function office(buf: Uint8Array, ext: string): Promise<string> {
  const files = await unzip(buf);
  const text = (n: string) => dec.decode(files.get(n) ?? new Uint8Array());
  if (ext === 'docx') return docxText(text('word/document.xml'));
  if (ext === 'pptx') {
    const slides = [...files.keys()].filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')));
    return slides.map((k, i) => `Слайд ${i + 1}:\n${unxml(text(k).replace(/<\/a:p>/g, '\n').replace(/<[^>]+>/g, ''))}`).join('\n\n');
  }
  // xlsx: общие строки
  return unxml(text('xl/sharedStrings.xml').replace(/<\/si>/g, '\n').replace(/<[^>]+>/g, ''));
}

// ---- PDF: простые документы (литеральные строки и один ToUnicode) ----

function pdfLiteral(s: string): string {
  return s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_, e: string) => {
    if (/^[0-7]+$/.test(e)) return String.fromCharCode(parseInt(e, 8));
    return ({ n: '\n', r: '', t: '\t', b: '', f: '' } as Record<string, string>)[e] ?? e;
  });
}

function parseCmap(src: string): Map<number, string> {
  const map = new Map<number, string>();
  const uni = (h: string) => {
    let s = '';
    for (let i = 0; i < h.length; i += 4) s += String.fromCharCode(parseInt(h.slice(i, i + 4), 16));
    return s;
  };
  for (const blk of src.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of (blk[1] ?? '').matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) map.set(parseInt(m[1] ?? '0', 16), uni(m[2] ?? ''));
  }
  for (const blk of src.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of (blk[1] ?? '').matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*(?:<([0-9a-f]+)>|\[([^\]]*)\])/gi)) {
      const lo = parseInt(m[1] ?? '0', 16);
      const hi = parseInt(m[2] ?? '0', 16);
      if (m[3]) {
        const base = parseInt(m[3], 16);
        const width = m[3].length;
        for (let c = lo; c <= hi && c - lo < 4096; c++) map.set(c, uni((base + c - lo).toString(16).padStart(width, '0')));
      } else {
        [...(m[4] ?? '').matchAll(/<([0-9a-f]+)>/gi)].forEach((x, k) => map.set(lo + k, uni(x[1] ?? '')));
      }
    }
  }
  return map;
}

async function pdfText(buf: Uint8Array): Promise<string> {
  const latin = new TextDecoder('latin1').decode(buf);
  const streams: { obj: number; text: string }[] = [];
  for (const m of latin.matchAll(/(\d+)\s+\d+\s+obj\s*<<([^>]*?)>>\s*stream\r?\n/g)) {
    const start = (m.index ?? 0) + m[0].length;
    const end = latin.indexOf('endstream', start);
    if (end < 0) continue;
    let data = buf.subarray(start, end);
    const len = Number(/\/Length\s+(\d+)/.exec(m[2] ?? '')?.[1] ?? 0);
    if (len > 0 && len <= data.length) data = data.subarray(0, len);
    else while (data.length && (data[data.length - 1] === 10 || data[data.length - 1] === 13)) data = data.subarray(0, -1);
    if (/FlateDecode/.test(m[2] ?? '')) {
      try {
        data = await inflate(data, 'deflate');
      } catch {
        continue;
      }
    }
    streams.push({ obj: Number(m[1]), text: new TextDecoder('latin1').decode(data) });
  }
  const cmapByObj = new Map<number, Map<number, string>>();
  for (const st of streams) if (/beginbf(char|range)/.test(st.text)) cmapByObj.set(st.obj, parseCmap(st.text));

  // Имя шрифта на странице -> объект шрифта -> его ToUnicode.
  const fontObj = new Map<string, number>();
  for (const f of latin.matchAll(/\/Font\s*<<([^>]*)>>/g)) for (const r of (f[1] ?? '').matchAll(/\/([^\s/<>[\]()]+)\s+(\d+)\s+\d+\s+R/g)) fontObj.set(r[1] ?? '', Number(r[2]));
  const uniOfObj = new Map<number, number>();
  for (const o of latin.matchAll(/(\d+)\s+\d+\s+obj\s*<<((?:(?!endobj|stream)[\s\S])*?)>>\s*endobj/g)) {
    const tu = /\/ToUnicode\s+(\d+)\s+\d+\s+R/.exec(o[2] ?? '');
    if (tu) uniOfObj.set(Number(o[1]), Number(tu[1]));
  }
  const onlyCmap = cmapByObj.size === 1 ? [...cmapByObj.values()][0] : undefined;
  const cmapOf = (font: string) => {
    const fo = fontObj.get(font);
    const tu = fo === undefined ? undefined : uniOfObj.get(fo);
    return (tu === undefined ? undefined : cmapByObj.get(tu)) ?? (fontObj.size ? undefined : onlyCmap);
  };

  const decode = (raw: string, cmap?: Map<number, string>) => {
    if (!cmap) return raw;
    const wide = [...cmap.keys()].some((k) => k > 255);
    let out = '';
    for (let i = 0; i < raw.length; i += wide ? 2 : 1) {
      const code = wide ? (raw.charCodeAt(i) << 8) | (raw.charCodeAt(i + 1) || 0) : raw.charCodeAt(i);
      out += cmap.get(code) ?? '';
    }
    return out;
  };
  const hexRaw = (h: string) => {
    const x = h.replace(/\s/g, '');
    let r = '';
    for (let i = 0; i + 2 <= x.length; i += 2) r += String.fromCharCode(parseInt(x.slice(i, i + 2), 16));
    return r;
  };

  const lines: string[] = [];
  for (const { text: s } of streams) {
    if (!/\bBT\b/.test(s)) continue;
    for (const bt of s.matchAll(/BT([\s\S]*?)ET/g)) {
      let line = '';
      let cmap: Map<number, string> | undefined;
      const body = bt[1] ?? '';
      const re = /\/([^\s/<>[\]()]+)\s+[\d.]+\s+Tf|\[((?:[^\]\\]|\\.)*)\]\s*TJ|\(((?:[^()\\]|\\.)*)\)\s*(?:Tj|'|")|<([0-9a-f\s]+)>\s*Tj/gi;
      for (const op of body.matchAll(re)) {
        if (op[1] !== undefined) cmap = cmapOf(op[1]);
        else if (op[2] !== undefined) {
          for (const part of op[2].matchAll(/\(((?:[^()\\]|\\.)*)\)|<([0-9a-f\s]+)>|(-?\d+\.?\d*)/gi)) {
            if (part[1] !== undefined) line += decode(pdfLiteral(part[1]), cmap);
            else if (part[2] !== undefined) line += decode(hexRaw(part[2]), cmap);
            else if (Number(part[3]) < -200) line += ' ';
          }
        } else if (op[3] !== undefined) line += decode(pdfLiteral(op[3]), cmap);
        else line += decode(hexRaw(op[4] ?? ''), cmap);
      }
      if (line.trim()) lines.push(line);
    }
  }
  return lines.join('\n');
}

const readable = (t: string) => {
  const letters = t.match(/[\p{L}\d]/gu)?.length ?? 0;
  return t.length > 20 && letters / t.length > 0.5 && !/[�]{3}/.test(t);
};

export type Extracted = { text: string; truncated: boolean };

/** Возвращает текст файла или бросает понятную ошибку. */
export async function extractText(name: string, bytes: Uint8Array): Promise<Extracted> {
  let ext = (name.split('?')[0]?.split('.').pop() ?? '').toLowerCase();
  // Расширение в ссылке может не быть (редирект на хранилище): определяем тип по началу файла.
  const known = ['docx', 'pptx', 'xlsx', 'pdf'];
  if (!known.includes(ext)) {
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) ext = 'pdf';
    else if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      const files = await unzip(bytes).catch(() => new Map<string, Uint8Array>());
      const keys = [...files.keys()];
      if (keys.some((k) => k.startsWith('word/'))) ext = 'docx';
      else if (keys.some((k) => k.startsWith('ppt/'))) ext = 'pptx';
      else if (keys.some((k) => k.startsWith('xl/'))) ext = 'xlsx';
      else throw new Error('Это архив, а не документ. Распакуйте его и приложите нужный файл вручную.');
    } else if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error('Старый формат Word/PowerPoint (.doc, .ppt) помощник не читает. Сохраните файл как .docx или .pptx.');
  }
  let text = '';
  if (['docx', 'pptx', 'xlsx'].includes(ext)) text = await office(bytes, ext);
  else if (ext === 'pdf') {
    text = (await pdfText(bytes)).replace(/[ \t]+/g, ' ');
    if (!readable(text)) throw new Error('Не удалось прочитать текст из PDF (скан или сложные шрифты). Вставьте условие в поле ниже или приложите текстовый файл.');
  } else if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'zip', 'rar', '7z', 'doc', 'ppt', 'xls', 'mp4', 'mp3'].includes(ext)) {
    throw new Error(`Файлы .${ext} помощник прочитать не может. Скопируйте условие в поле ниже.`);
  } else {
    text = dec.decode(bytes);
    if (/\u0000/.test(text.slice(0, 2000))) throw new Error('Это бинарный файл, прочитать его нельзя.');
    if (ext === 'html' || ext === 'htm') text = unxml(text.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' '));
  }
  text = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!text) throw new Error('В файле не нашлось текста.');
  return { text: text.slice(0, MAX_CHARS), truncated: text.length > MAX_CHARS };
}
