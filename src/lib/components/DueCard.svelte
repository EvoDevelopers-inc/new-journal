<script lang="ts">
  import { PartyPopper } from '@lucide/svelte';
  import { data, hwKey } from '$lib/data';
  import { byUrgency } from '$lib/homework';
  import { go } from '$lib/state.svelte';
  import { openSheet } from '$lib/ui.svelte';
  import HomeworkLine from './HomeworkLine.svelte';
  import Card from './ui/Card.svelte';
  import Skeleton from './ui/Skeleton.svelte';
  import State from './ui/State.svelte';

  let { i = 0 }: { i?: number } = $props();

  const current = data.hw(3);
  const overdue = data.hw(0);
  $effect(() => {
    void current.init();
    void overdue.init();
  });

  const list = $derived([...overdue.items, ...current.items].sort(byUrgency).slice(0, 4));
  const loading = $derived((current.loading && !current.items.length) || (overdue.loading && !overdue.items.length));
  const error = $derived(current.error ?? overdue.error);
</script>

<Card title="Что сдать" {i} class="h-full">
  {#snippet action()}
    <button type="button" class="min-h-8 cursor-pointer rounded-lg px-1 text-xs font-semibold text-accent hover:opacity-80" onclick={() => go('homework')}>Все задания</button>
  {/snippet}

  {#if error && !list.length}
    <State kind="error" text={error.message} onretry={() => { void current.reset(); void overdue.reset(); }} />
  {:else if loading}
    <div class="space-y-2"><Skeleton class="h-16" /><Skeleton class="h-16" /><Skeleton class="h-16" /></div>
  {:else if !list.length}
    <div class="flex flex-col items-center gap-2 py-8 text-center">
      <PartyPopper class="size-8 text-ok" aria-hidden="true" />
      <p class="font-semibold">Заданий к сдаче нет</p>
      <p class="text-sm text-muted">Просроченных тоже.</p>
    </div>
  {:else}
    <ul class="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-raised">
      {#each list as item (hwKey(item))}<li><HomeworkLine {item} onopen={(h) => openSheet({ type: 'homework', item: h })} /></li>{/each}
    </ul>
  {/if}
</Card>
