// Слой «модель выдаёт файл»: жёсткий контракт на ответ, разбор ответа и сборка файла.
// Это не настоящий function calling: бесплатные модели его держат плохо, поэтому «инструмент write_file»
// реализован как тег <file name="...">…</file>, который мы разбираем сами и чистим от болтовни.

import { docxFile } from '../md/docx';
import type { Target } from './targets';

export const CONTRACT = (t: Target, name: string) =>
  [
    'Ты модуль генерации файлов внутри приложения, а не собеседник. Тебя читает программа, а не человек.',
    'Верни ровно один файл в таком виде:',
    `<file name="${name}">`,
    'СОДЕРЖИМОЕ ФАЙЛА',
    '</file>',
    'Вне тега <file> не пиши ничего: ни приветствий, ни «вот решение», ни пояснений, ни вопросов, ни предложений помочь.',
    `Формат: ${t.label}. Правила содержимого: ${t.rule}`,
    'Если данных для точного решения не хватает, всё равно верни файл: сделай разумные допущения и зафиксируй их внутри файла (комментарием, примечанием или абзацем «Допущения»).',
  ].join('\n');

const FENCE = /^```[\w+#-]*\r?\n([\s\S]*?)\r?\n?```\s*$/;
const CHATTER = /^(конечно|привет|здравствуйте|хорошо|разумеется|вот |ниже |держите|отлично|sure|here|of course|certainly)[^\n]*\n+/i;

/** Достаёт содержимое файла из ответа модели. Терпит потерянные теги, ограждения и вежливые вступления. */
export function parseDeliverable(raw: string): { content: string; name?: string } | null {
  let text = raw.trim();
  let name: string | undefined;
  const tag = /<file(?:\s+name="([^"]*)")?\s*>\r?\n?([\s\S]*?)(?:<\/file>|$)/i.exec(text);
  if (tag) {
    name = tag[1] || undefined;
    text = (tag[2] ?? '').trim();
  } else {
    // Нет тега: берём самый большой блок кода, если он есть, иначе срезаем вступление.
    const blocks = [...text.matchAll(/```[\w+#-]*\r?\n([\s\S]*?)```/g)].map((m) => m[1] ?? '');
    const biggest = blocks.sort((a, b) => b.length - a.length)[0];
    if (biggest && biggest.length > text.length * 0.5) text = biggest.trim();
    else text = text.replace(CHATTER, '').trim();
  }
  const fenced = FENCE.exec(text);
  if (fenced) text = (fenced[1] ?? '').trim();
  text = text.replace(/\n+\s*(если (нужн|хотите|у вас|вам|понадоб)|нужн[оа] ли|хотите|могу (также|ещё|еще)|дайте знать|надеюсь|let me know|hope this)[^\n]*$/i, '').trim();
  return text ? { content: text, name } : null;
}

type Cell = { cell_type: 'markdown' | 'code'; metadata: Record<string, never>; source: string[]; execution_count?: null; outputs?: never[] };
const lines = (s: string) => s.split('\n').map((l, i, a) => (i < a.length - 1 ? `${l}\n` : l));

/** Markdown с блоками ```python превращается в ноутбук формата nbformat 4. */
export function toNotebook(md: string): string {
  const cells: Cell[] = [];
  let prose: string[] = [];
  const flush = () => {
    const t = prose.join('\n').trim();
    if (t) cells.push({ cell_type: 'markdown', metadata: {}, source: lines(t) });
    prose = [];
  };
  let code: string[] | null = null;
  for (const line of md.split(/\r?\n/)) {
    if (code === null && /^```/.test(line)) {
      flush();
      code = [];
    } else if (code !== null && /^```\s*$/.test(line)) {
      const t = code.join('\n').replace(/\s+$/, '');
      if (t) cells.push({ cell_type: 'code', metadata: {}, execution_count: null, outputs: [], source: lines(t) });
      code = null;
    } else if (code !== null) code.push(line);
    else prose.push(line);
  }
  if (code?.length) cells.push({ cell_type: 'code', metadata: {}, execution_count: null, outputs: [], source: lines(code.join('\n')) });
  flush();
  return JSON.stringify(
    { cells, metadata: { kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' }, language_info: { name: 'python' } }, nbformat: 4, nbformat_minor: 5 },
    null,
    1,
  );
}

const slug = (s: string) =>
  s
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, '_')
    .slice(0, 48)
    .replace(/^_+|_+$/g, '') || 'work';

export const fileNameFor = (t: Target, theme: string) => `${slug(theme)}.${t.ext}`;

/** Собирает файл нужного формата из разобранного содержимого. Для .docx возвращает ещё и исходный Markdown. */
export function buildFile(t: Target, content: string, theme: string): { file: File; source?: string } {
  const name = fileNameFor(t, theme);
  if (t.kind === 'doc') {
    const f = docxFile(content, name.replace(/\.docx$/, ''), theme);
    return { file: new File([f], name, { type: f.type }), source: content };
  }
  if (t.kind === 'notebook') {
    const json = toNotebook(content);
    return { file: new File([json], name, { type: 'application/x-ipynb+json' }) };
  }
  return { file: new File([content.endsWith('\n') ? content : `${content}\n`], name, { type: 'text/plain' }) };
}
