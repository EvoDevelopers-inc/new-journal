<script lang="ts">
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import { data } from '$lib/data';
  import { rise } from '$lib/motion';
  import { openSheet } from '$lib/ui.svelte';
  import { formatDay } from '$lib/utils';

  const news = data.news();
</script>

<div class="space-y-5">
  <header class="pt-2"><h1 class="text-3xl font-bold tracking-tight md:text-4xl">Новости</h1></header>

  {#if news.error}
    <State kind="error" text={news.error.message} onretry={() => news.reload()} />
  {:else if news.loading}
    <div class="space-y-2">{#each Array(5) as _, k (k)}<Skeleton class="h-20" />{/each}</div>
  {:else}
    <ul class="glass rounded-[28px] p-1.5">
      {#each news.data ?? [] as n, k (n.id_bbs)}
        <li use:rise={{ i: k, y: 8 }}>
          <button
            type="button"
            class="flex min-h-[72px] w-full cursor-pointer items-center gap-3 rounded-2xl border border-transparent px-4 py-3 text-left transition-[background-color,border-color,transform] duration-150 hover:border-line hover:bg-raised active:scale-[0.99]"
            onclick={() => openSheet({ type: 'news', id: n.id_bbs, title: n.theme })}
          >
            <span class="size-2.5 shrink-0 rounded-full {n.viewed ? 'bg-line' : 'bg-accent'}" aria-hidden="true"></span>
            <span class="min-w-0 flex-1">
              <span class="line-clamp-2 text-[15px] font-semibold">{n.theme}{#if !n.viewed}<span class="sr-only"> (не прочитано)</span>{/if}</span>
              <span class="mt-0.5 block text-xs text-muted">{formatDay(n.time)}</span>
            </span>
          </button>
        </li>
      {:else}
        <li><State text="Новостей нет" /></li>
      {/each}
    </ul>
  {/if}
</div>
