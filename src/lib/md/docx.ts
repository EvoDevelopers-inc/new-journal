// Минимальный генератор .docx из Markdown-дерева: три части OOXML в zip без сжатия, без зависимостей.
import { parseMarkdown, plain, type Block, type Inline } from './parse';

const enc = new TextEncoder();
const esc = (s: string) =>
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Style = { b?: boolean; i?: boolean; s?: boolean; code?: boolean; link?: boolean; size?: number; bold?: boolean };

function run(text: string, st: Style): string {
  if (!text) return '';
  const font = st.code ? 'Consolas' : 'Calibri';
  const props = [
    `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>`,
    st.b ? '<w:b/>' : '',
    st.i ? '<w:i/>' : '',
    st.s ? '<w:strike/>' : '',
    st.link ? '<w:color w:val="0563C1"/><w:u w:val="single"/>' : '',
    `<w:sz w:val="${st.size ?? (st.code ? 20 : 22)}"/>`,
  ].join('');
  // Переводы строк внутри абзаца превращаем в <w:br/>.
  const parts = text.split('\n').map((p) => `<w:t xml:space="preserve">${esc(p)}</w:t>`);
  return `<w:r><w:rPr>${props}</w:rPr>${parts.join('<w:br/>')}</w:r>`;
}

function runs(nodes: Inline[], st: Style = {}): string {
  return nodes
    .map((n) => {
      switch (n.t) {
        case 'text': return run(n.v, st);
        case 'code': return run(n.v, { ...st, code: true });
        case 'strong': return runs(n.c, { ...st, b: true });
        case 'em': return runs(n.c, { ...st, i: true });
        case 'del': return runs(n.c, { ...st, s: true });
        case 'link': return runs(n.c, { ...st, link: true }) + run(` (${n.href})`, { ...st, size: 18 });
      }
    })
    .join('');
}

const para = (inner: string, ppr = '') => `<w:p><w:pPr>${ppr}</w:pPr>${inner}</w:p>`;
const spacing = (after = 120, before = 0) => `<w:spacing w:before="${before}" w:after="${after}"/>`;

function block(b: Block): string {
  switch (b.t) {
    case 'h': {
      const size = [0, 36, 30, 26][b.level] ?? 26;
      return para(runs(b.c, { b: true, size }), `<w:keepNext/>${spacing(120, 200)}`);
    }
    case 'p': return para(runs(b.c), spacing());
    case 'quote': return para(runs(b.c, { i: true }), `<w:ind w:left="567"/>${spacing()}`);
    case 'hr': return para('', '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="999999"/></w:pBdr>');
    case 'list': {
      let n = 0;
      return b.items
        .map((it) => {
          n++;
          const mark = b.ordered ? `${n}. ` : '• ';
          const left = 567 + it.depth * 360;
          return para(run(mark, {}) + runs(it.c), `<w:ind w:left="${left}" w:hanging="283"/>${spacing(60)}`);
        })
        .join('');
    }
    case 'code':
      return b.v
        .split('\n')
        .map((l) => para(run(l || ' ', { code: true }), `<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/><w:ind w:left="284"/>${spacing(0)}`))
        .join('') + para('', spacing(60));
    case 'table': {
      const border = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`).join('');
      const row = (cs: Inline[][], head: boolean) =>
        `<w:tr>${cs.map((c) => `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="E7E6E6"/>' : ''}</w:tcPr>${para(runs(c, head ? { b: true } : {}), spacing(40))}</w:tc>`).join('')}</w:tr>`;
      return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${border}</w:tblBorders></w:tblPr>${row(b.head, true)}${b.rows.map((r) => row(r, false)).join('')}</w:tbl>${para('', spacing(60))}`;
    }
  }
}

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of data) c = (crcTable[(c ^ byte) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const push = (u: Uint8Array) => {
    chunks.push(u);
    offset += u.length;
  };
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(10, 0, true);
    lh.setUint16(12, 0x21, true); // дата 1980-01-01
    lh.setUint32(14, crc, true);
    lh.setUint32(18, f.data.length, true);
    lh.setUint32(22, f.data.length, true);
    lh.setUint16(26, name.length, true);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true);
    ch.setUint32(20, f.data.length, true);
    ch.setUint32(24, f.data.length, true);
    ch.setUint16(28, name.length, true);
    ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    push(new Uint8Array(lh.buffer));
    push(name);
    push(f.data);
  }
  const start = offset;
  for (const c of central) push(c);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, offset - start, true);
  end.setUint32(16, start, true);
  push(new Uint8Array(end.buffer));
  const out = new Uint8Array(offset);
  let p = 0;
  for (const c of chunks) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

/** Собирает .docx из Markdown. Заголовок документа необязателен. */
export function markdownToDocx(markdown: string, title?: string): Uint8Array {
  const blocks = parseMarkdown(markdown);
  const head = title ? para(run(title, { b: true, size: 40 }), spacing(200)) : '';
  const body = head + blocks.map(block).join('') || para('');
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  return zipStore([
    { name: '[Content_Types].xml', data: enc.encode(types) },
    { name: '_rels/.rels', data: enc.encode(rels) },
    { name: 'word/document.xml', data: enc.encode(documentXml) },
  ]);
}

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function docxFile(markdown: string, name: string, title?: string): File {
  const safe = (plain(parseMarkdown(name).flatMap((b) => (b.t === 'p' ? b.c : []))) || name).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'Ответ';
  const bytes = markdownToDocx(markdown, title);
  return new File([bytes.buffer as ArrayBuffer], `${safe}.docx`, { type: DOCX_MIME });
}
