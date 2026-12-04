<script lang="ts">
  import { CircleAlert, Inbox } from '@lucide/svelte';
  import Button from './Button.svelte';

  let {
    kind = 'empty',
    text,
    onretry,
  }: { kind?: 'empty' | 'error'; text: string; onretry?: () => void } = $props();
</script>

<div class="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted" role={kind === 'error' ? 'alert' : undefined}>
  {#if kind === 'error'}
    <CircleAlert class="size-8 text-bad" aria-hidden="true" />
  {:else}
    <Inbox class="size-8" aria-hidden="true" />
  {/if}
  <p class="max-w-64">{text}</p>
  {#if kind === 'error' && onretry}
    <Button onclick={onretry}>Повторить</Button>
  {/if}
</div>
