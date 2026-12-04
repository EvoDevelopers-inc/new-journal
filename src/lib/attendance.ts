import type { Lesson, Visit } from './api';

// План посещаемости: сколько пар можно пропустить за горизонт, чтобы по каждому предмету остаться не ниже порога.
// Считаем так же, как сайт: «был» и «опоздал» идут в плюс, пропуск в минус. Пары без отметки в историю не входят.

export type PlanLesson = { date: string; lesson: number; start: string; verdict: 'must' | 'free' };
export type SubjectPlan = {
  name: string;
  attended: number;
  total: number;
  /** Процент сейчас, null если отметок ещё нет. */
  pct: number | null;
  future: PlanLesson[];
  /** Сколько из будущих пар надо отсидеть. */
  must: number;
  /** Сколько можно пропустить. */
  skip: number;
  /** Дотянет ли предмет до порога, даже если ходить на все пары. */
  reachable: boolean;
  /** Процент после горизонта, если пропустить ровно `skip` пар. */
  after: number;
  /** Процент после горизонта при полной посещаемости. */
  best: number;
};
export type Plan = { subjects: SubjectPlan[]; attended: number; total: number; future: number; must: number; skip: number; nowPct: number | null; afterPct: number | null };

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const pctOf = (a: number, t: number) => (t > 0 ? (100 * a) / t : 0);

export function planAttendance(visits: Visit[], lessons: Lesson[], opts: { min: number; days: number; now?: Date }): Plan {
  const now = opts.now ?? new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const nowHm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + opts.days);
  const endIso = `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`;

  const marked = new Set(visits.filter((v) => v.status_was !== null).map((v) => `${v.date_visit}#${v.lesson_number}`));
  const stats = new Map<string, { name: string; attended: number; total: number }>();
  for (const v of visits) {
    if (v.status_was === null) continue;
    const k = norm(v.spec_name);
    const s = stats.get(k) ?? { name: v.spec_name, attended: 0, total: 0 };
    s.total++;
    if (v.status_was === 1 || v.status_was === 2) s.attended++;
    stats.set(k, s);
  }

  const future = new Map<string, PlanLesson[]>();
  const names = new Map<string, string>();
  const seen = new Set<string>();
  for (const l of lessons) {
    const id = `${l.date}#${l.lesson}`;
    if (seen.has(id) || marked.has(id)) continue;
    seen.add(id);
    if (l.date < today || l.date > endIso) continue;
    if (l.date === today && l.finished_at && l.finished_at.slice(0, 5) < nowHm) continue;
    const k = norm(l.subject_name);
    names.set(k, l.subject_name);
    future.set(k, [...(future.get(k) ?? []), { date: l.date, lesson: l.lesson, start: l.started_at?.slice(0, 5) ?? '', verdict: 'free' }]);
  }

  const keys = new Set([...stats.keys(), ...future.keys()]);
  const subjects: SubjectPlan[] = [...keys].map((k) => {
    const s = stats.get(k) ?? { name: names.get(k) ?? k, attended: 0, total: 0 };
    const f = (future.get(k) ?? []).sort((a, b) => a.date.localeCompare(b.date) || a.lesson - b.lesson);
    const n = f.length;
    const need = Math.ceil((opts.min / 100) * (s.total + n) - s.attended - 1e-9);
    const must = Math.min(n, Math.max(0, need));
    f.forEach((l, i) => (l.verdict = i < must ? 'must' : 'free'));
    return {
      name: s.name,
      attended: s.attended,
      total: s.total,
      pct: s.total ? Math.round(pctOf(s.attended, s.total)) : null,
      future: f,
      must,
      skip: n - must,
      reachable: need <= n,
      after: Math.round(pctOf(s.attended + must, s.total + n)),
      best: Math.round(pctOf(s.attended + n, s.total + n)),
    };
  });
  // Сначала предметы, где пропускать нельзя, затем по убыванию резерва.
  subjects.sort((a, b) => Number(!a.reachable) - Number(!b.reachable) || b.must / (b.future.length || 1) - a.must / (a.future.length || 1) || b.skip - a.skip);

  const attended = subjects.reduce((x, s) => x + s.attended, 0);
  const total = subjects.reduce((x, s) => x + s.total, 0);
  const fut = subjects.reduce((x, s) => x + s.future.length, 0);
  const must = subjects.reduce((x, s) => x + s.must, 0);
  return {
    subjects: subjects.filter((s) => s.future.length || s.total),
    attended,
    total,
    future: fut,
    must,
    skip: fut - must,
    nowPct: total ? Math.round(pctOf(attended, total)) : null,
    afterPct: total + fut ? Math.round(pctOf(attended + must, total + fut)) : null,
  };
}

const KEY = 'bj-att-plan';
export function loadAttSettings(): { min: number; days: number } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { min?: number; days?: number };
    return { min: v.min ?? 75, days: v.days ?? 30 };
  } catch {
    return { min: 75, days: 30 };
  }
}
export const saveAttSettings = (v: { min: number; days: number }) => localStorage.setItem(KEY, JSON.stringify(v));

export type DayVerdict = { date: string; free: string[]; partial: { name: string; skip: number; count: number }[]; must: string[] };

/** Короткий вердикт на один день: какие предметы можно пропустить, какие нельзя. */
export function dayVerdict(plan: Plan, date: string): DayVerdict {
  const out: DayVerdict = { date, free: [], partial: [], must: [] };
  for (const s of plan.subjects) {
    const count = s.future.filter((l) => l.date === date).length;
    if (!count) continue;
    if (s.skip >= count) out.free.push(s.name);
    else if (s.skip > 0) out.partial.push({ name: s.name, skip: s.skip, count });
    else out.must.push(s.name);
  }
  return out;
}

/** Ближайший день с ещё не прошедшими парами. */
export function nextLessonDay(plan: Plan): string | null {
  return plan.subjects.flatMap((s) => s.future.map((l) => l.date)).sort()[0] ?? null;
}
