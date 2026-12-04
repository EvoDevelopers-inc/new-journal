// Клиент API журнала. Эндпоинты и формы ответов сняты с живого сайта и из его JS-модулей.
// Токен приходит из MAIN-world хука (src/hook/main-world.ts) и хранится только в памяти.

const BASE = 'https://msapi.top-academy.ru/api/v2';

export type Lesson = {
  date: string;
  lesson: number;
  started_at: string;
  finished_at: string;
  teacher_name: string;
  subject_name: string;
  room_name: string;
};

export type Visit = {
  date_visit: string;
  lesson_number: number;
  /** 0 пропуск, 1 был, 2 опоздал, null отметки ещё нет */
  status_was: number | null;
  spec_id: number;
  spec_name: string;
  teacher_name: string;
  lesson_theme: string;
  control_work_mark: number | null;
  home_work_mark: number | null;
  lab_work_mark: number | null;
  class_work_mark: number | null;
  practical_work_mark: number | null;
  final_work_mark: number | null;
};

export type Exam = {
  teacher: string;
  mark: number;
  date: string;
  spec: string;
  exam_id: number;
  comment_teach: string | null;
};

/** 0 просрочено, 1 проверено, 2 на проверке, 3 текущие. Для счётчиков: 4 всего. */
export type HomeworkStatus = 0 | 1 | 2 | 3;

export type HomeworkStud = {
  id: number;
  filename: string | null;
  file_path: string | null;
  mark: number | null;
  creation_time: string;
  stud_answer: string | null;
  auto_mark: boolean;
};

export type HomeworkComment = { text_comment: string | null; attachment: string | null; attachment_path: string | null; date_updated: string | null };

export type Homework = {
  id: number;
  fio_teach: string;
  theme: string;
  completion_time: string;
  creation_time: string;
  overdue_time: string;
  /** Файл-задание от преподавателя: ссылка на fs.top-academy.ru */
  file_path: string | null;
  comment: string | null;
  name_spec: string;
  status: number;
  homework_stud: HomeworkStud | null;
  /** Ответ преподавателя на сданную работу: текст и необязательное вложение. */
  homework_comment: HomeworkComment | null;
  /** Картинка-обложка карточки в оригинальном журнале. */
  cover_image?: string | null;
  /** Домашнее задание или лабораторная работа: у них один формат, но разные списки на сервере. */
  kind?: 'hw' | 'lab';
};

export type Counter = { counter_type: number; counter: number };
export type Leader = { amount: number; id: number; full_name: string; photo_path: string; position: number };
export type Rank = { totalCount: number | null; studentPosition: number; weekDiff: number; monthDiff: number };
export type NewsItem = { id_bbs: number; theme: string; time: string; viewed: boolean };
export type NewsDetail = { id_bbs: number; theme: string; text_bbs: string; is_viewed: boolean; time?: string };
export type Achievement = { id: number; translate_key: string; is_active: boolean; achieve_points: { id: number; points_count: number }[] };
export type Activity = {
  date: string;
  action: number;
  current_point: number;
  point_types_id: number;
  point_types_name: string;
  achievements_id: number;
  achievements_name: string;
  achievements_type: number;
};
export type UserInfo = {
  student_id: number;
  current_group_id: number;
  full_name: string;
  group_name: string;
  stream_name: string;
  level: number;
  photo: string;
  achieves_count: number;
  gaming_points: { new_gaming_point_types__id: number; points: number }[];
  birthday: string;
  age: number;
  registration_date: string;
  last_date_visit: string;
  study_form_short_name: string;
  visibility: { is_debtor: boolean };
};
export type LibraryCount = { material_type_id: number; materials_count: number; new_count: number; recommended_count: number };
export type Material = {
  material_id: number;
  theme: string;
  description: string;
  material_type: number;
  name_spec: string;
  is_new_material: boolean;
  date: string;
  link: string;
  download_url: string;
  cover_image: string | null;
  filename: string | null;
};
export type Review = { date: string; message: string; spec: string; full_spec: string; teacher: string };
export type PaymentInfo = {
  online_link: string | null;
  full_name: string;
  payment: { amount_next: number; amount_to_pay: number; amount_debt: number | null; pay_date_start: string; purpose_of_payment: string } | null;
  has_invoice_access: boolean;
  online_link_has: boolean;
};
/** 0 запланирован, 1 просрочен */
export type PaySchedule = { id: number; description: string; price: number; payment_date: string; status: number };
export type PayHistory = { date: string; amount: number; description: string; type: number };
export type Profile = {
  /** Поле в API называется с опечаткой ful_name; на всякий случай читаем и full_name. */
  ful_name?: string;
  full_name?: string;
  address: string;
  date_birth: string;
  study: string;
  email: string;
  is_email_verified: boolean;
  is_phone_verified: boolean;
  phones: { phone_type: number; phone_number: string }[];
  fill_percentage: number;
  photo_path: string;
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

let token = '';
const tokenWaiters = new Set<() => void>();

window.addEventListener('bj-token', (e) => {
  token = String((e as CustomEvent<string>).detail);
  for (const wake of tokenWaiters) wake();
  tokenWaiters.clear();
});
window.dispatchEvent(new Event('bj-token-request'));

function waitForToken(ms: number): Promise<boolean> {
  if (token) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      resolve(token !== '');
    };
    const timer = window.setTimeout(() => {
      tokenWaiters.delete(done);
      resolve(token !== '');
    }, ms);
    tokenWaiters.add(done);
  });
}

