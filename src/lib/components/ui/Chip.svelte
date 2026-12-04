<script lang="ts">
  import type { Snippet } from 'svelte';
  import { toneChip, type Tone } from '$lib/homework';
  import { cn } from '$lib/utils';

  let { tone = 'muted', class: className = '', children }: { tone?: Tone; class?: string; children: Snippet } = $props();
</script>

<span class={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap', toneChip[tone], className)}>{@render children()}</span>
