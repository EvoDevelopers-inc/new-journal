<script lang="ts">
  import { Popover } from 'bits-ui';
  import type { Component, Snippet } from 'svelte';
  import { ui } from '$lib/ui.svelte';
  import { cn } from '$lib/utils';

  // Маленькая иконка в строке задания: по нажатию или наведению показывает подсказку без открытия панели.
  let { icon: Icon, label, children, class: className = '' }: { icon: Component<{ class?: string; 'aria-hidden'?: 'true' | boolean }>; label: string; children: Snippet; class?: string } = $props();
</script>

<Popover.Root>
  <Popover.Trigger
    class={cn('grid size-9 cursor-pointer place-items-center rounded-xl text-muted transition-[color,background-color,transform] duration-150 hover:bg-raised hover:text-fg active:scale-90', className)}
    aria-label={label}
    title={label}
  >
    <Icon class="size-[18px]" aria-hidden="true" />
  </Popover.Trigger>
  <Popover.Portal to={ui.portal}>
    <Popover.Content class="bj-pop glass-strong z-50 w-[min(320px,calc(100vw-1.5rem))] rounded-2xl p-4 text-sm outline-none" sideOffset={8} align="end">
      <div class="relative z-10 space-y-1.5 leading-relaxed select-text">{@render children()}</div>
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>
