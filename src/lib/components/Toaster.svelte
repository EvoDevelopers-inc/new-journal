<script lang="ts">
  import { CircleAlert, CircleCheck, Info } from '@lucide/svelte';
  import { dismiss, toasts } from '$lib/toast.svelte';
  import { cn } from '$lib/utils';
</script>

<div class="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6" role="status" aria-live="polite">
  {#each toasts as t (t.id)}
    <button
      type="button"
      class="bj-toast glass-strong pointer-events-auto flex max-w-md cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-medium"
      onclick={() => dismiss(t.id)}
    >
      {#if t.kind === 'success'}<CircleCheck class="size-5 shrink-0 text-ok" aria-hidden="true" />
      {:else if t.kind === 'error'}<CircleAlert class="size-5 shrink-0 text-bad" aria-hidden="true" />
      {:else}<Info class={cn('size-5 shrink-0 text-info')} aria-hidden="true" />{/if}
      <span class="relative z-10">{t.text}</span>
    </button>
  {/each}
</div>
