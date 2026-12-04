<script lang="ts">
  import { Ellipsis } from '@lucide/svelte';
  import { animate } from 'motion';
  import { onMount } from 'svelte';
  import { data } from '$lib/data';
  import { NAV } from '$lib/nav';
  import { go, motionOn, nav } from '$lib/state.svelte';
  import { cn } from '$lib/utils';
  import { openSheet } from '$lib/ui.svelte';

  const counters = data.hwCounters();
  const news = data.news();
  const badges = $derived<Record<string, number>>({
    homework: counters.data?.[0] ?? 0,
    news: Array.isArray(news.data) ? news.data.filter((n) => !n.viewed).length : 0,
  });

  // На телефоне в панели четыре главных раздела и «Ещё», на десктопе все.
  const mobileMain = NAV.filter((n) => n.group === 'main');
  const moreActive = $derived(!mobileMain.some((n) => n.route === nav.route));

  let box: HTMLElement | undefined = $state();
  let blob: HTMLElement | undefined = $state();
  let first = true;

  /** «Жидкий» индикатор: пружина переносит каплю к активной кнопке. */
  function place() {
    if (!box || !blob) return;
    const desktop = window.matchMedia('(min-width: 768px)').matches;
    const key = desktop || !moreActive ? nav.route : 'more';
    const btn = box.querySelector<HTMLElement>(`[data-nav="${key}"]:not([hidden])`);
    const visible = btn && btn.offsetParent !== null;
    blob.style.opacity = visible ? '1' : '0';
    if (!visible || !btn) return;
    const to = desktop ? { y: btn.offsetTop, x: btn.offsetLeft } : { x: btn.offsetLeft, y: btn.offsetTop };
    blob.style.width = `${btn.offsetWidth}px`;
    blob.style.height = `${btn.offsetHeight}px`;
    if (first || !motionOn()) {
      blob.style.transform = `translate(${to.x}px, ${to.y}px)`;
      first = false;
    } else {
      animate(blob, { x: to.x, y: to.y }, { type: 'spring', stiffness: 420, damping: 30, mass: 0.9 });
    }
  }

  $effect(() => {
    void nav.route;
    void moreActive;
    queueMicrotask(place);
  });
  onMount(() => {
    const ro = new ResizeObserver(() => ((first = true), place()));
    if (box) ro.observe(box);
    return () => ro.disconnect();
  });

  const item =
    'relative z-10 flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-2xl text-muted transition-[color,transform] duration-150 ease-out hover:text-fg active:scale-90 max-md:size-[52px] max-md:flex-1';
  const tip =
    'pointer-events-none absolute left-full ml-4 hidden -translate-x-1 rounded-xl border border-line bg-[var(--bj-sheet)] px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-fg opacity-0 shadow-lg backdrop-blur-xl transition-[opacity,transform] duration-150 ease-out md:block md:group-hover:translate-x-0 md:group-hover:opacity-100 md:group-focus-visible:translate-x-0 md:group-focus-visible:opacity-100';
</script>

<nav
  bind:this={box}
  aria-label="Основная навигация"
  class="glass fixed z-30 flex max-md:inset-x-3 max-md:bottom-3 max-md:rounded-[26px] max-md:p-1.5 md:top-1/2 md:left-4 md:max-h-[calc(100dvh-2rem)] md:w-[68px] md:-translate-y-1/2 md:flex-col md:items-center md:gap-1 md:overflow-y-auto md:rounded-[30px] md:p-2.5"
>
  <span
    bind:this={blob}
    class="pointer-events-none absolute top-0 left-0 z-0 rounded-2xl border border-[color-mix(in_srgb,var(--bj-accent)_38%,transparent)] bg-[color-mix(in_srgb,var(--bj-accent)_16%,transparent)] opacity-0 shadow-[inset_0_1px_0_color-mix(in_srgb,var(--bj-accent)_30%,transparent),0_0_22px_-8px_var(--bj-accent)]"
    aria-hidden="true"
  ></span>

  {#each NAV as n (n.route)}
    {@const active = nav.route === n.route}
    {@const badge = badges[n.route] ?? 0}
    <button
      type="button"
      data-nav={n.route}
      hidden={false}
      class={cn(item, 'group', n.group === 'more' && 'max-md:hidden', active && 'text-accent')}
      aria-label={n.label}
      aria-current={active ? 'page' : undefined}
      onclick={() => go(n.route)}
    >
      <n.icon class="size-[22px]" aria-hidden="true" />
      {#if badge > 0}
        <span class={cn('absolute top-1.5 right-1.5 grid min-w-4 place-items-center rounded-full px-1 text-[10px] leading-4 font-bold', n.route === 'homework' ? 'bg-bad text-white' : 'bg-accent text-accent-fg')}>{badge > 99 ? '99+' : badge}</span>
      {/if}
      <span class={tip}>{n.label}</span>
    </button>
    {#if n.route === 'progress'}<span class="my-1.5 hidden h-px w-7 bg-line md:block" aria-hidden="true"></span>{/if}
    {#if n.route === 'payment'}<span class="my-1.5 hidden h-px w-7 bg-line md:block" aria-hidden="true"></span>{/if}
  {/each}

  <button
    type="button"
    data-nav="more"
    class={cn(item, 'group md:hidden', moreActive && 'text-accent')}
    aria-label="Ещё разделы"
    onclick={() => openSheet({ type: 'more' })}
  >
    <Ellipsis class="size-[22px]" aria-hidden="true" />
  </button>
</nav>
