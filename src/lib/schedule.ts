import type { Lesson } from './api';

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseIso = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const mondayOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
export const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Занятия из нескольких месячных ответов без дублей (неделя и сетка месяца пересекают границы месяцев). */
export function merge(...lists: (Lesson[] | undefined)[]): Lesson[] {
  const map = new Map<string, Lesson>();
  for (const l of lists.flat()) if (l) map.set(`${l.date}#${l.lesson}`, l);
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date) || a.lesson - b.lesson);
}

export function span(n: number): string {
  const h = Math.floor(n / 60);
  const m = n % 60;
  return h ? (m ? `${h} ч ${m} мин` : `${h} ч`) : `${m} мин`;
}
