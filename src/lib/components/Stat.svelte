<script lang="ts">
  import { TrendingDown, TrendingUp, Minus } from '@lucide/svelte';
  import type { Component } from 'svelte';
  import { cn } from '$lib/utils';
  import Num from './Num.svelte';
  import Skeleton from './ui/Skeleton.svelte';
  import Card from './ui/Card.svelte';

  let {
    label,
    value,
    decimals = 0,
    suffix = '',
    delta = null,
    deltaGoodWhenUp = true,
    icon: Icon,
    loading = false,
    i = 0,
    hint,
    class: className = '',
  }: {
    label: string;
    value: number | null;
    decimals?: number;
    suffix?: string;
    /** Изменение к прошлому периоду */
    delta?: number | null;
    deltaGoodWhenUp?: boolean;
    icon: Component<{ class?: string; 'aria-hidden'?: 'true' }>;
    loading?: boolean;
    i?: number;
    hint?: string;
    class?: string;
  } = $props();

  const dir = $derived(delta == null || delta === 0 ? 0 : delta > 0 ? 1 : -1);
  const good = $derived(dir === 0 ? null : (dir > 0) === deltaGoodWhenUp);
  const deltaText = $derived(
    delta == null ? '' : `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta).toLocaleString('ru', { maximumFractionDigits: 1 })}${suffix === '%' ? ' п.п.' : ''}`,
  );
</script>

<Card {i} class={cn('p-4 md:p-5', className)}>
  <div class="flex items-start justify-between gap-3">
    <p class="text-[13px] font-medium text-muted">{label}</p>
    <Icon class="size-[18px] text-muted" aria-hidden="true" />
  </div>
  <div class="mt-3 flex items-end gap-3">
    {#if loading || value == null}
      <Skeleton class="h-10 w-24" />
    {:else}
      <p class="text-[34px] leading-none font-bold tracking-tight md:text-[40px]"><Num {value} {decimals} {suffix} /></p>
    {/if}
    {#if delta != null && !loading}
      <p
        class={cn('mb-1 inline-flex items-center gap-1 text-xs font-semibold', good === null ? 'text-muted' : good ? 'text-ok' : 'text-bad')}
      >
        {#if dir > 0}<TrendingUp class="size-3.5" aria-hidden="true" />{:else if dir < 0}<TrendingDown class="size-3.5" aria-hidden="true" />{:else}<Minus class="size-3.5" aria-hidden="true" />{/if}
        <span><span class="sr-only">{dir > 0 ? 'Выросло на' : dir < 0 ? 'Снизилось на' : 'Без изменений'}</span>{deltaText}</span>
      </p>
    {/if}
  </div>
  {#if hint}<p class="mt-2 text-xs text-muted">{hint}</p>{/if}
</Card>
