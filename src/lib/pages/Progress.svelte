<script lang="ts">
  import { CalendarCheck, ClipboardList, GraduationCap, LayoutGrid } from '@lucide/svelte';
  import AttendancePlan from '$lib/components/AttendancePlan.svelte';
  import AreaChart from '$lib/components/AreaChart.svelte';
  import Heatmap from '$lib/components/Heatmap.svelte';
  import Stat from '$lib/components/Stat.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Chip from '$lib/components/ui/Chip.svelte';
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import Tabs from '$lib/components/ui/Tabs.svelte';
  import { data } from '$lib/data';
  import { bySubject, monthly, trend, trimLead } from '$lib/derive';
  import { markTone, toneText } from '$lib/homework';
  import { openSheet } from '$lib/ui.svelte';
  import { cn, formatDay } from '$lib/utils';

  const visits = data.visits();
  const exams = data.exams();

  type Tab = 'overview' | 'subjects' | 'attendance' | 'exams';
  let tab = $state<Tab>('overview');

  const months = $derived(trimLead(monthly(visits.data ?? [], 12), (m) => m.lessons > 0));
  const avg = $derived(trend(months.map((m) => m.avg)));
  const att = $derived(trend(months.map((m) => m.attendance)));
  const subjects = $derived(bySubject(visits.data ?? []));
  const sortedByAvg = $derived([...subjects].filter((s) => s.avg !== null).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0)));
  const total = $derived((visits.data ?? []).length);

  const tabs = $derived([
    { value: 'overview' as const, label: 'Обзор', icon: LayoutGrid },
    { value: 'subjects' as const, label: 'Предметы', icon: GraduationCap, count: subjects.length || undefined },
    { value: 'attendance' as const, label: 'Посещаемость', icon: CalendarCheck },
    { value: 'exams' as const, label: 'Экзамены', icon: ClipboardList, count: exams.data?.length || undefined },
  ]);
</script>

