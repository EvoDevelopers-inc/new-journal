<script lang="ts">
  import { data } from '$lib/data';
  import { go } from '$lib/state.svelte';
  import { openSheet } from '$lib/ui.svelte';
  import { formatShort } from '$lib/utils';
  import Card from './ui/Card.svelte';
  import Skeleton from './ui/Skeleton.svelte';
  import State from './ui/State.svelte';

  let { i = 0 }: { i?: number } = $props();
  const news = data.news();
</script>

<Card title="Новости" {i}>
  {#snippet action()}
    <button type="button" class="min-h-8 cursor-pointer rounded-lg px-1 text-xs font-semibold text-accent hover:opacity-80" onclick={() => go('news')}>Все новости</button>
  {/snippet}

  {#if news.error}
    <State kind="error" text={news.error.message} onretry={() => news.reload()} />
  {:else if news.loading}
    <div class="space-y-3"><Skeleton class="h-12" /><Skeleton class="h-12" /><Skeleton class="h-12" /></div>
  {:else}
    <ul class="-mx-2">
      {#each (news.data ?? []).slice(0, 5) as n (n.id_bbs)}
        <li>
          <button type="button" class="flex min-h-14 w-full cursor-pointer items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors duration-150 hover:bg-raised" onclick={() => openSheet({ type: 'news', id: n.id_bbs, title: n.theme })}>
            <span class="mt-2 size-2 shrink-0 rounded-full {n.viewed ? 'bg-line' : 'bg-accent'}" aria-hidden="true"></span>
            <span class="min-w-0">
              <span class="line-clamp-2 text-sm font-semibold">{n.theme}{#if !n.viewed}<span class="sr-only"> (не прочитано)</span>{/if}</span>
              <span class="mt-0.5 block text-xs text-muted">{formatShort(n.time)}</span>
            </span>
          </button>
        </li>
      {:else}
        <State text="Новостей нет" />
      {/each}
    </ul>
  {/if}
</Card>
