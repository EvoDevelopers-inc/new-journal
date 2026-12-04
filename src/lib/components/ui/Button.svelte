<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cn } from '$lib/utils';

  type Variant = 'primary' | 'soft' | 'ghost' | 'danger';

  let {
    variant = 'soft',
    class: className = '',
    onclick,
    label,
    disabled = false,
    type = 'button',
    children,
    ...rest
  }: {
    variant?: Variant;
    class?: string;
    onclick?: (e: MouseEvent) => void;
    /** aria-label для кнопок только с иконкой */
    label?: string;
    disabled?: boolean;
    type?: 'button' | 'submit';
    children: Snippet;
    [key: string]: unknown;
  } = $props();

  const styles: Record<Variant, string> = {
    primary: 'bg-accent text-accent-fg shadow-[0_8px_28px_-8px_var(--bj-accent)] hover:brightness-110',
    soft: 'border border-line bg-raised text-fg hover:bg-[var(--bj-glass-hi)]',
    ghost: 'text-muted hover:bg-raised hover:text-fg',
    danger: 'bg-bad/15 text-bad hover:bg-bad/25',
  };
</script>

<button
  {type}
  {disabled}
  aria-label={label}
  {onclick}
  class={cn(
    'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold whitespace-nowrap transition-[background-color,color,filter,transform,box-shadow] duration-150 ease-out active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50',
    styles[variant],
    className,
  )}
  {...rest}
>
  {@render children()}
</button>
