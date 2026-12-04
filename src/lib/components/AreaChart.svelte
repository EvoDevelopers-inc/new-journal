<script lang="ts">
  import { draw, fadeIn } from '$lib/motion';
  import { cn } from '$lib/utils';

  type Point = { label: string; value: number | null };

  let {
    points,
    max,
    min = 0,
    unit = '',
    tone = 'text-accent',
    title,
    height = 260,
    fit = true,
  }: {
    points: Point[];
    /** Жёсткие границы шкалы: сама шкала подгоняется под данные внутри них */
    max: number;
    min?: number;
    unit?: string;
    /** Tailwind-класс цвета линии, например text-bad */
    tone?: string;
    title: string;
    height?: number;
    /** Подгонять шкалу под данные, а не рисовать от min до max */
    fit?: boolean;
  } = $props();

  const uid = $props.id();
  // Ширину берём у контейнера, чтобы подписи осей оставались читаемыми на любом экране.
  let width = $state(640);
  const W = $derived(Math.max(width, 260));
  const H = $derived(height);
  const PL = 40;
  const PR = 16;
  const PT = 26;
  const PB = 32;

  const values = $derived(points.map((p) => p.value).filter((v): v is number => v !== null));

  // Шкала: «красивый» шаг, запас сверху и снизу, внутри жёстких границ.
  const scale = $derived.by(() => {
    if (!fit || !values.length) return { lo: min, hi: max, step: (max - min) / 4 };
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    const span = Math.max(hi - lo, (max - min) * 0.12);
    lo -= span * 0.35;
    hi += span * 0.35;
    const raw = (hi - lo) / 4;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
    lo = Math.max(min, Math.floor(lo / step) * step);
    hi = Math.min(max, Math.ceil(hi / step) * step);
    if (hi - lo < step) hi = Math.min(max, lo + step * 2);
    return { lo, hi, step };
  });

  const ticks = $derived.by(() => {
    const out: number[] = [];
    for (let v = scale.lo; v <= scale.hi + 1e-9; v += scale.step) out.push(Math.round(v * 100) / 100);
    return out;
  });

  const n = $derived(points.length);
  // Точки стоят в центрах равных ячеек: крайние подписи не липнут к краю, а график заполняет всю ширину.
  const x = (i: number) => PL + ((i + 0.5) / Math.max(n, 1)) * (W - PL - PR);
  const y = (v: number) => PT + (1 - (v - scale.lo) / (scale.hi - scale.lo || 1)) * (H - PT - PB);

  const runs = $derived.by(() => {
    const out: { i: number; v: number }[][] = [];
    let cur: { i: number; v: number }[] = [];
    points.forEach((p, i) => {
      if (p.value === null) {
        if (cur.length) out.push(cur);
        cur = [];
      } else cur.push({ i, v: p.value });
    });
    if (cur.length) out.push(cur);
    return out;
  });

  // Монотонная кривая без перелётов: контрольные точки на середине по X.
  const line = (run: { i: number; v: number }[]) =>
    run.reduce((d, p, k) => {
      if (k === 0) return `M${x(p.i)},${y(p.v)}`;
      const prev = run[k - 1]!;
      const mx = (x(prev.i) + x(p.i)) / 2;
      return `${d} C${mx},${y(prev.v)} ${mx},${y(p.v)} ${x(p.i)},${y(p.v)}`;
    }, '');
  const area = (run: { i: number; v: number }[]) => `${line(run)} L${x(run.at(-1)!.i)},${H - PB} L${x(run[0]!.i)},${H - PB} Z`;

  const lineKey = $derived(points.map((p) => p.value).join('|'));
  const band = $derived((W - PL - PR) / Math.max(n, 1));
  const labelled = $derived(points.length <= 10 && band >= 34);
  /** Подписи оси через шаг, чтобы на узком экране не слипались; считаем от последнего месяца. */
  const stride = $derived(Math.max(1, Math.ceil(38 / Math.max(band, 1))));
  const showTick = (i: number) => (n - 1 - i) % stride === 0 || active === i;

  let active = $state<number | null>(null);
  let box: HTMLDivElement | undefined = $state();

  function onMove(e: PointerEvent) {
    if (!box) return;
    const px = e.clientX - box.getBoundingClientRect().left;
    let best = 0;
    points.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    });
    active = points[best]?.value === null ? null : best;
  }

  const fmt = (v: number | null | undefined) => (v ?? 0).toLocaleString('ru', { maximumFractionDigits: 1 });
</script>

<div
  bind:this={box}
  bind:clientWidth={width}
  class={cn('relative', tone)}
  role="img"
  aria-label={`${title}: ${points.map((p) => `${p.label} ${p.value === null ? 'нет данных' : fmt(p.value) + unit}`).join(', ')}`}
  onpointermove={onMove}
  onpointerleave={() => (active = null)}
>
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} class="block touch-pan-y overflow-visible" aria-hidden="true">
    <defs>
      <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="currentColor" stop-opacity="0.34" />
        <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
      </linearGradient>
    </defs>

    {#each ticks as g, k (g)}
      <line x1={PL} x2={W - PR} y1={y(g)} y2={y(g)} stroke="var(--bj-line)" stroke-dasharray={k === 0 ? '' : '3 5'} />
      <text x={PL - 10} y={y(g) + 4} text-anchor="end" font-size="11" fill="var(--bj-muted)">{fmt(g)}</text>
    {/each}

    {#each points as p, i (p.label + i)}
      {#if showTick(i)}<text x={x(i)} y={H - 9} text-anchor="middle" font-size="11" fill={active === i ? 'currentColor' : 'var(--bj-muted)'} font-weight={active === i ? 700 : 400}>{p.label}</text>{/if}
    {/each}

    {#key lineKey}
      {#each runs as run (run[0]!.i)}
        {#if run.length > 1}
          <path d={area(run)} fill={`url(#${uid}-fill)`} use:fadeIn />
          <path d={line(run)} fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" use:draw />
        {/if}
      {/each}
      {#each points as p, i (p.label + i)}
        {#if p.value !== null}
          <circle cx={x(i)} cy={y(p.value)} r={active === i ? 6 : 4} fill="var(--bj-bg)" stroke="currentColor" stroke-width="2.5" class="transition-[r] duration-150" />
          {#if labelled && active !== i}
            <text x={x(i)} y={y(p.value) - 12} text-anchor="middle" font-size="11" font-weight="700" fill="var(--bj-fg)">{fmt(p.value)}{unit}</text>
          {/if}
        {/if}
      {/each}
    {/key}

    {#if active !== null && points[active]?.value != null}
      <line x1={x(active)} x2={x(active)} y1={PT} y2={H - PB} stroke="currentColor" stroke-opacity="0.3" />
    {/if}
  </svg>

  {#if active !== null && points[active]?.value != null}
    {@const p = points[active]!}
    <div
      class="pointer-events-none absolute top-0 -translate-x-1/2 rounded-xl border border-line bg-[var(--bj-sheet)] px-3 py-1.5 text-xs shadow-lg backdrop-blur-xl"
      style:left={`${Math.min(Math.max(x(active), 60), W - 60)}px`}
    >
      <span class="text-muted">{p.label}</span>
      <span class="ml-1.5 font-bold text-fg tabular-nums">{fmt(p.value as number)}{unit}</span>
    </div>
  {/if}
</div>
