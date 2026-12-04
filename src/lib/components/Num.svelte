<script lang="ts">
  import { countTo } from '$lib/motion';

  let { value, decimals = 0, suffix = '' }: { value: number; decimals?: number; suffix?: string } = $props();

  let shown = $state(0);
  const fmt = (v: number | null | undefined) => (v ?? 0).toLocaleString('ru', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  $effect(() => {
    return countTo(value, (v) => (shown = v));
  });
</script>

<span class="tabular-nums">{fmt(shown)}{suffix}</span>
