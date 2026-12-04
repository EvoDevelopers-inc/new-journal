import type { Homework } from './api';
import { plural } from './utils';

export type Tone = 'bad' | 'warn' | 'info' | 'ok' | 'muted';

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const DAY = 86_400_000;

/** Дней до срока: отрицательное число значит просрочено. */
export function daysLeft(dueIso: string, now = new Date()): number {
  return Math.round((startOfDay(new Date(dueIso)) - startOfDay(now)) / DAY);
}

export function dueLabel(dueIso: string): { text: string; tone: Tone; bucket: Bucket } {
  const d = daysLeft(dueIso);
  if (d < 0) return { text: `просрочено на ${-d} ${plural(-d, 'день', 'дня', 'дней')}`, tone: 'bad', bucket: 'overdue' };
  if (d === 0) return { text: 'сегодня', tone: 'warn', bucket: 'today' };
  if (d === 1) return { text: 'завтра', tone: 'warn', bucket: 'tomorrow' };
  if (d <= 7) return { text: `через ${d} ${plural(d, 'день', 'дня', 'дней')}`, tone: 'info', bucket: 'week' };
  return { text: `через ${d} ${plural(d, 'день', 'дня', 'дней')}`, tone: 'muted', bucket: 'later' };
}

export type Bucket = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later';
export const BUCKETS: { key: Bucket; title: string }[] = [
  { key: 'overdue', title: 'Просрочено' },
  { key: 'today', title: 'Сегодня' },
  { key: 'tomorrow', title: 'Завтра' },
  { key: 'week', title: 'На этой неделе' },
  { key: 'later', title: 'Позже' },
];

export function statusMeta(status: number): { label: string; tone: Tone } {
  switch (status) {
    case 0:
      return { label: 'Просрочено', tone: 'bad' };
    case 1:
      return { label: 'Проверено', tone: 'ok' };
    case 2:
      return { label: 'На проверке', tone: 'warn' };
    case 3:
      return { label: 'К выполнению', tone: 'info' };
    default:
      return { label: 'Удалено', tone: 'muted' };
  }
}

export const toneText: Record<Tone, string> = {
  bad: 'text-bad',
  warn: 'text-warn',
  info: 'text-info',
  ok: 'text-ok',
  muted: 'text-muted',
};
export const toneChip: Record<Tone, string> = {
  bad: 'bg-bad/10 text-bad',
  warn: 'bg-warn/10 text-warn',
  info: 'bg-info/10 text-info',
  ok: 'bg-ok/10 text-ok',
  muted: 'bg-raised text-muted',
};

export const markTone = (m: number | null | undefined): Tone => (m == null ? 'muted' : m >= 4.5 ? 'ok' : m >= 3.5 ? 'warn' : 'bad');

/** Срочные сверху: сначала самые давние просрочки, затем ближайшие сроки. */
export const byUrgency = (a: Homework, b: Homework) => a.completion_time.localeCompare(b.completion_time);

/**
 * Лёгкая очистка HTML новостей: убираем скрипты, фреймы, обработчики событий и опасные ссылки.
 * Результат вставляется через {@html}, поэтому всё лишнее вырезаем заранее.
 */
export function safeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,iframe,object,embed,link,meta,form').forEach((n) => n.remove());
  doc.body.querySelectorAll('*').forEach((el) => {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith('on') || name === 'style' || ((name === 'href' || name === 'src') && val.startsWith('javascript:'))) el.removeAttribute(attr.name);
    }
    if (el.tagName === 'A') {
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer');
    }
  });
  return doc.body.innerHTML;
}
