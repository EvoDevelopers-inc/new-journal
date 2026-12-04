<script lang="ts" generics="T extends string">
  import type { Component } from 'svelte';
  import { cn } from '$lib/utils';

  type Tab = { value: T; label: string; count?: number | string; tone?: string; icon?: Component<{ class?: string; 'aria-hidden'?: 'true' | boolean }> };

  let {
    tabs,
    value = $bindable(),
    label,
    idBase,
    class: className = '',
  }: { tabs: Tab[]; value: T; label: string; idBase: string; class?: string } = $props();

  let list: HTMLElement | undefined = $state();
  let width = $state(0);
  let ind = $state({ x: 0, w: 0, ready: false });

  /** Индикатор едет к активной вкладке через transform и width; до первой замены ширину задаём без анимации. */
  $effect(() => {
    void value;
    void width;
    void tabs.length;
    const btn = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!btn) return;
    ind = { x: btn.offsetLeft, w: btn.offsetWidth, ready: true };
  });

  function onKey(e: KeyboardEvent) {
    const i = tabs.findIndex((t) => t.value === value);
    const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    if (!next) return;
    value = next.value;
    queueMicrotask(() => list?.querySelector<HTMLElement>(`[id="${idBase}-${next.value}"]`)?.focus());
  }
</script>

<div
  bind:this={list}
  bind:clientWidth={width}
  role="tablist"
  aria-label={label}
  tabindex="-1"
  class={cn('glass relative flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1 [scrollbar-width:none]', className)}
  onkeydown={onKey}
>
  <span
    class={cn('pointer-events-none absolute top-1 bottom-1 left-0 z-0 rounded-xl bg-[var(--bj-glass-hi)] shadow-[inset_0_1px_0_var(--bj-rim-a),0_0_22px_-8px_var(--bj-accent)]', ind.ready && 'transition-[transform,width] duration-300 ease-out-quint')}
    style:width={`${ind.w}px`}
    style:transform={`translateX(${ind.x}px)`}
    aria-hidden="true"
  ></span>
  {#each tabs as t (t.value)}
    {@const on = value === t.value}
    <button
      type="button"
      role="tab"
      id={`${idBase}-${t.value}`}
      aria-selected={on}
      aria-controls={`${idBase}-panel`}
      tabindex={on ? 0 : -1}
      class={cn(
        'relative z-10 flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-[color,transform] duration-150 ease-out active:scale-[0.97]',
        on ? 'text-fg' : 'text-muted hover:text-fg',
      )}
      onclick={() => (value = t.value)}
    >
      {#if t.icon}<t.icon class="size-4" aria-hidden="true" />{/if}
      {t.label}
      {#if t.count !== undefined && t.count !== ''}<span class={cn('rounded-full bg-raised px-2 py-0.5 text-xs font-bold tabular-nums', t.tone)}>{t.count}</span>{/if}
    </button>
  {/each}
</div>
