// Что помощник должен отдать на выходе. Для каждого формата свои правила содержимого.

export type TargetId = 'docx' | 'ipynb' | 'py' | 'cpp' | 'c' | 'java' | 'cs' | 'js' | 'html' | 'sql' | 'md' | 'txt';
export type Target = { id: TargetId; label: string; ext: string; kind: 'doc' | 'notebook' | 'code' | 'text'; rule: string };

const code = (lang: string) => `Только исходный код на ${lang}, который запускается как есть. Пояснения допустимы только комментариями внутри кода. Никаких markdown-ограждений (три обратных кавычки), никаких вводных и заключительных фраз.`;

export const TARGETS: Target[] = [
  { id: 'docx', label: 'Word (.docx)', ext: 'docx', kind: 'doc', rule: 'Готовый документ в Markdown: заголовки через #, списки, таблицы, **выделение**. Без вступления вроде «Вот документ» и без вопросов в конце. Если нужен титульный лист, оформи его заголовком.' },
  { id: 'ipynb', label: 'Notebook (.ipynb)', ext: 'ipynb', kind: 'notebook', rule: 'Содержимое ноутбука как Markdown: пояснения обычным текстом и заголовками, код только в блоках ```python. Каждый такой блок станет ячейкой кода, остальной текст ячейкой Markdown. Ячейки должны выполняться сверху вниз.' },
  { id: 'py', label: 'Python (.py)', ext: 'py', kind: 'code', rule: code('Python 3') },
  { id: 'cpp', label: 'C++ (.cpp)', ext: 'cpp', kind: 'code', rule: code('C++17') },
  { id: 'c', label: 'C (.c)', ext: 'c', kind: 'code', rule: code('C') },
  { id: 'java', label: 'Java (.java)', ext: 'java', kind: 'code', rule: code('Java') },
  { id: 'cs', label: 'C# (.cs)', ext: 'cs', kind: 'code', rule: code('C#') },
  { id: 'js', label: 'JavaScript (.js)', ext: 'js', kind: 'code', rule: code('JavaScript') },
  { id: 'html', label: 'HTML (.html)', ext: 'html', kind: 'code', rule: code('HTML с CSS и JS внутри одного файла') },
  { id: 'sql', label: 'SQL (.sql)', ext: 'sql', kind: 'code', rule: code('SQL') },
  { id: 'md', label: 'Markdown (.md)', ext: 'md', kind: 'text', rule: 'Текст в Markdown без вступлений и вопросов в конце.' },
  { id: 'txt', label: 'Текст (.txt)', ext: 'txt', kind: 'text', rule: 'Обычный текст без разметки, без вступлений и вопросов в конце.' },
];

export const target = (id: TargetId): Target => TARGETS.find((t) => t.id === id) ?? TARGETS[0]!;
