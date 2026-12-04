<script lang="ts">
  import type { Visit } from '$lib/api';
  import { byDay } from '$lib/derive';
  import { cn, formatDay } from '$lib/utils';

  let { visits, weeks = 20 }: { visits: Visit[]; weeks?: number } = $props();

  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const days = $derived(byDay(visits));

  // Колонки: недели (слева старые), строки: пн–вс.
  const grid = $derived.by(() => {
    const today = new Date();
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
    const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - (weeks - 1) * 7);
    return Array.from({ length: weeks }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
        const key = iso(date);
        return { key, future: date > today, day: days.get(key) };
      }),
    );
  });

  function tone(day: ReturnType<typeof byDay> extends Map<string, infer D> ? D | undefined : never): string {
    if (!day) return 'bg-raised';
    if (day.absent) return day.present || day.late ? 'bg-warn/70' : 'bg-bad/80';
    if (day.late) return 'bg-warn/70';
    return 'bg-ok/80';
  }
  function label(c: (typeof grid)[number][number]): string {
    if (!c.day) return `${formatDay(c.key)}: занятий нет`;
    const parts = [c.day.present && `был ${c.day.present}`, c.day.late && `опоздал ${c.day.late}`, c.day.absent && `пропуск ${c.day.absent}`].filter(Boolean);
    return `${formatDay(c.key)}: ${parts.join(', ')}`;
  }
</script>

<div class="overflow-x-auto pb-1">
  <div class="flex min-w-max gap-1.5" role="img" aria-label="Календарь посещаемости за последние {weeks} недель">
    {#each grid as col, w (w)}
      <div class="flex flex-col gap-1.5">
        {#each col as c, d (c.key)}
          <span class={cn('bj-cell size-4 rounded-[5px] md:size-[18px]', c.future ? 'opacity-0' : tone(c.day))} style:--i={w * 7 + d} title={label(c)}></span>
        {/each}
      </div>
    {/each}
  </div>
</div>
<div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
  <span class="inline-flex items-center gap-1.5"><span class="size-3 rounded bg-ok/80"></span>Был</span>
  <span class="inline-flex items-center gap-1.5"><span class="size-3 rounded bg-warn/70"></span>Опоздал или часть пропущена</span>
  <span class="inline-flex items-center gap-1.5"><span class="size-3 rounded bg-bad/80"></span>Пропуск</span>
  <span class="inline-flex items-center gap-1.5"><span class="size-3 rounded bg-raised"></span>Нет занятий</span>
</div>