const headers = (extra?: Record<string, string>) => ({
  Authorization: `Bearer ${token}`,
  'Accept-Language': 'ru_RU, ru',
  Accept: 'application/json, text/plain, */*',
  ...extra,
});

async function request<T>(path: string, init: { method?: string; json?: unknown } = {}): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!(await waitForToken(20_000))) throw new ApiError(0, 'Не удалось получить сессию. Обновите страницу.');
    const res = await fetch(BASE + path, {
      method: init.method ?? 'GET',
      headers: headers(init.json !== undefined ? { 'Content-Type': 'application/json' } : undefined),
      body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
    });
    if (res.status === 401 && attempt === 0) {
      token = '';
      window.dispatchEvent(new Event('bj-token-request'));
      await waitForToken(6_000);
      continue;
    }
    if (!res.ok) throw new ApiError(res.status, `Ошибка ${res.status}`);
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }
  throw new ApiError(401, 'Сессия истекла. Обновите страницу.');
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

let userPromise: Promise<UserInfo> | null = null;
const userInfo = () => (userPromise ??= request<UserInfo>('/settings/user-info').catch((e) => ((userPromise = null), Promise.reject(e))));

export const HOMEWORK_PAGE_SIZE = 6;

export const api = {
  userInfo,
  schedule: (month: Date) => request<Lesson[]>(`/schedule/operations/get-month?date_filter=${iso(month)}`),
  visits: () => request<Visit[]>('/progress/operations/student-visits'),
  exams: () => request<Exam[]>('/progress/operations/student-exams'),
  news: () => request<NewsItem[]>('/news/operations/latest-news'),
  newsDetail: (id: number) => request<NewsDetail>(`/news/operations/detail-news?news_id=${id}`),
  achievements: () => request<Achievement[]>('/profile/statistic/student-achievements'),
  activity: () => request<Activity[]>('/dashboard/progress/activity'),
  leadersGroup: () => request<Leader[]>('/dashboard/progress/leader-group'),
  leadersStream: () => request<Leader[]>('/dashboard/progress/leader-stream'),
  rankGroup: () => request<Rank>('/dashboard/progress/leader-group-points'),
  rankStream: () => request<Rank>('/dashboard/progress/leader-stream-points'),
  reviews: () => request<Review[]>('/reviews/index/list'),
  paymentInfo: () => request<PaymentInfo>('/payment/operations/index'),
  paymentSchedule: () => request<PaySchedule[]>('/payment/operations/schedule'),
  paymentHistory: () => request<PayHistory[]>('/payment/operations/history'),
  profile: () => request<Profile>('/profile/operations/settings'),
  libraryCounts: () => request<LibraryCount[]>('/count/library?recommended_type=0'),
  library: (type: number) => request<Material[]>(`/library/operations/list?material_type=${type}&recommended_type=0`),
  markMaterialUsed: (id: number) => request<void>('/library/operations/set-use-material', { method: 'POST', json: { id } }),

  /** Счётчики складываем: в журнале ДЗ и лабораторные считаются отдельно, студенту нужна сумма. */
  async homeworkCounters(): Promise<Record<number, number>> {
    const gid = (await userInfo()).current_group_id;
    const [hw, lab] = await Promise.all([
      request<Counter[]>(`/count/homework?type=0&group_id=${gid}`),
      request<Counter[]>(`/count/homework?type=1&group_id=${gid}`).catch(() => [] as Counter[]),
    ]);
    const sum: Record<number, number> = {};
    for (const r of [...hw, ...lab]) sum[r.counter_type] = (sum[r.counter_type] ?? 0) + r.counter;
    return sum;
  },
  /** Одна страница: домашки и лабораторные вместе, у каждой записи метка kind. */
  async homework(status: HomeworkStatus, page: number): Promise<Homework[]> {
    const gid = (await userInfo()).current_group_id;
    const get = (type: 0 | 1, kind: 'hw' | 'lab') =>
      request<Homework[]>(`/homework/operations/list?page=${page}&status=${status}&type=${type}&group_id=${gid}`).then((rows) => rows.map((r) => ({ ...r, kind })));
    const [hw, lab] = await Promise.all([get(0, 'hw'), get(1, 'lab').catch(() => [] as Homework[])]);
    return [...hw, ...lab];
  },
  deleteHomework: (id: number) => request<void>('/homework/operations/delete', { method: 'POST', json: { id } }),

  /** Сдача работы: multipart как в оригинале. XHR нужен ради прогресса загрузки. */
  async submitHomework(args: { id: number; file: File | null; answer: string; hours: number; minutes: number }, onProgress: (p: number) => void): Promise<HomeworkStud> {
    if (!(await waitForToken(20_000))) throw new ApiError(0, 'Не удалось получить сессию. Обновите страницу.');
    return new Promise((resolve, reject) => {
      const form = new FormData();
      form.append('id', String(args.id));
      // Без файла часть `file` не добавляем: пустая строка вместо файла может ломать разбор формы на сервере.
      if (args.file) form.append('file', args.file);
      form.append('answerText', args.answer);
      form.append('spentTimeHour', String(args.hours));
      form.append('spentTimeMin', String(args.minutes));
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${BASE}/homework/operations/create`);
      for (const [k, v] of Object.entries(headers())) xhr.setRequestHeader(k, v);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
      xhr.onerror = () => reject(new ApiError(0, 'Нет соединения. Проверьте интернет и повторите.'));
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText) as HomeworkStud);
          } catch {
            resolve({} as HomeworkStud);
          }
        } else {
          let server = '';
          try {
            server = (JSON.parse(xhr.responseText) as { message?: string }).message ?? '';
          } catch {
            /* тело не JSON */
          }
          const base = xhr.status === 413 ? 'Файл слишком большой.' : `Сервер не принял работу (${xhr.status}).`;
          const hint = xhr.status >= 500 && !args.file ? ' Попробуйте приложить файл: возможно, без него сдача не принимается.' : '';
          reject(new ApiError(xhr.status, `${base}${server && xhr.status !== 413 ? ` ${server}` : ''}${hint}`));
        }
      };
      xhr.send(form);
    });
  },
};

/** Переводы названий (достижения и т.п.). Файл публичный, токен не нужен. */
export async function translations(): Promise<Record<string, string>> {
  const res = await fetch(`${BASE}/public/translations`, { headers: { 'Accept-Language': 'ru_RU, ru' } });
  return res.ok ? ((await res.json()) as Record<string, string>) : {};
}
