// Мост между редактором (Cursor, Claude) и журналом. Расширение опрашивает локальный MCP-сервер (mcp/server.mjs),
// выполняет его команды со своей сессией и отдаёт результат. Токен журнала сервер не видит.

import { api, ApiError, type Homework, type Lesson } from './api';
import { planAttendance } from './attendance';
import { data, hwKey, refreshHomework } from './data';
import { bySubject, marksOf, monthly } from './derive';
import { statusMeta } from './homework';
import { call, readMaterial } from './opencode.svelte';
import { session } from './session.svelte';

const STORE = 'bj-mcp';

export const bridge = $state<{ enabled: boolean; port: number; secret: string; allowWrite: boolean; status: 'off' | 'ok' | 'down'; error: string; loaded: boolean; last: string }>({
  enabled: false,
  port: 47831,
  secret: '',
  allowWrite: false,
  status: 'off',
  error: '',
  loaded: false,
  last: '',
});

const ready = chrome.storage.local.get(STORE).then((s) => {
  const v = s[STORE] as Partial<typeof bridge> | undefined;
  if (v) {
    bridge.enabled = !!v.enabled;
    bridge.port = v.port ?? 47831;
    bridge.secret = v.secret ?? '';
    bridge.allowWrite = !!v.allowWrite;
  }
  bridge.loaded = true;
});

export async function configureBridge(patch: Partial<Pick<typeof bridge, 'enabled' | 'port' | 'secret' | 'allowWrite'>>): Promise<void> {
  Object.assign(bridge, patch);
  bridge.error = '';
  await chrome.storage.local.set({ [STORE]: { enabled: bridge.enabled, port: bridge.port, secret: bridge.secret, allowWrite: bridge.allowWrite } });
}

// ---------------------------------------------------------------- инструменты

type Args = Record<string, unknown>;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

const brief = (h: Homework) => ({
  id: h.id,
  kind: h.kind ?? 'hw',
  theme: h.theme,
  subject: h.name_spec,
  teacher: h.fio_teach,
  issued: h.creation_time,
  due: h.completion_time,
  status: statusMeta(h.status).label,
  status_code: h.status,
  mark: h.homework_stud?.mark ?? null,
  has_material: !!h.file_path,
});

const SCOPES = { active: [3, 0], review: [2], done: [1], all: [3, 0, 2, 1] } as const;

async function load(statuses: readonly (0 | 1 | 2 | 3)[]): Promise<Homework[]> {
  const stores = statuses.map((s) => data.hw(s));
  await Promise.all(stores.map(async (s) => (await s.init(), await s.all())));
  return stores.flatMap((s) => s.items);
}

async function find(id: number, kind: unknown): Promise<Homework> {
  const k = kind === 'lab' ? 'lab' : 'hw';
  const all = await load([3, 0, 2, 1]);
  const h = all.find((x) => hwKey(x) === `${k}:${id}`) ?? all.find((x) => x.id === id);
  if (!h) throw new Error(`Задание ${k}:${id} не найдено.`);
  return h;
}

function needWrite(): void {
  if (!bridge.allowWrite) throw new Error('Запись выключена. Включите «Разрешить сдачу и удаление работ» в Профиль → Помощник → Редактор (MCP) и повторите.');
}

const fromBase64 = (b64: string) => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
};

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function lessonsFrom(from: Date, days: number): Promise<Lesson[]> {
  const end = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  const months = new Map<string, Date>();
  for (let d = new Date(from); d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)) months.set(`${d.getFullYear()}-${d.getMonth()}`, new Date(d.getFullYear(), d.getMonth(), 15));
  months.set(`${end.getFullYear()}-${end.getMonth()}`, new Date(end.getFullYear(), end.getMonth(), 15));
  const lists = await Promise.all([...months.values()].map((m) => api.schedule(m)));
  const seen = new Set<string>();
  return lists
    .flat()
    .filter((l) => (seen.has(`${l.date}#${l.lesson}`) ? false : (seen.add(`${l.date}#${l.lesson}`), true)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.lesson - b.lesson);
}

