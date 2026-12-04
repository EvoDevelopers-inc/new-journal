<script lang="ts">
  import { CalendarDays, ChevronLeft, ChevronRight, Coffee, LayoutGrid, MapPin, Rows3, UserRound } from '@lucide/svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import Tabs from '$lib/components/ui/Tabs.svelte';
  import { data } from '$lib/data';
  import { addDays, iso, mondayOf, merge, minutes, parseIso, span } from '$lib/schedule';
  import { ui } from '$lib/ui.svelte';
  import { cn, formatDay, plural, todayIso, weekday } from '$lib/utils';

  type View = 'day' | 'week' | 'month';
  let view = $state<View>('day');
  let cursor = $state(parseIso(todayIso()));
  let now = $state(new Date());

  $effect(() => {
    const t = window.setInterval(() => (now = new Date()), 20_000);
    return () => window.clearInterval(t);
  });

  // Видимый диапазон дат определяет, какие месяцы нужно загрузить.
  const range = $derived.by(() => {
    if (view === 'day') return [cursor, addDays(mondayOf(cursor), 6), mondayOf(cursor)];
    if (view === 'week') return [mondayOf(cursor), addDays(mondayOf(cursor), 6)];
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    return [mondayOf(first), addDays(mondayOf(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0)), 6)];
  });
  const resources = $derived([...new Set(range.map((d) => `${d.getFullYear()}-${d.getMonth()}`))].map((k) => data.schedule(range.find((d) => `${d.getFullYear()}-${d.getMonth()}` === k)!)));
  const lessons = $derived(merge(...resources.map((r) => r.data)));
  const loading = $derived(resources.some((r) => r.loading));
  const error = $derived(resources.find((r) => r.error)?.error);

  const onDay = (d: string) => lessons.filter((l) => l.date === d);
  const today = $derived(todayIso());
  const nowMin = $derived(now.getHours() * 60 + now.getMinutes());
  const phaseOf = (l: { date: string; started_at: string; finished_at: string }): 'past' | 'now' | 'next' => {
    if (l.date < today) return 'past';
    if (l.date > today) return 'next';
    return nowMin >= minutes(l.finished_at) ? 'past' : nowMin >= minutes(l.started_at) ? 'now' : 'next';
  };

  const weekDays = $derived(Array.from({ length: 7 }, (_, k) => addDays(mondayOf(cursor), k)));
  // Воскресенье и субботу показываем в неделе только если в них есть пары.
  const weekCols = $derived(weekDays.filter((d, k) => k < 5 || onDay(iso(d)).length > 0));
  const monthCells = $derived.by(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = mondayOf(first);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const count = Math.ceil((((last.getTime() - start.getTime()) / 86_400_000) + 1) / 7) * 7;
    return Array.from({ length: count }, (_, k) => addDays(start, k));
  });

  const dayLessons = $derived(onDay(iso(cursor)));

  function step(dir: 1 | -1) {
    cursor = view === 'month' ? new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1) : addDays(cursor, dir * (view === 'week' ? 7 : 1));
  }
  function pick(d: Date, open = false) {
    cursor = d;
    if (open) view = 'day';
  }

  function onKey(e: KeyboardEvent) {
    if (ui.sheet || ui.palette || ui.help || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.composedPath()[0];
    if (el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName))) return;
    if (e.key === 'ArrowLeft') (e.preventDefault(), step(-1));
    else if (e.key === 'ArrowRight') (e.preventDefault(), step(1));
    else if (e.key === 't') cursor = parseIso(todayIso());
  }

  const title = $derived.by(() => {
    if (view === 'month') return new Intl.DateTimeFormat('ru', { month: 'long', year: 'numeric' }).format(cursor);
    if (view === 'week') {
      const a = weekDays[0]!;
      const b = weekDays[6]!;
      return `${formatDay(iso(a))} – ${formatDay(iso(b))}`;
    }
    return `${weekday(iso(cursor))}, ${formatDay(iso(cursor))}`;
  });
  const short = new Intl.DateTimeFormat('ru', { weekday: 'short' });
  const count = (n: number) => `${n} ${plural(n, 'пара', 'пары', 'пар')}`;
  const tabs = [
    { value: 'day' as const, label: 'День', icon: Rows3 },
    { value: 'week' as const, label: 'Неделя', icon: LayoutGrid },
    { value: 'month' as const, label: 'Месяц', icon: CalendarDays },
  ];
</script>

<svelte:window onkeydown={onKey} />

