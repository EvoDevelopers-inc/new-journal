<script lang="ts">
  import { Check, Clock, X } from '@lucide/svelte';
  import { data } from '$lib/data';
  import { lessonsOf, marksOf } from '$lib/derive';
  import { markTone, toneChip } from '$lib/homework';
  import { cn, formatDay } from '$lib/utils';
  import Skeleton from './ui/Skeleton.svelte';

  let { name }: { name: string } = $props();

  const visits = data.visits();
  const lessons = $derived(lessonsOf(visits.data ?? [], name));
  const marks = $derived(lessons.flatMap(marksOf));
  const avg = $derived(marks.length ? marks.reduce((a, b) => a + b, 0) / marks.length : null);
  const present = $derived(lessons.filter((l) => l.status_was === 1 || l.status_was === 2).length);
  const attendance = $derived(lessons.length ? Math.round((100 * present) / lessons.length) : 0);
</script>

{#if visits.loading}
  <div class="space-y-2">{#each Array(6) as _, k (k)}<Skeleton class="h-14" />{/each}</div>
{:else}
  <div class="mb-4 grid grid-cols-3 gap-3">
    <div class="rounded-2xl border border-line bg-raised p-3.5">
      <p class="text-xs text-muted">Средний балл</p>
      <p class={cn('mt-1 text-2xl font-bold tabular-nums', avg === null ? '' : toneChip[markTone(avg)].split(' ')[1])}>{avg === null ? '—' : avg.toFixed(1)}</p>
    </div>
    <div class="rounded-2xl border border-line bg-raised p-3.5">
      <p class="text-xs text-muted">Посещаемость</p>
      <p class="mt-1 text-2xl font-bold tabular-nums">{attendance}%</p>
    </div>
    <div class="rounded-2xl border border-line bg-raised p-3.5">
      <p class="text-xs text-muted">Занятий</p>
      <p class="mt-1 text-2xl font-bold tabular-nums">{lessons.length}</p>
    </div>
  </div>

  <ol class="divide-y divide-line">
    {#each lessons.slice(0, 80) as l (l.date_visit + l.lesson_number)}
      {@const m = marksOf(l)}
      <li class="flex items-center gap-3 py-3">
        <span class="grid size-8 shrink-0 place-items-center rounded-xl {l.status_was === 1 ? 'bg-ok/15 text-ok' : l.status_was === 2 ? 'bg-warn/15 text-warn' : l.status_was === 0 ? 'bg-bad/15 text-bad' : 'bg-raised text-muted'}">
          {#if l.status_was === 1}<Check class="size-4" aria-label="Был" />{:else if l.status_was === 2}<Clock class="size-4" aria-label="Опоздал" />{:else if l.status_was === 0}<X class="size-4" aria-label="Пропуск" />{:else}<span class="text-xs" aria-label="Нет отметки">·</span>{/if}
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold">{l.lesson_theme || 'Без темы'}</p>
          <p class="truncate text-xs text-muted">{formatDay(l.date_visit)} · {l.teacher_name}</p>
        </div>
        <div class="flex shrink-0 gap-1">
          {#each m as x, k (k)}<span class={cn('grid size-8 place-items-center rounded-lg text-sm font-bold', toneChip[markTone(x)])}>{x}</span>{/each}
        </div>
      </li>
    {:else}
      <li class="py-8 text-center text-sm text-muted">Занятий по предмету пока нет</li>
    {/each}
  </ol>
{/if}
