<script lang="ts" generics="T extends string | number">
  import { cn } from '$lib/utils';

  type Option = { value: T; label: string; count?: number | string; tone?: string };

  let {
    options,
    value = $bindable(),
    label,
    class: className = '',
  }: { options: Option[]; value: T; label: string; class?: string } = $props();
</script>

<div role="radiogroup" aria-label={label} class={cn('flex gap-1 overflow-x-auto rounded-2xl border border-line bg-raised p-1', className)}>
  {#each options as o (o.value)}
    {@const on = value === o.value}
    <button
      type="button"
      role="radio"
      aria-checked={on}
      class={cn(
        'flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97]',
        on ? 'bg-[var(--bj-glass-hi)] text-fg shadow-[inset_0_1px_0_var(--bj-rim-a)]' : 'text-muted hover:text-fg',
      )}
      onclick={() => (value = o.value)}
    >
      {o.label}
      {#if o.count !== undefined}<span class={cn('rounded-full bg-raised px-2 py-0.5 text-xs font-bold tabular-nums', o.tone)}>{o.count}</span>{/if}
    </button>
  {/each}
</div>
