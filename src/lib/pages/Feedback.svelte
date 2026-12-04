<script lang="ts">
  import { MessageSquareQuote } from '@lucide/svelte';
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import { data } from '$lib/data';
  import { rise } from '$lib/motion';
  import { formatDay } from '$lib/utils';

  const reviews = data.reviews();
</script>

<div class="space-y-5">
  <header class="pt-2"><h1 class="text-3xl font-bold tracking-tight md:text-4xl">Отзывы преподавателей</h1></header>

  {#if reviews.error}
    <State kind="error" text={reviews.error.message} onretry={() => reviews.reload()} />
  {:else if reviews.loading}
    <div class="space-y-3">{#each Array(3) as _, k (k)}<Skeleton class="h-28" />{/each}</div>
  {:else}
    <ul class="space-y-3">
      {#each reviews.data ?? [] as r, k (r.date + r.teacher + k)}
        <li use:rise={{ i: k }} class="glass rounded-[28px] p-5">
          <div class="relative z-10">
            <div class="flex items-start gap-3">
              <MessageSquareQuote class="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
              <p class="text-[15px] leading-relaxed whitespace-pre-line">{r.message}</p>
            </div>
            <p class="mt-3 pl-8 text-xs text-muted">{r.teacher} · {r.full_spec || r.spec} · {formatDay(r.date)}</p>
          </div>
        </li>
      {:else}
        <li><State text="Отзывов пока нет" /></li>
      {/each}
    </ul>
  {/if}
</div>
