// Рисует docx, pptx и xlsx как HTML без внешних библиотек. Весь текст экранируется, картинки идут data-URL.

import { decodeUtf8, unzip } from '../extract';

export type Part = { title: string; html: string };
export type Office = { kind: 'docx' | 'pptx' | 'xlsx'; parts: Part[] };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const kids = (el: Element, name: string) => Array.from(el.children).filter((c) => c.localName === name);
const kid = (el: Element | null | undefined, name: string) => (el ? kids(el, name)[0] : undefined);
const attr = (el: Element | null | undefined, name: string) => el?.getAttribute(name) ?? el?.getAttributeNS(null, name) ?? Array.from(el?.attributes ?? []).find((a) => a.localName === name)?.value ?? null;
const xml = (files: Map<string, Uint8Array>, name: string) => {
  const raw = files.get(name);
  return raw ? new DOMParser().parseFromString(decodeUtf8(raw), 'application/xml') : null;
};

const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };
function dataUrl(files: Map<string, Uint8Array>, path: string): string | null {
  const data = files.get(path);
  const mime = MIME[(path.split('.').pop() ?? '').toLowerCase()];
  if (!data || !mime) return null;
  let bin = '';
  for (let i = 0; i < data.length; i += 0x8000) bin += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return `data:${mime};base64,${btoa(bin)}`;
}

function rels(files: Map<string, Uint8Array>, path: string, base: string): Map<string, { target: string; external: boolean }> {
  const doc = xml(files, path);
  const out = new Map<string, { target: string; external: boolean }>();
  if (!doc) return out;
  for (const r of Array.from(doc.getElementsByTagName('Relationship'))) {
    const target = r.getAttribute('Target') ?? '';
    const external = r.getAttribute('TargetMode') === 'External';
    // Пути в связях относительные: приводим к виду записи в архиве.
    const parts = (external ? target : target.startsWith('/') ? target.slice(1) : `${base}${target}`).split('/');
    const norm: string[] = [];
    for (const p of external ? [target] : parts) p === '..' ? norm.pop() : p !== '.' && norm.push(p);
    out.set(r.getAttribute('Id') ?? '', { target: external ? target : norm.join('/'), external });
  }
  return out;
}

// ---------------------------------------------------------------- docx

