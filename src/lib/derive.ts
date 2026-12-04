import type { Visit } from './api';

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export type MonthPoint = { key: string; label: string; avg: number | null; attendance: number | null; lessons: number };

export function marksOf(v: Visit): number[] {
  return [v.control_work_mark, v.home_work_mark, v.lab_work_mark, v.class_work_mark, v.practical_work_mark, v.final_work_mark].filter(
    (m): m is number => typeof m === 'number',
  );
}

const present = (v: Visit) => v.status_was === 1 || v.status_was === 2;
const avgOf = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Последние `count` месяцев, заканчивая текущим. Средний балл и посещаемость считаем так же, как сайт. */
export function monthly(visits: Visit[], count = 7, now = new Date()): MonthPoint[] {
  const out: MonthPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const rows = visits.filter((v) => v.date_visit.startsWith(key));
    const marks = rows.flatMap(marksOf);
    out.push({
      key,
      label: MONTHS[d.getMonth()] ?? key,
      avg: avgOf(marks),
      attendance: rows.length ? Math.round((100 * rows.filter(present).length) / rows.length) : null,
      lessons: rows.length,
    });
  }
  return out;
}

/** Последнее значение ряда и его отличие от предыдущего непустого. */
export function trend(values: (number | null)[]): { current: number | null; delta: number | null } {
  const real = values.filter((v): v is number => v !== null);
  const current = real.at(-1) ?? null;
  const previous = real.at(-2) ?? null;
  return { current, delta: current !== null && previous !== null ? current - previous : null };
}

export type Day = { date: string; present: number; late: number; absent: number; marks: number[] };

/** Посещаемость по дням для календаря-теплокарты. */
export function byDay(visits: Visit[]): Map<string, Day> {
  const days = new Map<string, Day>();
  for (const v of visits) {
    const d = days.get(v.date_visit) ?? { date: v.date_visit, present: 0, late: 0, absent: 0, marks: [] };
    if (v.status_was === 1) d.present++;
    else if (v.status_was === 2) d.late++;
    else if (v.status_was === 0) d.absent++;
    d.marks.push(...marksOf(v));
    days.set(v.date_visit, d);
  }
  return days;
}

/** Все занятия по предмету, свежие сверху. */
export function lessonsOf(visits: Visit[], subject: string): Visit[] {
  return visits.filter((v) => v.spec_name === subject).sort((a, b) => b.date_visit.localeCompare(a.date_visit) || b.lesson_number - a.lesson_number);
}

export type SubjectStat = { name: string; avg: number | null; attendance: number; lessons: number; marks: number; last: number | null };

export function bySubject(visits: Visit[]): SubjectStat[] {
  const groups = new Map<string, Visit[]>();
  for (const v of visits) groups.set(v.spec_name, [...(groups.get(v.spec_name) ?? []), v]);
  return [...groups]
    .map(([name, rows]) => {
      const marks = rows.flatMap(marksOf);
      const sorted = [...rows].sort((a, b) => b.date_visit.localeCompare(a.date_visit));
      const last = sorted.map(marksOf).find((m) => m.length)?.at(-1) ?? null;
      return {
        name,
        avg: avgOf(marks),
        attendance: Math.round((100 * rows.filter(present).length) / rows.length),
        lessons: rows.length,
        marks: marks.length,
        last,
      };
    })
    .sort((a, b) => b.lessons - a.lessons);
}

/** Убирает месяцы без данных в начале ряда, чтобы график не начинался с пустоты. Хотя бы 2 точки оставляем. */
export function trimLead<T>(rows: T[], hasData: (r: T) => boolean): T[] {
  const first = rows.findIndex(hasData);
  if (first <= 0) return rows;
  return rows.slice(Math.min(first, Math.max(rows.length - 2, 0)));
}
