<script lang="ts">
  import type { Snippet } from 'svelte';
  import { rise } from '$lib/motion';
  import { cn } from '$lib/utils';

  let {
    title,
    i = 0,
    class: className = '',
    action,
    children,
  }: {
    title?: string;
    i?: number;
    class?: string;
    action?: Snippet;
    children: Snippet;
  } = $props();
</script>

<section use:rise={{ i }} class={cn('glass min-w-0 rounded-[28px] p-5 md:p-6', className)}>
  {#if title || action}
    <header class="relative z-10 mb-4 flex min-h-8 items-center justify-between gap-3">
      {#if title}<h2 class="text-[15px] font-semibold tracking-tight">{title}</h2>{/if}
      {@render action?.()}
    </header>
  {/if}
  <div class="relative z-10">{@render children()}</div>
</section>
