<script lang="ts">
  import { Clock, MapPin, UserRound } from '@lucide/svelte';
  import type { Lesson } from '$lib/api';
  import { dayVerdict, loadAttSettings, nextLessonDay, planAttendance } from '$lib/attendance';
  import { data } from '$lib/data';
  import { go } from '$lib/state.svelte';
  import { cn, plural, todayIso } from '$lib/utils';
  import Card from './ui/Card.svelte';
  import Skeleton from './ui/Skeleton.svelte';
  import State from './ui/State.svelte';

  let { i = 0 }: { i?: number } = $props();

  let now = $state(new Date());
  const month = data.schedule(new Date());
  const nextMonth = data.schedule(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1));
  const visits = data.visits();
  const att = loadAttSettings();
  const plan = $derived(planAttendance(visits.data ?? [], [...(month.data ?? []), ...(nextMonth.data ?? [])], { ...att, now }));
  const skipDay = $derived(nextLessonDay(plan));
  const verdict = $derived(skipDay ? dayVerdict(plan, skipDay) : null);
  const dayName = $derived(skipDay === todayIso() ? 'Сегодня' : skipDay ? new Date(`${skipDay}T00:00`).toLocaleDateString('ru', { weekday: 'long', day: 'numeric', month: 'long' }) : '');

  $effect(() => {
    const t = window.setInterval(() => (now = new Date()), 15_000);
    return () => window.clearInterval(t);
  });

  const minutes = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  };
  const nowMin = $derived(now.getHours() * 60 + now.getMinutes());
  const today = $derived(
    [...new Map((month.data ?? []).filter((l) => l.date === todayIso()).map((l) => [l.lesson, l])).values()].sort((a, b) => a.lesson - b.lesson),
  );

  type Phase = { kind: 'now'; lesson: Lesson; left: number; pct: number } | { kind: 'next'; lesson: Lesson; in: number } | { kind: 'done' } | { kind: 'free' };
  const phase = $derived.by<Phase>(() => {
    if (!today.length) return { kind: 'free' };
    for (const l of today) {
      const s = minutes(l.started_at);
      const f = minutes(l.finished_at);
      if (nowMin >= s && nowMin < f) return { kind: 'now', lesson: l, left: f - nowMin, pct: ((nowMin - s) / (f - s)) * 100 };
      if (nowMin < s) return { kind: 'next', lesson: l, in: s - nowMin };
    }
    return { kind: 'done' };
  });

  const span = (n: number) => {
    const h = Math.floor(n / 60);
    const m = n % 60;
    return h ? `${h} ч ${m ? `${m} мин` : ''}`.trim() : `${m} ${plural(m, 'минута', 'минуты', 'минут')}`;
  };
  const current = $derived(phase.kind === 'now' || phase.kind === 'next' ? phase.lesson : null);
</script>

<Card {i} class="h-full">
  {#if month.error}
    <State kind="error" text={month.error.message} onretry={() => month.reload()} />
  {:else if month.loading}
    <div class="space-y-3"><Skeleton class="h-5 w-28" /><Skeleton class="h-9 w-2/3" /><Skeleton class="h-16" /></div>
  {:else}
    <p class="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
      {#if phase.kind === 'now'}<span class="relative flex size-2"><span class="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-60"></span><span class="relative inline-flex size-2 rounded-full bg-ok"></span></span>Идёт сейчас
      {:else if phase.kind === 'next'}<Clock class="size-3.5" aria-hidden="true" />Следующая пара
      {:else}Сегодня{/if}
    </p>

    {#if current}
      <h2 class="mt-2 text-2xl leading-tight font-bold tracking-tight md:text-[28px]">{current.subject_name}</h2>
      <p class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <span class="inline-flex items-center gap-1.5"><UserRound class="size-4" aria-hidden="true" />{current.teacher_name}</span>
        <span class="inline-flex items-center gap-1.5"><MapPin class="size-4" aria-hidden="true" />{current.room_name}</span>
      </p>
      <div class="mt-5">
        {#if phase.kind === 'now'}
          <div class="flex items-baseline justify-between text-sm"><span class="font-semibold tabular-nums">{current.started_at} – {current.finished_at}</span><span class="text-muted">осталось {span(phase.left)}</span></div>
          <div class="mt-2 h-2 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label="Прогресс пары" aria-valuenow={Math.round(phase.pct)} aria-valuemin="0" aria-valuemax="100">
            <div class="h-full rounded-full bg-accent transition-[width] duration-700 ease-out" style:width={`${phase.pct}%`}></div>
          </div>
        {:else if phase.kind === 'next'}
          <p class="text-sm"><span class="font-semibold tabular-nums">{current.started_at} – {current.finished_at}</span><span class="text-muted"> · начнётся через {span(phase.in)}</span></p>
        {/if}
      </div>
    {:else if phase.kind === 'done'}
      <h2 class="mt-2 text-2xl font-bold tracking-tight">Пары на сегодня закончились</h2>
    {:else}
      <h2 class="mt-2 text-2xl font-bold tracking-tight">Сегодня занятий нет</h2>
      <p class="mt-2 text-sm text-muted">Расписание на неделю: клавиша g, затем s.</p>
    {/if}

    {#if verdict && visits.data && (verdict.free.length || verdict.partial.length || verdict.must.length)}
      <div class="mt-5 space-y-1.5 border-t border-line pt-4 text-sm">
        <p class="text-xs font-semibold tracking-wide text-muted uppercase">{dayName} · пропуски при норме {att.min}%</p>
        {#if verdict.free.length}<p><span class="font-semibold text-ok">Можно пропустить:</span> {verdict.free.join(', ')}</p>{/if}
        {#if verdict.partial.length}<p><span class="font-semibold text-warn">Одну можно:</span> {verdict.partial.map((p) => `${p.name} (${p.skip} из ${p.count})`).join(', ')}</p>{/if}
        {#if verdict.must.length}<p><span class="font-semibold text-accent">Надо прийти:</span> {verdict.must.join(', ')}</p>{/if}
        <button type="button" class="cursor-pointer text-xs font-semibold text-accent hover:underline" onclick={() => go('progress')}>Подробный план на месяц</button>
      </div>
    {/if}

    {#if today.length > 1}
      <ol class="mt-5 flex gap-4" aria-label="Пары сегодня">
        {#each today as l (l.lesson)}
          {@const s = minutes(l.started_at)}
          {@const f = minutes(l.finished_at)}
          <li
            class={cn('min-w-0 flex-1 border-t-2 pt-2 text-xs', nowMin >= f ? 'border-line text-muted opacity-60' : nowMin >= s ? 'border-accent text-fg' : 'border-line text-fg')}
            title={l.subject_name}
          >
            <span class="block font-bold tabular-nums">{l.started_at}</span>
            <span class="block truncate text-muted">{l.subject_name}</span>
          </li>
        {/each}
      </ol>
    {/if}
  {/if}
</Card>
