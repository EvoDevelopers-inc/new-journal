<script lang="ts">
  import { ListFilter, Search, X } from '@lucide/svelte';
  import type { Homework, HomeworkStatus } from '$lib/api';
  import HomeworkLine from '$lib/components/HomeworkLine.svelte';
  import HomeworkSheet from '$lib/components/HomeworkSheet.svelte';
  import Pager from '$lib/components/Pager.svelte';
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import Tabs from '$lib/components/ui/Tabs.svelte';
  import { data, hwKey } from '$lib/data';
  import { BUCKETS, byUrgency, dueLabel, type Bucket } from '$lib/homework';
  import { openSheet } from '$lib/ui.svelte';
  import { cn, formatDay } from '$lib/utils';

  type Scope = 'active' | 'review' | 'done' | 'all';
  type Sort = 'urgent' | 'late' | 'issued' | 'subject' | 'teacher';
  const STATUSES: Record<Scope, HomeworkStatus[]> = { active: [3, 0], review: [2], done: [1], all: [3, 0, 2, 1] };
  const PAGE = 12;

  let scope = $state<Scope>('active');
  let draft = $state('');
  let query = $state('');
  // Поиск срабатывает после паузы в наборе, а не на каждую букву.
  $effect(() => {
    const v = draft;
    const t = setTimeout(() => (query = v), 160);
    return () => clearTimeout(t);
  });
  let buckets = $state<Bucket[]>([]);
  let kind = $state<'all' | 'hw' | 'lab'>('all');
  let subject = $state('');
  let teacher = $state('');
  let sort = $state<Sort>('urgent');
  let page = $state(1);
  let filtersOpen = $state(false);
  let selected = $state<Homework | null>(null);

  // На широком экране задание открывается рядом со списком, на узком шторкой.
  let wide = $state(typeof matchMedia === 'function' && matchMedia('(min-width: 1280px)').matches);
  $effect(() => {
    const mq = matchMedia('(min-width: 1280px)');
    const on = () => (wide = mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });

  const counters = data.hwCounters();
  const c = (n: number) => counters.data?.[n] ?? 0;
  const total = (s: Scope) => STATUSES[s].reduce<number>((sum, st) => sum + c(st), 0);

  const stores = $derived(STATUSES[scope].map((s) => data.hw(s)));
  // Сначала первая страница, затем остальные: поиск и фильтры работают по всему списку.
  // Короткие списки грузим целиком сразу. Длинные («Оценены», «Все») только когда это нужно:
  // поиск, фильтр, своя сортировка или вторая страница.
  const needAll = $derived(scope === 'active' || scope === 'review' || !!query.trim() || buckets.length > 0 || kind !== 'all' || !!subject || !!teacher || sort !== 'urgent' || page > 1);
  $effect(() => {
    const full = needAll;
    for (const s of stores) void s.init().then(() => (full ? s.all() : undefined));
  });

  const tabs = $derived([
    { value: 'active' as const, label: 'Активные', count: counters.data ? total('active') : undefined, tone: c(0) > 0 ? 'bg-bad/20 text-bad' : undefined },
    { value: 'review' as const, label: 'Проверка', count: counters.data ? total('review') : undefined },
    { value: 'done' as const, label: 'Оценены', count: counters.data ? total('done') : undefined },
    { value: 'all' as const, label: 'Все', count: counters.data ? total('all') : undefined },
  ]);

  const all = $derived(stores.flatMap((s) => s.items));
  const hayCache = new WeakMap<Homework, string>();
  const hay = (h: Homework) => {
    let v = hayCache.get(h);
    if (v === undefined) hayCache.set(h, (v = buildHay(h)));
    return v;
  };
  const buildHay = (h: Homework) => {
    const d = new Date(h.completion_time);
    const dd = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
    return `${h.theme} ${h.name_spec} ${h.fio_teach} ${h.comment ?? ''} ${formatDay(h.completion_time)} ${dd} ${dueLabel(h.completion_time).text} ${h.kind === 'lab' ? 'лаба лабораторная' : 'дз домашка'}`.toLowerCase();
  };

  const words = $derived(query.trim().toLowerCase().split(/\s+/).filter(Boolean));
  const dueCache = new WeakMap<Homework, Bucket>();
  const bucketOf = (h: Homework) => {
    let b = dueCache.get(h);
    if (!b) dueCache.set(h, (b = dueLabel(h.completion_time).bucket));
    return b;
  };
  const matches = (h: Homework, opts: { skipBucket?: boolean } = {}) => {
    if (words.length) {
      const text = hay(h);
      if (!words.every((w) => text.includes(w))) return false;
    }
    if (kind !== 'all' && (h.kind ?? 'hw') !== kind) return false;
    if (subject && h.name_spec !== subject) return false;
    if (teacher && h.fio_teach !== teacher) return false;
    if (!opts.skipBucket && buckets.length && !buckets.includes(bucketOf(h))) return false;
    return true;
  };

  const sorters: Record<Sort, (a: Homework, b: Homework) => number> = {
    urgent: (a, b) => (isActive(a) === isActive(b) ? byUrgency(a, b) : isActive(a) ? -1 : 1),
    late: (a, b) => b.completion_time.localeCompare(a.completion_time),
    issued: (a, b) => b.creation_time.localeCompare(a.creation_time),
    subject: (a, b) => a.name_spec.localeCompare(b.name_spec, 'ru') || byUrgency(a, b),
    teacher: (a, b) => a.fio_teach.localeCompare(b.fio_teach, 'ru') || byUrgency(a, b),
  };
  const isActive = (h: Homework) => h.status === 3 || h.status === 0;

  const filtered = $derived([...all].filter((h) => matches(h)).sort(sorters[scope === 'done' && sort === 'urgent' ? 'late' : sort]));
  const pages = $derived(Math.max(1, Math.ceil(filtered.length / PAGE)));
  $effect(() => {
    if (page > pages) page = pages;
  });
  // Любое изменение условий возвращает на первую страницу.
  $effect(() => {
    void [scope, query, buckets.length, kind, subject, teacher, sort];
    page = 1;
  });
  const shown = $derived(filtered.slice((page - 1) * PAGE, page * PAGE));

  // Группы по срокам, пока список отсортирован по срочности.
  const grouped = $derived.by(() => {
    if (sort !== 'urgent' || scope === 'done' || scope === 'review') return [{ title: '', rows: shown }];
    const out: { title: string; rows: Homework[] }[] = [];
    for (const h of shown) {
      const title = isActive(h) ? (BUCKETS.find((b) => b.key === bucketOf(h))?.title ?? '') : 'Сданные';
      const last = out.at(-1);
      if (last && last.title === title) last.rows.push(h);
      else out.push({ title, rows: [h] });
    }
    return out;
  });

  const subjects = $derived([...new Set(all.map((h) => h.name_spec))].sort((a, b) => a.localeCompare(b, 'ru')));
  const teachers = $derived([...new Set(all.map((h) => h.fio_teach))].sort((a, b) => a.localeCompare(b, 'ru')));
  const showBuckets = $derived(scope === 'active' || scope === 'all');
  const bucketCounts = $derived.by(() => {
    const m = new Map<Bucket, number>();
    for (const h of all) if (isActive(h) && matches(h, { skipBucket: true })) m.set(bucketOf(h), (m.get(bucketOf(h)) ?? 0) + 1);
    return m;
  });
  const activeFilters = $derived(buckets.length + (kind !== 'all' ? 1 : 0) + (subject ? 1 : 0) + (teacher ? 1 : 0));
  const loading = $derived(stores.some((s) => s.loading));
  const initial = $derived(loading && !all.length);
  const error = $derived(stores.find((s) => s.error)?.error);
  const complete = $derived(stores.every((s) => s.done));

  function toggleBucket(b: Bucket) {
    buckets = buckets.includes(b) ? buckets.filter((x) => x !== b) : [...buckets, b];
  }
  function reset() {
    draft = '';
    query = '';
    buckets = [];
    kind = 'all';
    subject = '';
    teacher = '';
  }
  function open(h: Homework) {
    if (wide) selected = h;
    else openSheet({ type: 'homework', item: h });
  }

  const field = 'min-h-11 rounded-2xl border border-line bg-white/[0.06] px-3 text-sm outline-none focus:ring-2 focus:ring-accent';
  const chip = 'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-95';
</script>

<div class="space-y-4">
  <header class="flex items-end justify-between gap-4 pt-2">
    <h1 class="text-3xl font-bold tracking-tight md:text-4xl">Задания</h1>
  </header>

  <div class="space-y-3">
    <Tabs label="Какие задания показывать" idBase="hw" {tabs} bind:value={scope} class="w-full sm:w-fit" />

    <div class="flex flex-wrap items-center gap-2">
      <label class="relative block min-w-0 flex-1 basis-56">
        <span class="sr-only">Поиск по заданиям</span>
        <Search class="pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input bind:value={draft} type="search" placeholder="Название, предмет, преподаватель, срок…" class={cn(field, 'w-full pr-4 pl-11')} />
      </label>
      <label class="shrink-0">
        <span class="sr-only">Сортировка</span>
        <select bind:value={sort} class={cn(field, 'cursor-pointer pr-8')}>
          <option value="urgent">Срочные сверху</option>
          <option value="late">Срок: поздние сверху</option>
          <option value="issued">Недавно выданные</option>
          <option value="subject">По предмету</option>
          <option value="teacher">По преподавателю</option>
        </select>
      </label>
      <button type="button" class={cn(chip, 'min-h-11 px-4', filtersOpen || activeFilters ? 'border-accent bg-accent/10 text-fg' : 'border-line bg-raised text-muted hover:text-fg')} aria-expanded={filtersOpen} onclick={() => (filtersOpen = !filtersOpen)}>
        <ListFilter class="size-4" aria-hidden="true" />Фильтры{#if activeFilters}<span class="grid size-5 place-items-center rounded-full bg-accent text-[11px] text-accent-fg">{activeFilters}</span>{/if}
      </button>
    </div>

    {#if filtersOpen}
      <div class="space-y-3 rounded-2xl border border-line bg-raised p-3">
        {#if showBuckets}
          <div class="flex flex-wrap gap-2" role="group" aria-label="Срок сдачи">
            {#each BUCKETS as b (b.key)}
              {@const n = bucketCounts.get(b.key) ?? 0}
              <button type="button" aria-pressed={buckets.includes(b.key)} disabled={!n && !buckets.includes(b.key)} class={cn(chip, buckets.includes(b.key) ? (b.key === 'overdue' ? 'border-bad bg-bad/15 text-bad' : 'border-accent bg-accent/15 text-fg') : 'border-line text-muted hover:text-fg disabled:opacity-40')} onclick={() => toggleBucket(b.key)}>
                {b.title}<span class="tabular-nums opacity-70">{n}</span>
              </button>
            {/each}
          </div>
        {/if}
        <div class="flex flex-wrap items-center gap-2">
          <div class="flex gap-1 rounded-full border border-line p-0.5" role="group" aria-label="Тип">
            {#each [['all', 'Всё'], ['hw', 'ДЗ'], ['lab', 'Лабы']] as [v, l] (v)}
              <button type="button" aria-pressed={kind === v} class={cn('min-h-8 cursor-pointer rounded-full px-3 text-xs font-semibold transition-colors', kind === v ? 'bg-accent text-accent-fg' : 'text-muted hover:text-fg')} onclick={() => (kind = v as typeof kind)}>{l}</button>
            {/each}
          </div>
          <label class="min-w-0 flex-1 basis-40"><span class="sr-only">Предмет</span>
            <select bind:value={subject} class={cn(field, 'w-full cursor-pointer')}><option value="">Все предметы</option>{#each subjects as s (s)}<option value={s}>{s}</option>{/each}</select>
          </label>
          <label class="min-w-0 flex-1 basis-40"><span class="sr-only">Преподаватель</span>
            <select bind:value={teacher} class={cn(field, 'w-full cursor-pointer')}><option value="">Все преподаватели</option>{#each teachers as t (t)}<option value={t}>{t}</option>{/each}</select>
          </label>
          {#if activeFilters || draft}<button type="button" class="inline-flex min-h-9 cursor-pointer items-center gap-1 px-2 text-xs font-semibold text-muted hover:text-fg" onclick={reset}><X class="size-3.5" aria-hidden="true" />Сбросить</button>{/if}
        </div>
      </div>
    {/if}
  </div>

  <div class="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
    <div id="hw-panel" role="tabpanel" aria-labelledby={`hw-${scope}`} class="min-w-0 space-y-4">
      <p class="px-1 text-xs text-muted" aria-live="polite">
        {#if all.length}Показано {shown.length} из {filtered.length}{filtered.length !== all.length ? ` (всего ${all.length})` : ''}{#if !complete && needAll} · догружаем остальные…{:else if !complete} · показаны последние, остальные подгрузятся при поиске{/if}{/if}
      </p>

      {#if error && !all.length}
        <State kind="error" text={error.message} onretry={() => stores.forEach((s) => void s.reset())} />
      {:else if initial}
        <div class="space-y-2">{#each Array(6) as _, k (k)}<Skeleton class="h-[76px] rounded-2xl" />{/each}</div>
      {:else if !filtered.length}
        {#if !complete}
          <div class="space-y-2"><Skeleton class="h-[76px] rounded-2xl" /><Skeleton class="h-[76px] rounded-2xl" /></div>
        {:else}
          <State text={query || activeFilters ? 'По этим условиям ничего нет' : scope === 'active' ? 'Активных заданий нет' : 'Здесь пока пусто'} />
          {#if query || activeFilters}<div class="flex justify-center"><button type="button" class="cursor-pointer text-sm font-semibold text-accent hover:underline" onclick={reset}>Сбросить условия</button></div>{/if}
        {/if}
      {:else}
        {#each grouped as g, gi (g.title + gi)}
          <section aria-label={g.title || undefined}>
            {#if g.title}<h2 class="mb-2 px-1 text-xs font-semibold tracking-wide text-muted uppercase">{g.title}</h2>{/if}
            <ul class="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-raised">
              {#each g.rows as item (hwKey(item))}
                <li><HomeworkLine {item} selected={selected !== null && hwKey(selected) === hwKey(item)} onopen={open} /></li>
              {/each}
            </ul>
          </section>
        {/each}
        <Pager bind:page {pages} />
      {/if}
    </div>

    {#if wide}
      <aside class="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-3xl border border-line bg-raised p-5" aria-label="Выбранное задание">
        {#if selected}
          {#key hwKey(selected)}
            <h2 class="mb-4 pr-8 text-lg leading-snug font-bold">{selected.theme}</h2>
            <button type="button" class="absolute top-4 right-4 z-10 grid size-9 cursor-pointer place-items-center rounded-xl text-muted transition-colors hover:text-fg" aria-label="Закрыть" onclick={() => (selected = null)}><X class="size-4" aria-hidden="true" /></button>
            <HomeworkSheet item={selected} onclose={() => (selected = null)} />
          {/key}
        {:else}
          <div class="relative z-10 grid min-h-64 place-items-center text-center">
            <div>
              <p class="font-semibold">Выберите задание</p>
              <p class="mt-1 text-sm text-muted">Описание, файлы и сдача откроются здесь.</p>
            </div>
          </div>
        {/if}
      </aside>
    {/if}
  </div>
</div>
