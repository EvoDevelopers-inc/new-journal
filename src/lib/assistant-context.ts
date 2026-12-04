import { api } from './api';
import { bySubject } from './derive';
import { daysLeft } from './homework';
import { todayIso } from './utils';

/** Короткая сводка по студенту для первого сообщения в чате: только то, что нужно для советов по приоритетам. */
export async function buildContext(): Promise<string> {
  const [visits, current, overdue, lessons] = await Promise.all([
    api.visits().catch(() => []),
    api.homework(3, 1).catch(() => []),
    api.homework(0, 1).catch(() => []),
    api.schedule(new Date()).catch(() => []),
  ]);
  const todo = [...overdue, ...current]
    .sort((a, b) => a.completion_time.localeCompare(b.completion_time))
    .map((h) => `- «${h.theme}» (${h.name_spec}), срок ${h.completion_time}, ${daysLeft(h.completion_time) < 0 ? `просрочено на ${-daysLeft(h.completion_time)} дн.` : `осталось ${daysLeft(h.completion_time)} дн.`}`);
  const today = lessons
    .filter((l) => l.date === todayIso())
    .sort((a, b) => a.lesson - b.lesson)
    .map((l) => `- ${l.started_at}–${l.finished_at} ${l.subject_name}, ${l.room_name}`);
  const subjects = bySubject(visits).map((s) => `- ${s.name}: средний балл ${s.avg === null ? 'нет' : s.avg.toFixed(1)}, посещаемость ${s.attendance}%`);
  return [
    `Сегодня ${todayIso()}.`,
    `Задания к сдаче:\n${todo.join('\n') || '- нет'}`,
    `Расписание на сегодня:\n${today.join('\n') || '- занятий нет'}`,
    `Предметы:\n${subjects.join('\n') || '- нет данных'}`,
  ].join('\n\n');
}
