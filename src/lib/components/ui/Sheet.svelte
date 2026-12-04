<script lang="ts">
  import { X } from '@lucide/svelte';
  import { Dialog } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import { ui } from '$lib/ui.svelte';

  let {
    open,
    onclose,
    title,
    description,
    children,
  }: { open: boolean; onclose: () => void; title: string; description?: string; children: Snippet } = $props();
</script>

<Dialog.Root {open} onOpenChange={(o) => !o && onclose()}>
  <Dialog.Portal to={ui.portal}>
    <Dialog.Overlay class="bj-overlay fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]" />
    <Dialog.Content
      class="bj-sheet glass-strong fixed z-50 flex flex-col overflow-hidden outline-none max-md:inset-x-2 max-md:bottom-2 max-md:max-h-[88dvh] max-md:rounded-[28px] md:inset-y-3 md:right-3 md:w-[min(560px,calc(100vw-1.5rem))] md:rounded-[32px]"
    >
      <header class="relative z-10 flex items-start justify-between gap-4 px-6 pt-6 pb-3">
        <div class="min-w-0">
          <Dialog.Title class="text-lg leading-snug font-bold tracking-tight">{title}</Dialog.Title>
          {#if description}<Dialog.Description class="mt-1 text-sm text-muted">{description}</Dialog.Description>{/if}
        </div>
        <Dialog.Close class="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-raised text-muted transition-[color,transform] duration-150 hover:text-fg active:scale-90" aria-label="Закрыть">
          <X class="size-[18px]" aria-hidden="true" />
        </Dialog.Close>
      </header>
      <div class="relative z-10 min-h-0 flex-1 overflow-y-auto px-6 pb-6">{@render children()}</div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
