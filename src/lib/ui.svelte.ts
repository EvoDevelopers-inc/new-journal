import type { Homework } from './api';

export type Sheet =
  | { type: 'homework'; item: Homework }
  | { type: 'news'; id: number; title: string }
  | { type: 'subject'; name: string }
  | { type: 'assistant' }
  | { type: 'more' };

/** Файл для большого окна просмотра: либо ссылка из журнала, либо локальный файл (можно править). */
export type FileTarget = { name: string; url?: string; file?: File; source?: string; editable?: boolean; edit?: boolean; onsave?: (file: File, source?: string) => void };

/** Глобальное состояние оболочки: открытая панель, палитра команд, справка. */
export const ui = $state<{ sheet: Sheet | null; palette: boolean; help: boolean; file: FileTarget | null; portal: HTMLElement | undefined }>({
  sheet: null,
  palette: false,
  help: false,
  file: null,
  portal: undefined,
});

export const openSheet = (sheet: Sheet) => {
  ui.palette = false;
  ui.sheet = sheet;
};
export const closeSheet = () => (ui.sheet = null);
export const openFile = (file: FileTarget) => (ui.file = file);
export const closeFile = () => (ui.file = null);