<div class="space-y-4 md:space-y-5">
  <header class="pt-2"><h1 class="text-3xl font-bold tracking-tight md:text-4xl">Успеваемость</h1></header>

  <Tabs label="Разделы успеваемости" idBase="pg" {tabs} bind:value={tab} />

  <div id="pg-panel" role="tabpanel" aria-labelledby={`pg-${tab}`} class="space-y-4 md:space-y-5">
    {#if visits.error && tab !== 'exams'}
      <State kind="error" text={visits.error.message} onretry={() => visits.reload()} />
    {:else if tab === 'overview'}
      <div class="grid grid-cols-2 gap-4 md:gap-5 lg:grid-cols-3">
        <Stat label="Средний балл" value={avg.current} decimals={1} delta={avg.delta} icon={GraduationCap} loading={visits.loading} />
        <Stat label="Посещаемость" value={att.current} suffix="%" delta={att.delta} icon={CalendarCheck} loading={visits.loading} />
        <Stat class="col-span-2 lg:col-span-1" label="Занятий в журнале" value={visits.loading ? null : total} icon={ClipboardList} loading={visits.loading} hint={`${subjects.length} предметов`} />
      </div>
      <div class="grid gap-4 md:gap-5 xl:grid-cols-2">
        <Card title="Оценки по месяцам">
          {#if visits.loading}<Skeleton class="h-64" />{:else}
            <AreaChart title="Средний балл" points={months.map((m) => ({ label: m.label, value: m.avg }))} min={0} max={5} />
          {/if}
        </Card>
        <Card title="Посещаемость по месяцам">
          {#if visits.loading}<Skeleton class="h-64" />{:else}
            <AreaChart title="Посещаемость" unit="%" tone="text-info" points={months.map((m) => ({ label: m.label, value: m.attendance }))} min={0} max={100} />
          {/if}
        </Card>
      </div>
      {#if sortedByAvg.length > 2}
        <div class="grid gap-4 md:gap-5 md:grid-cols-2">
          <Card title="Сильнее всего">
            <ul class="space-y-2">{#each sortedByAvg.slice(0, 3) as s (s.name)}
              <li class="flex items-center justify-between gap-3 text-sm"><span class="truncate">{s.name}</span><Chip tone={markTone(s.avg)}>{s.avg?.toFixed(1)}</Chip></li>
            {/each}</ul>
          </Card>
          <Card title="Над чем поработать">
            <ul class="space-y-2">{#each sortedByAvg.slice(-3).reverse() as s (s.name)}
              <li class="flex items-center justify-between gap-3 text-sm"><span class="truncate">{s.name}</span><Chip tone={markTone(s.avg)}>{s.avg?.toFixed(1)}</Chip></li>
            {/each}</ul>
          </Card>
        </div>
      {/if}
    {:else if tab === 'subjects'}
      {#if visits.loading}
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{#each Array(6) as _, k (k)}<Skeleton class="h-28" />{/each}</div>
      {:else if !subjects.length}
        <State text="Данных по предметам пока нет" />
      {:else}
        <ul class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {#each subjects as s (s.name)}
            <li>
              <button
                type="button"
                class="glass flex min-h-32 w-full cursor-pointer flex-col justify-between gap-3 rounded-3xl p-4 text-left transition-[transform] duration-150 active:scale-[0.98]"
                onclick={() => openSheet({ type: 'subject', name: s.name })}
              >
                <span class="relative z-10 line-clamp-2 text-[15px] leading-snug font-semibold">{s.name}</span>
                <span class="relative z-10 flex items-end justify-between">
                  <span class={cn('text-3xl leading-none font-bold tabular-nums', s.avg === null ? 'text-muted' : toneText[markTone(s.avg)])}>{s.avg === null ? '—' : s.avg.toFixed(1)}</span>
                  <span class="text-right text-xs text-muted">{s.attendance}% посещений<br />{s.lessons} занятий</span>
                </span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    {:else if tab === 'attendance'}
      <AttendancePlan />
      <Card title="Календарь посещаемости">
        {#if visits.loading}<Skeleton class="h-36" />{:else}<Heatmap visits={visits.data ?? []} />{/if}
      </Card>
      <Card title="По месяцам">
        {#if visits.loading}<Skeleton class="h-24" />{:else}
          <ul class="divide-y divide-line">
            {#each [...months].reverse() as m (m.key)}
              <li class="flex items-center gap-4 py-2.5 text-sm first:pt-0 last:pb-0">
                <span class="w-12 font-semibold uppercase text-muted">{m.label}</span>
                <span class="h-2 flex-1 overflow-hidden rounded-full bg-raised"><span class="block h-full rounded-full bg-info" style:width={`${m.attendance ?? 0}%`}></span></span>
                <span class="w-12 text-right font-bold tabular-nums">{m.attendance ?? '—'}%</span>
                <span class="hidden w-24 text-right text-xs text-muted sm:block">{m.lessons} занятий</span>
              </li>
            {/each}
          </ul>
        {/if}
      </Card>
    {:else}
      <Card title="Экзамены">
        {#if exams.error}
          <State kind="error" text={exams.error.message} onretry={() => exams.reload()} />
        {:else if exams.loading}
          <Skeleton class="h-16" />
        {:else}
          <ul class="divide-y divide-line">
            {#each exams.data ?? [] as e (e.exam_id)}
              <li class="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-semibold">{e.spec}</p>
                  <p class="truncate text-xs text-muted">{formatDay(e.date)} · {e.teacher}</p>
                  {#if e.comment_teach}<p class="mt-1 text-xs text-muted">{e.comment_teach}</p>{/if}
                </div>
                <Chip tone={markTone(e.mark)} class="text-sm">{e.mark}</Chip>
              </li>
            {:else}
              <State text="Экзаменов пока не было" />
            {/each}
          </ul>
        {/if}
      </Card>
    {/if}
  </div>
</div>