<div class="space-y-4 md:space-y-5">
  <header class="flex flex-wrap items-end justify-between gap-3 pt-2">
    <h1 class="text-3xl font-bold tracking-tight md:text-4xl">Расписание</h1>
    <Tabs label="Вид расписания" idBase="sc" {tabs} bind:value={view} />
  </header>

  <div class="flex items-center justify-between gap-3">
    <p class="text-lg font-bold first-letter:uppercase">{title}</p>
    <div class="flex items-center gap-2">
      <Button class="size-11 px-0" label="Назад" onclick={() => step(-1)}><ChevronLeft class="size-5" aria-hidden="true" /></Button>
      <Button onclick={() => (cursor = parseIso(todayIso()))}>Сегодня</Button>
      <Button class="size-11 px-0" label="Вперёд" onclick={() => step(1)}><ChevronRight class="size-5" aria-hidden="true" /></Button>
    </div>
  </div>

  <div id="sc-panel" role="tabpanel" aria-labelledby={`sc-${view}`}>
    {#if error}
      <State kind="error" text={error.message} onretry={() => resources.forEach((r) => void r.reload())} />
    {:else if view === 'day'}
      <div class="mb-4 grid grid-cols-7 gap-1.5 md:gap-2.5">
        {#each weekDays as d (iso(d))}
          {@const key = iso(d)}
          {@const on = key === iso(cursor)}
          <button
            type="button"
            aria-pressed={on}
            class={cn('glass flex min-h-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl p-1.5 transition-[background-color,transform,box-shadow] duration-150 active:scale-[0.96]', on && 'bg-accent! text-accent-fg shadow-[0_10px_30px_-8px_var(--bj-accent)]!')}
            onclick={() => pick(d)}
          >
            <span class={cn('relative z-10 text-[11px] font-semibold uppercase', on ? 'opacity-80' : 'text-muted')}>{short.format(d)}</span>
            <span class={cn('relative z-10 text-lg font-bold tabular-nums', key === today && !on && 'text-accent')}>{d.getDate()}</span>
            <span class="sr-only">{count(onDay(key).length)}</span>
          </button>
        {/each}
      </div>

      {#if loading && !lessons.length}
        <div class="space-y-3">{#each Array(3) as _, k (k)}<Skeleton class="h-24" />{/each}</div>
      {:else if !dayLessons.length}
        <div class="glass rounded-[28px] p-2"><State text="В этот день занятий нет" /></div>
      {:else}
        <p class="mb-3 text-sm text-muted">{count(dayLessons.length)} · {dayLessons[0]!.started_at}–{dayLessons.at(-1)!.finished_at}</p>
        <ol>
          {#each dayLessons as l, k (`${l.date}#${l.lesson}`)}
            {@const st = phaseOf(l)}
            {@const prev = dayLessons[k - 1]}
            {@const gap = prev ? minutes(l.started_at) - minutes(prev.finished_at) : 0}
            {#if gap >= 5}
              <li class="flex items-center gap-3 py-2 pl-24 text-xs text-muted" aria-label={`Перерыв ${span(gap)}`}><Coffee class="size-3.5" aria-hidden="true" />перерыв {span(gap)}</li>
            {/if}
            <li class="flex gap-3 md:gap-4">
              <div class="w-20 shrink-0 pt-4 text-right tabular-nums">
                <p class={cn('text-lg font-bold', st === 'past' && 'text-muted')}>{l.started_at}</p>
                <p class="text-xs text-muted">{l.finished_at}</p>
              </div>
              <div
                class={cn(
                  'glass relative min-w-0 flex-1 rounded-3xl p-4 transition-opacity',
                  st === 'past' && 'opacity-55',
                  st === 'now' && 'ring-2 ring-accent shadow-[0_0_40px_-12px_var(--bj-accent)]',
                )}
              >
                <div class="relative z-10">
                  <div class="flex items-start justify-between gap-3">
                    <p class="text-[17px] leading-snug font-bold">{l.subject_name}</p>
                    <span class="grid size-8 shrink-0 place-items-center rounded-xl bg-raised text-sm font-bold text-accent tabular-nums" title="Номер пары">{l.lesson}</span>
                  </div>
                  <p class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    <span class="inline-flex items-center gap-1.5"><UserRound class="size-4" aria-hidden="true" />{l.teacher_name}</span>
                    <span class="inline-flex items-center gap-1.5"><MapPin class="size-4" aria-hidden="true" />{l.room_name}</span>
                  </p>
                  {#if st === 'now'}
                    {@const s = minutes(l.started_at)}
                    {@const f = minutes(l.finished_at)}
                    <div class="mt-3 flex items-center gap-3 text-xs">
                      <span class="font-semibold text-accent">Идёт сейчас</span>
                      <span class="h-1.5 flex-1 overflow-hidden rounded-full bg-raised"><span class="block h-full rounded-full bg-accent" style:width={`${((nowMin - s) / (f - s)) * 100}%`}></span></span>
                      <span class="text-muted">ещё {span(f - nowMin)}</span>
                    </div>
                  {/if}
                </div>
              </div>
            </li>
          {/each}
        </ol>
      {/if}
    {:else if view === 'week'}
      <div class="-mx-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
        <div class="flex min-w-max gap-3 md:min-w-0">
          {#each weekCols as d (iso(d))}
            {@const key = iso(d)}
            {@const list = onDay(key)}
            <section class="w-44 shrink-0 md:w-auto md:min-w-0 md:flex-1" aria-label={weekday(key)}>
              <button type="button" class={cn('glass mb-2 flex w-full cursor-pointer items-baseline justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left transition-transform duration-150 active:scale-[0.98]', key === today && 'bg-accent! text-accent-fg')} onclick={() => pick(d, true)}>
                <span class="relative z-10 text-sm font-bold first-letter:uppercase">{short.format(d)}</span>
                <span class="relative z-10 text-sm tabular-nums opacity-80">{d.getDate()}</span>
              </button>
              <ul class="space-y-2">
                {#each list as l (`${l.date}#${l.lesson}`)}
                  {@const st = phaseOf(l)}
                  <li>
                    <button
                      type="button"
                      class={cn('flex w-full cursor-pointer flex-col gap-1 rounded-2xl border border-line bg-raised p-3 text-left transition-[background-color,transform] duration-150 hover:bg-[var(--bj-glass-hi)] active:scale-[0.98]', st === 'past' && 'opacity-50', st === 'now' && 'border-accent bg-accent/10')}
                      onclick={() => pick(d, true)}
                    >
                      <span class="text-xs font-bold text-accent tabular-nums">{l.started_at}–{l.finished_at}</span>
                      <span class="line-clamp-2 text-sm leading-snug font-semibold">{l.subject_name}</span>
                      <span class="truncate text-xs text-muted">{l.room_name}</span>
                    </button>
                  </li>
                {:else}
                  <li class="rounded-2xl border border-dashed border-line py-6 text-center text-xs text-muted">нет пар</li>
                {/each}
              </ul>
            </section>
          {/each}
        </div>
      </div>
    {:else}
      <div class="glass rounded-[28px] p-3 md:p-5">
        <div class="relative z-10">
          <div class="mb-2 grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-muted uppercase">
            {#each weekDays as d (d.getDay())}<span>{short.format(d)}</span>{/each}
          </div>
          <div class="grid grid-cols-7 gap-1.5 md:gap-2">
            {#each monthCells as d (iso(d))}
              {@const key = iso(d)}
              {@const n = onDay(key).length}
              {@const inMonth = d.getMonth() === cursor.getMonth()}
              <button
                type="button"
                class={cn(
                  'flex min-h-16 cursor-pointer flex-col items-center justify-between rounded-2xl border border-transparent p-1.5 text-sm transition-[background-color,transform] duration-150 hover:bg-raised active:scale-[0.96] md:min-h-20 md:p-2',
                  !inMonth && 'opacity-35',
                  key === today && 'border-accent bg-accent/10',
                  key === iso(cursor) && key !== today && 'border-line bg-raised',
                )}
                onclick={() => pick(d, true)}
              >
                <span class={cn('font-semibold tabular-nums', key === today && 'text-accent')}>{d.getDate()}</span>
                {#if n}
                  <span class="flex flex-col items-center gap-1">
                    <span class="flex gap-0.5" aria-hidden="true">{#each Array(Math.min(n, 4)) as _, k (k)}<span class="size-1.5 rounded-full bg-accent"></span>{/each}</span>
                    <span class="hidden text-[11px] text-muted md:block">{count(n)}</span>
                    <span class="sr-only">{count(n)}</span>
                  </span>
                {/if}
              </button>
            {/each}
          </div>
          {#if loading}<p class="mt-3 text-center text-xs text-muted">Загружаем…</p>{/if}
        </div>
      </div>
    {/if}
  </div>
</div>
