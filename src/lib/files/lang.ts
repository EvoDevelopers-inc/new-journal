import { cpp } from '@codemirror/lang-cpp';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import { sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';
import type { Extension } from '@codemirror/state';

/** Подсветка по расширению файла. Для неизвестных типов остаётся простой текст. */
export function language(ext: string): Extension[] {
  switch (ext) {
    case 'py': return [python()];
    case 'js': case 'jsx': return [javascript({ jsx: true })];
    case 'ts': case 'tsx': return [javascript({ typescript: true, jsx: true })];
    case 'java': case 'kt': return [java()];
    case 'c': case 'h': case 'cpp': case 'hpp': case 'cc': case 'cs': return [cpp()];
    case 'html': case 'htm': case 'svelte': case 'vue': return [html()];
    case 'css': case 'scss': return [css()];
    case 'json': case 'ipynb': return [json()];
    case 'md': return [markdown()];
    case 'sql': return [sql()];
    case 'xml': return [xml()];
    default: return [];
  }
}
