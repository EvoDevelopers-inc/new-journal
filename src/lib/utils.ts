import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

const dayFmt = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' });
const weekdayFmt = new Intl.DateTimeFormat('ru', { weekday: 'long' });
const shortFmt = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short' });

export const formatDay = (iso: string) => dayFmt.format(new Date(iso));
export const formatShort = (iso: string) => shortFmt.format(new Date(iso));
export const weekday = (iso: string) => weekdayFmt.format(new Date(iso));

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'Доброй ночи';
  if (h < 12) return 'Доброе утро';
  if (h < 18) return 'Добрый день';
  return 'Добрый вечер';
}

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** «Збаранский Артём» → «Артём». Если одно слово, вернём его. */
export function firstName(full: string): string {
  const parts = full.trim().split(/\s+/);
  return parts[1] ?? parts[0] ?? '';
}
