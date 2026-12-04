<script lang="ts">
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import { cn } from '$lib/utils';

  let { page = $bindable(), pages }: { page: number; pages: number } = $props();

  // Окно из семи кнопок: первая, последняя, соседи текущей и многоточия.
  const list = $derived.by(() => {
    if (pages <= 7) return Array.from({ length: pages }, (_, k) => k + 1);
    const set = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
    const sorted = [...set].sort((a, b) => a - b);
    const out: (number | '…')[] = [];
    sorted.forEach((n, k) => {
      if (k && n - (sorted[k - 1] as number) > 1) out.push('…');
      out.push(n);
    });
    return out;
  });
  const btn = 'grid min-h-10 min-w-10 cursor-pointer place-items-center rounded-xl px-2 text-sm font-semibold tabular-nums transition-[background-color,color,transform] duration-150 active:scale-95 disabled:cursor-default disabled:opacity-40';
</script>

{#if pages > 1}
  <nav class="flex flex-wrap items-center justify-center gap-1" aria-label="Страницы">
    <button type="button" class={cn(btn, 'text-muted hover:text-fg')} disabled={page <= 1} aria-label="Назад" onclick={() => (page -= 1)}><ChevronLeft class="size-4" aria-hidden="true" /></button>
    {#each list as n, k (k)}
      {#if n === '…'}<span class="px-1 text-muted" aria-hidden="true">…</span>
      {:else}<button type="button" class={cn(btn, n === page ? 'bg-accent text-accent-fg' : 'text-muted hover:bg-raised hover:text-fg')} aria-current={n === page ? 'page' : undefined} onclick={() => (page = n)}>{n}</button>{/if}
    {/each}
    <button type="button" class={cn(btn, 'text-muted hover:text-fg')} disabled={page >= pages} aria-label="Вперёд" onclick={() => (page += 1)}><ChevronRight class="size-4" aria-hidden="true" /></button>
  </nav>
{/if}
