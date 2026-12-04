<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { motionOn } from '$lib/state.svelte';

  let { value, size = 132, stroke = 12, children }: { value: number; size?: number; stroke?: number; children?: Snippet } = $props();

  const r = $derived((size - stroke) / 2);
  const c = $derived(2 * Math.PI * r);
  const clamped = $derived(Math.max(0, Math.min(100, value)));

  // Кольцо «заполняется» один раз после монтирования; дальше просто следует за значением.
  let ready = $state(false);
  onMount(() => {
    if (!motionOn()) ready = true;
    else requestAnimationFrame(() => requestAnimationFrame(() => (ready = true)));
  });
  const offset = $derived(c * (1 - (ready ? clamped : 0) / 100));
</script>

<div class="relative grid place-items-center" style:width={`${size}px`} style:height={`${size}px`}>
  <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} class="-rotate-90" aria-hidden="true">
    <circle cx={size / 2} cy={size / 2} {r} fill="none" stroke="var(--bj-raised)" stroke-width={stroke} />
    <circle
      cx={size / 2}
      cy={size / 2}
      {r}
      fill="none"
      stroke="var(--bj-accent)"
      stroke-width={stroke}
      stroke-linecap="round"
      stroke-dasharray={c}
      stroke-dashoffset={offset}
      class="transition-[stroke-dashoffset] duration-[900ms] ease-out-quint"
    />
  </svg>
  <div class="absolute inset-0 grid place-items-center text-center">{@render children?.()}</div>
</div>
