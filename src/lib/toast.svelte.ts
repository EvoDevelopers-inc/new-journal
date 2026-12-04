export type Toast = { id: number; kind: 'success' | 'error' | 'info'; text: string };

export const toasts = $state<Toast[]>([]);
let seq = 0;

function push(kind: Toast['kind'], text: string, ms = 4200): void {
  const id = ++seq;
  toasts.push({ id, kind, text });
  window.setTimeout(() => dismiss(id), ms);
}

export function dismiss(id: number): void {
  const i = toasts.findIndex((t) => t.id === id);
  if (i >= 0) toasts.splice(i, 1);
}

export const toast = {
  success: (text: string) => push('success', text),
  error: (text: string) => push('error', text, 6500),
  info: (text: string) => push('info', text),
};
