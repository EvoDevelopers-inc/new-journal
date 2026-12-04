import { api, HOMEWORK_PAGE_SIZE, type Homework, type HomeworkStatus, type Lesson } from './api';
import { Paged } from './paged.svelte';
import { Resource } from './resource.svelte';

/** Ленивые общие ресурсы: страницы делят один запрос, а не дёргают API повторно. */
const cache = new Map<string, Resource<unknown>>();

function shared<T>(key: string, run: () => Promise<T>): Resource<T> {
  let r = cache.get(key) as Resource<T> | undefined;
  if (!r) {
    r = new Resource(run);
    cache.set(key, r as Resource<unknown>);
  }
  return r;
}

/** id у ДЗ и лабораторных могут совпасть, поэтому ключ включает тип. */
export const hwKey = (h: Homework) => `${h.kind ?? 'hw'}:${h.id}`;

const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
const hwStores = new Map<HomeworkStatus, Paged<Homework>>();

function hw(status: HomeworkStatus): Paged<Homework> {
  let s = hwStores.get(status);
  if (!s) {
    s = new Paged((page) => api.homework(status, page), hwKey);
    hwStores.set(status, s);
  }
  return s;
}

export const data = {
  user: () => shared('user', api.userInfo),
  visits: () => shared('visits', api.visits),
  exams: () => shared('exams', api.exams),
  news: () => shared('news', api.news),
  achievements: () => shared('achievements', api.achievements),
  activity: () => shared('activity', api.activity),
  translations: () => shared('translations', async () => (await import('./api')).translations()),
  leadersGroup: () => shared('leadersGroup', api.leadersGroup),
  leadersStream: () => shared('leadersStream', api.leadersStream),
  rankGroup: () => shared('rankGroup', api.rankGroup),
  rankStream: () => shared('rankStream', api.rankStream),
  reviews: () => shared('reviews', api.reviews),
  paymentInfo: () => shared('paymentInfo', api.paymentInfo),
  paymentSchedule: () => shared('paymentSchedule', api.paymentSchedule),
  paymentHistory: () => shared('paymentHistory', api.paymentHistory),
  profile: () => shared('profile', api.profile),
  libraryCounts: () => shared('libraryCounts', api.libraryCounts),
  library: (type: number) => shared(`lib${type}`, () => api.library(type)),
  hwCounters: () => shared('hwCounters', api.homeworkCounters),
  hw,
  schedule: (month: Date) => shared<Lesson[]>(`sch${monthKey(month)}`, () => api.schedule(new Date(month.getFullYear(), month.getMonth(), 15))),
};

/** После сдачи или отзыва работы пересчитываем списки и счётчики. */
export async function refreshHomework(): Promise<void> {
  await Promise.all([data.hwCounters().reload(), ...[...hwStores.values()].map((s) => s.reset())]);
}

export { HOMEWORK_PAGE_SIZE };