function docx(files: Map<string, Uint8Array>): Part[] {
  const doc = xml(files, 'word/document.xml');
  const body = doc?.getElementsByTagName('w:body')[0] ?? doc?.getElementsByTagNameNS('*', 'body')[0];
  if (!body) throw new Error('В файле нет текста документа.');
  const rl = rels(files, 'word/_rels/document.xml.rels', 'word/');

  const styleName = new Map<string, string>();
  const styles = xml(files, 'word/styles.xml');
  for (const st of Array.from(styles?.getElementsByTagNameNS('*', 'style') ?? [])) styleName.set(attr(st, 'styleId') ?? '', (attr(kid(st, 'name'), 'val') ?? '').toLowerCase());

  const numFmt = new Map<string, string>();
  const numbering = xml(files, 'word/numbering.xml');
  if (numbering) {
    const abstract = new Map<string, Element>();
    for (const a of Array.from(numbering.getElementsByTagNameNS('*', 'abstractNum'))) abstract.set(attr(a, 'abstractNumId') ?? '', a);
    for (const n of Array.from(numbering.getElementsByTagNameNS('*', 'num'))) {
      const a = abstract.get(attr(kid(n, 'abstractNumId'), 'val') ?? '');
      for (const l of a ? kids(a, 'lvl') : []) numFmt.set(`${attr(n, 'numId')}:${attr(l, 'ilvl')}`, attr(kid(l, 'numFmt'), 'val') ?? 'decimal');
    }
  }

  const run = (r: Element): string => {
    const pr = kid(r, 'rPr');
    const on = (n: string) => {
      const e = kid(pr, n);
      return !!e && !['0', 'false', 'none'].includes(attr(e, 'val') ?? '');
    };
    let out = '';
    for (const c of Array.from(r.children)) {
      if (c.localName === 't') out += esc(c.textContent ?? '');
      else if (c.localName === 'tab') out += '&emsp;';
      else if (c.localName === 'br') out += '<br>';
      else if (c.localName === 'drawing') {
        for (const b of Array.from(c.getElementsByTagNameNS('*', 'blip'))) {
          const id = Array.from(b.attributes).find((a) => a.localName === 'embed')?.value;
          const path = id ? rl.get(id)?.target : undefined;
          const src = path ? dataUrl(files, path) : null;
          if (src) out += `<img src="${src}" alt="">`;
        }
      }
    }
    if (!out) return '';
    if (on('b')) out = `<strong>${out}</strong>`;
    if (on('i')) out = `<em>${out}</em>`;
    if (on('u')) out = `<u>${out}</u>`;
    if (on('strike')) out = `<s>${out}</s>`;
    const color = attr(kid(pr, 'color'), 'val');
    if (color && /^[0-9a-f]{6}$/i.test(color) && color.toLowerCase() !== '000000') out = `<span style="color:#${color}">${out}</span>`;
    return out;
  };

  const inline = (p: Element): string =>
    Array.from(p.children)
      .map((c) => {
        if (c.localName === 'r') return run(c);
        if (c.localName === 'hyperlink') {
          const id = Array.from(c.attributes).find((a) => a.localName === 'id')?.value;
          const href = id ? rl.get(id)?.target : undefined;
          const inner = kids(c, 'r').map(run).join('');
          return href && /^https?:\/\//i.test(href) ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : inner;
        }
        return '';
      })
      .join('');

  const para = (p: Element): { html: string; list?: { ordered: boolean; level: number } } => {
    const ppr = kid(p, 'pPr');
    const style = attr(kid(ppr, 'pStyle'), 'val') ?? '';
    const name = styleName.get(style) ?? style.toLowerCase();
    const jc = attr(kid(ppr, 'jc'), 'val');
    const align = jc === 'center' ? 'center' : jc === 'right' || jc === 'end' ? 'right' : jc === 'both' ? 'justify' : '';
    const content = inline(p);
    const num = kid(ppr, 'numPr');
    const heading = /^(heading|заголовок)\s*(\d)/.exec(name);
    const st = align ? ` style="text-align:${align}"` : '';
    if (heading) return { html: `<h${Math.min(6, Number(heading[2]) + 0)}${st}>${content || '&nbsp;'}</h${Math.min(6, Number(heading[2]) + 0)}>` };
    if (name === 'title' || name === 'название') return { html: `<h1${st}>${content}</h1>` };
    if (num && content) {
      const level = Number(attr(kid(num, 'ilvl'), 'val') ?? 0);
      const fmt = numFmt.get(`${attr(kid(num, 'numId'), 'val')}:${level}`) ?? 'bullet';
      return { html: `<li${st}>${content}</li>`, list: { ordered: fmt !== 'bullet' && fmt !== 'none', level } };
    }
    return { html: content ? `<p${st}>${content}</p>` : '<p class="gap"></p>' };
  };

  const blocks = (parent: Element): string => {
    let out = '';
    let open: { ordered: boolean; level: number } | null = null;
    const close = () => {
      if (open) out += open.ordered ? '</ol>' : '</ul>';
      open = null;
    };
    for (const el of Array.from(parent.children)) {
      if (el.localName === 'p') {
        const r = para(el);
        if (r.list) {
          if (!open || open.ordered !== r.list.ordered) {
            close();
            out += r.list.ordered ? '<ol>' : '<ul>';
            open = r.list;
          }
          out += r.html.replace('<li', `<li style="margin-left:${r.list.level * 1.4}rem"`);
        } else {
          close();
          out += r.html;
        }
      } else if (el.localName === 'tbl') {
        close();
        const rows = kids(el, 'tr')
          .map((tr) => `<tr>${kids(tr, 'tc').map((tc) => `<td${Number(attr(kid(kid(tc, 'tcPr'), 'gridSpan'), 'val')) > 1 ? ` colspan="${attr(kid(kid(tc, 'tcPr'), 'gridSpan'), 'val')}"` : ''}>${blocks(tc)}</td>`).join('')}</tr>`)
          .join('');
        out += `<table>${rows}</table>`;
      } else if (el.localName === 'sdt') {
        const c = kid(el, 'sdtContent');
        if (c) {
          close();
          out += blocks(c);
        }
      }
    }
    close();
    return out;
  };

  return [{ title: 'Документ', html: blocks(body) }];
}

// ---------------------------------------------------------------- pptx