async function tool(name: string, a: Args): Promise<unknown> {
  switch (name) {
    case 'journal_status': {
      const u = await api.userInfo();
      return { connected: true, student: u.full_name, group: u.group_name ?? session.group, write_allowed: bridge.allowWrite, today: iso(new Date()) };
    }
    case 'list_homework': {
      const scope = (str(a.status) || 'active') as keyof typeof SCOPES;
      let rows = await load(SCOPES[scope] ?? SCOPES.active);
      const kind = str(a.kind);
      if (kind === 'hw' || kind === 'lab') rows = rows.filter((h) => (h.kind ?? 'hw') === kind);
      const words = str(a.query).toLowerCase().split(/\s+/).filter(Boolean);
      if (words.length) rows = rows.filter((h) => words.every((w) => `${h.theme} ${h.name_spec} ${h.fio_teach} ${h.comment ?? ''} ${h.completion_time}`.toLowerCase().includes(w)));
      rows = [...rows].sort((x, y) => x.completion_time.localeCompare(y.completion_time));
      const limit = num(a.limit, 30);
      return { total: rows.length, items: rows.slice(0, limit).map(brief) };
    }
    case 'get_homework': {
      const h = await find(num(a.id, 0), a.kind);
      return {
        ...brief(h),
        description: h.comment ?? '',
        material_url: h.file_path,
        submission: h.homework_stud ? { filename: h.homework_stud.filename, file_url: h.homework_stud.file_path, answer: h.homework_stud.stud_answer, mark: h.homework_stud.mark, submitted: h.homework_stud.creation_time } : null,
        teacher_feedback: h.homework_comment ? { text: h.homework_comment.text_comment, attachment_url: h.homework_comment.attachment_path, updated: h.homework_comment.date_updated } : null,
      };
    }
    case 'read_material': {
      const h = await find(num(a.id, 0), a.kind);
      if (!h.file_path) throw new Error('У задания нет файла материалов.');
      return await readMaterial(h.file_path);
    }
    case 'read_submission': {
      const h = await find(num(a.id, 0), a.kind);
      const url = h.homework_stud?.file_path;
      if (!url) throw new Error('Работа ещё не сдана или к ней не приложен файл.');
      return await readMaterial(url);
    }
    case 'submit_homework': {
      needWrite();
      const h = await find(num(a.id, 0), a.kind);
      const f = a.file as { name?: string; base64?: string } | undefined;
      const file = f?.base64 ? new File([fromBase64(f.base64) as BlobPart], f.name || 'work') : null;
      const answer = str(a.answer);
      if (!file && !answer.trim()) throw new Error('Нечего сдавать: нужен файл или текст ответа.');
      await api.submitHomework({ id: h.id, file, answer, hours: Math.min(23, num(a.hours, 0)), minutes: Math.min(59, num(a.minutes, 0)) }, () => {});
      void refreshHomework();
      return { ok: true, submitted: brief(h).theme, file: file?.name ?? null };
    }
    case 'delete_submission': {
      needWrite();
      const h = await find(num(a.id, 0), a.kind);
      await api.deleteHomework(h.id);
      void refreshHomework();
      return { ok: true, withdrawn: h.theme };
    }
    case 'get_schedule': {
      const from = str(a.from) ? new Date(`${str(a.from)}T00:00`) : new Date();
      const days = num(a.days, 7);
      const start = iso(from);
      const end = iso(new Date(from.getFullYear(), from.getMonth(), from.getDate() + days));
      return (await lessonsFrom(from, days)).filter((l) => l.date >= start && l.date <= end).map((l) => ({ date: l.date, lesson: l.lesson, from: l.started_at, to: l.finished_at, subject: l.subject_name, teacher: l.teacher_name, room: l.room_name }));
    }
    case 'get_progress': {
      const [visits, exams] = await Promise.all([api.visits(), api.exams()]);
      const marks = visits
        .map((v) => ({ date: v.date_visit, subject: v.spec_name, marks: marksOf(v), theme: v.lesson_theme }))
        .filter((m) => m.marks.length)
        .sort((x, y) => y.date.localeCompare(x.date))
        .slice(0, 20);
      return { subjects: bySubject(visits), months: monthly(visits, 12), recent_marks: marks, exams: exams.map((e) => ({ date: e.date, subject: e.spec, mark: e.mark, teacher: e.teacher })) };
    }
    case 'get_attendance_plan': {
      const days = num(a.days, 30);
      const [visits, lessons] = await Promise.all([api.visits(), lessonsFrom(new Date(), days)]);
      const plan = planAttendance(visits, lessons, { min: num(a.min, 75), days });
      return {
        now_percent: plan.nowPct,
        after_percent: plan.afterPct,
        lessons_ahead: plan.future,
        can_skip: plan.skip,
        must_attend: plan.must,
        subjects: plan.subjects.filter((s) => s.future.length).map((s) => ({ subject: s.name, now_percent: s.pct, can_skip: s.skip, must_attend: s.must, reachable: s.reachable, lessons: s.future.map((l) => ({ date: l.date, start: l.start, verdict: l.verdict })) })),
      };
    }
    default:
      throw new Error(`Неизвестный инструмент: ${name}`);
  }
}

// ---------------------------------------------------------------- цикл опроса

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let running = false;

async function execute(job: { id: string; tool: string; args?: Args }): Promise<void> {
  const base = { op: 'bridge-result', port: bridge.port, secret: bridge.secret, id: job.id };
  bridge.last = job.tool;
  try {
    const result = await tool(job.tool, job.args ?? {});
    await call({ ...base, ok: true, result });
  } catch (e) {
    const error = e instanceof ApiError || e instanceof Error ? e.message : String(e);
    await call({ ...base, ok: false, error }).catch(() => {});
  }
}

/** Запускается один раз при старте приложения; сам ждёт, пока мост включат в настройках. */
export function startBridge(): void {
  if (running) return;
  running = true;
  void (async () => {
    await ready;
    for (;;) {
      if (!bridge.enabled || !bridge.secret) {
        bridge.status = 'off';
        await sleep(1500);
        continue;
      }
      try {
        const r = (await call({ op: 'bridge-poll', port: bridge.port, secret: bridge.secret })) as { job?: { id: string; tool: string; args?: Args } | null };
        bridge.status = 'ok';
        bridge.error = '';
        if (r.job) void execute(r.job);
      } catch (e) {
        bridge.status = 'down';
        bridge.error = e instanceof Error ? e.message : String(e);
        await sleep(4000);
      }
    }
  })();
}
