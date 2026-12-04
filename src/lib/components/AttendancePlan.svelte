<script lang="ts">
  import { CalendarCheck, ChevronDown } from '@lucide/svelte';
  import { loadAttSettings, planAttendance, saveAttSettings } from '$lib/attendance';
  import Card from '$lib/components/ui/Card.svelte';
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import { data } from '$lib/data';
  import { cn, formatShort } from '$lib/utils';

  let { i = 0 }: { i?: number } = $props();

  const saved = loadAttSettings();
  let min = $state(saved.min);
  let days = $state(saved.days);
  let openName = $state('');
  $effect(() => saveAttSettings({ min, days }));

  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const visits = data.visits();
  const cur = data.schedule(now);
  const nxt = data.schedule(next);

  const loading = $derived(visits.loading || cur.loading || nxt.loading);
  const error = $derived(visits.error ?? cur.error);
  const plan = $derived(planAttendance(visits.data ?? [], [...(cur.data ?? []), ...(nxt.data ?? [])], { min, days }));

  const field = 'min-h-9 cursor-pointer rounded-xl border border-line bg-raised px-2.5 text-xs font-semibold outline-none focus:border-accent';
</script>

<Card title="План посещаемости" {i}>
  {#snippet action()}
    <div class="flex gap-2">
      <label><span class="sr-only">Минимальная посещаемость</span>
        <select bind:value={min} class={field}>{#each [60, 70, 75, 80, 85, 90] as p (p)}<option value={p}>не ниже {p}%</option>{/each}</select>
      </label>
      <label><span class="sr-only">На сколько дней вперёд</span>
        <select bind:value={days} class={field}><option value={7}>неделя</option><option value={14}>2 недели</option><option value={30}>месяц</option></select>
      </label>
    </div>
  {/snippet}

  {#if error}
    <State kind="error" text={error.message} onretry={() => (visits.reload(), cur.reload())} />
  {:else if loading}
    <Skeleton class="h-48" />
  {:else if !plan.future}
    <State text="В расписании на этот период пар нет" />
  {:else}
    <div class="grid grid-cols-3 gap-3">
      <div class="rounded-2xl bg-ok/10 p-3 text-center"><p class="text-3xl font-bold text-ok tabular-nums">{plan.skip}</p><p class="mt-1 text-xs text-muted">можно пропустить</p></div>
      <div class="rounded-2xl bg-accent/10 p-3 text-center"><p class="text-3xl font-bold text-accent tabular-nums">{plan.must}</p><p class="mt-1 text-xs text-muted">надо отсидеть</p></div>
      <div class="rounded-2xl bg-raised p-3 text-center"><p class="text-3xl font-bold tabular-nums">{plan.afterPct ?? '—'}%</p><p class="mt-1 text-xs text-muted">будет, сейчас {plan.nowPct ?? '—'}%</p></div>
    </div>
    <p class="mt-3 text-xs text-muted">Из {plan.future} пар за {days === 30 ? 'месяц' : `${days} дн.`}. Резерв посчитан по каждому предмету отдельно, поэтому ни один не упадёт ниже {min}%. Процент как на сайте: «опоздал» считается за «был».</p>

    <ul class="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-raised">
      {#each plan.subjects.filter((s) => s.future.length) as s (s.name)}
        <li>
          <button type="button" class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.04]" aria-expanded={openName === s.name} onclick={() => (openName = openName === s.name ? '' : s.name)}>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-semibold">{s.name}</span>
              <span class="block text-xs text-muted">сейчас {s.pct ?? '—'}% · {s.attended}/{s.total}</span>
            </span>
            {#if !s.reachable}
              <span class="shrink-0 rounded-full bg-bad/15 px-3 py-1 text-xs font-bold text-bad">не пропускать · макс. {s.best}%</span>
            {:else}
              <span class={cn('shrink-0 rounded-full px-3 py-1 text-xs font-bold', s.skip ? 'bg-ok/15 text-ok' : 'bg-accent/15 text-accent')}>{s.skip ? `можно ${s.skip} из ${s.future.length}` : `все ${s.future.length} надо`}</span>
            {/if}
            <ChevronDown class={cn('size-4 shrink-0 text-muted transition-transform duration-150', openName === s.name && 'rotate-180')} aria-hidden="true" />
          </button>
          {#if openName === s.name}
            <div class="flex flex-wrap gap-1.5 px-4 pb-3">
              {#each s.future as l (l.date + l.lesson)}
                <span class={cn('rounded-lg border px-2 py-1 text-xs font-semibold tabular-nums', l.verdict === 'must' ? 'border-transparent bg-accent text-accent-fg' : 'border-ok/40 text-ok')} title={l.verdict === 'must' ? 'надо прийти' : 'можно пропустить'}>{formatShort(l.date)}{l.start ? ` ${l.start}` : ''}</span>
              {/each}
              <p class="w-full pt-1 text-xs text-muted">Зелёные можно пропустить в любом порядке, но не больше указанного числа. Остаток меняется после каждой пары.</p>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
    {#if plan.subjects.some((s) => s.future.length && !s.reachable)}
      <p class="mt-3 flex items-center gap-2 text-xs text-bad"><CalendarCheck class="size-4 shrink-0" aria-hidden="true" />Есть предметы, где порог {min}% уже не достать за этот срок даже без пропусков.</p>
    {/if}
  {/if}
</Card>