function pptx(files: Map<string, Uint8Array>): Part[] {
  const names = [...files.keys()].filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')));
  if (!names.length) throw new Error('В презентации нет слайдов.');
  return names.map((n, i) => {
    const doc = xml(files, n);
    const rl = rels(files, n.replace('slides/', 'slides/_rels/') + '.rels', 'ppt/slides/');
    let html = '';
    const tree = doc?.getElementsByTagNameNS('*', 'spTree')[0];
    for (const el of Array.from(tree?.children ?? [])) {
      if (el.localName === 'sp') {
        const ph = Array.from(el.getElementsByTagNameNS('*', 'ph'))[0];
        const isTitle = ['title', 'ctrTitle'].includes(attr(ph, 'type') ?? '');
        const paras = Array.from(el.getElementsByTagNameNS('*', 'p'))
          .map((p) => ({ text: Array.from(p.getElementsByTagNameNS('*', 't')).map((t) => t.textContent ?? '').join(''), bullet: !!kid(kid(p, 'pPr'), 'buChar') || Number(attr(kid(p, 'pPr'), 'lvl') ?? 0) > 0 }))
          .filter((p) => p.text.trim());
        if (!paras.length) continue;
        html += isTitle ? `<h2>${paras.map((p) => esc(p.text)).join('<br>')}</h2>` : paras.map((p) => (p.bullet ? `<p class="b">${esc(p.text)}</p>` : `<p>${esc(p.text)}</p>`)).join('');
      } else if (el.localName === 'pic') {
        const b = Array.from(el.getElementsByTagNameNS('*', 'blip'))[0];
        const id = Array.from(b?.attributes ?? []).find((a) => a.localName === 'embed')?.value;
        const src = id && rl.get(id) ? dataUrl(files, rl.get(id)!.target) : null;
        if (src) html += `<img src="${src}" alt="">`;
      } else if (el.localName === 'graphicFrame') {
        const rows = Array.from(el.getElementsByTagNameNS('*', 'tr')).map((tr) => `<tr>${Array.from(tr.getElementsByTagNameNS('*', 'tc')).map((tc) => `<td>${esc(Array.from(tc.getElementsByTagNameNS('*', 't')).map((t) => t.textContent ?? '').join(' '))}</td>`).join('')}</tr>`);
        if (rows.length) html += `<table>${rows.join('')}</table>`;
      }
    }
    return { title: `Слайд ${i + 1}`, html: html || '<p class="gap"></p>' };
  });
}

// ---------------------------------------------------------------- xlsx

function colIndex(ref: string): number {
  let n = 0;
  for (const ch of /^[A-Z]+/.exec(ref)?.[0] ?? '') n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

function xlsx(files: Map<string, Uint8Array>): Part[] {
  const shared: string[] = [];
  const ss = xml(files, 'xl/sharedStrings.xml');
  for (const si of Array.from(ss?.getElementsByTagNameNS('*', 'si') ?? [])) shared.push(Array.from(si.getElementsByTagNameNS('*', 't')).map((t) => t.textContent ?? '').join(''));
  const wb = xml(files, 'xl/workbook.xml');
  const rl = rels(files, 'xl/_rels/workbook.xml.rels', 'xl/');
  const sheets = Array.from(wb?.getElementsByTagNameNS('*', 'sheet') ?? []);
  const MAX_ROWS = 300;
  const MAX_COLS = 40;
  return sheets
    .map((s, i) => {
      const id = Array.from(s.attributes).find((a) => a.localName === 'id')?.value ?? '';
      const doc = xml(files, rl.get(id)?.target ?? `xl/worksheets/sheet${i + 1}.xml`);
      const rows: string[][] = [];
      for (const row of Array.from(doc?.getElementsByTagNameNS('*', 'row') ?? []).slice(0, MAX_ROWS)) {
        const cells: string[] = [];
        for (const c of kids(row, 'c')) {
          const at = colIndex(c.getAttribute('r') ?? '');
          if (at < 0 || at >= MAX_COLS) continue;
          const v = kid(c, 'v')?.textContent ?? '';
          const t = c.getAttribute('t');
          cells[at] = t === 's' ? (shared[Number(v)] ?? '') : t === 'inlineStr' ? (c.textContent ?? '') : v;
        }
        rows.push(cells);
      }
      const width = Math.max(0, ...rows.map((r) => r.length));
      const html = `<table>${rows.map((r) => `<tr>${Array.from({ length: width }, (_, k) => `<td>${esc(r[k] ?? '')}</td>`).join('')}</tr>`).join('')}</table>`;
      return { title: s.getAttribute('name') ?? `Лист ${i + 1}`, html: rows.length ? html : '<p class="gap"></p>' };
    })
    .filter((p) => p.html);
}

export async function renderOffice(bytes: Uint8Array, kind: Office['kind']): Promise<Office> {
  const files = await unzip(bytes, true);
  const parts = kind === 'docx' ? docx(files) : kind === 'pptx' ? pptx(files) : xlsx(files);
  return { kind, parts };
}
