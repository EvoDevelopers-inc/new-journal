<script lang="ts">
  import Avatar from './Avatar.svelte';
  import AmbientButton from './AmbientButton.svelte';
  import { Gem, Search, Sparkles } from '@lucide/svelte';
  import { go } from '$lib/state.svelte';
  import { session } from '$lib/session.svelte';
  import { openSheet, ui } from '$lib/ui.svelte';
  import Skeleton from './ui/Skeleton.svelte';

  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
</script>

<header class="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-3 px-4 py-4 md:px-8 md:py-5">
  <div class="ml-auto flex items-center gap-2">
    <button
      type="button"
      class="glass flex min-h-11 cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 text-sm text-muted transition-[color,transform] duration-150 hover:text-fg active:scale-[0.97] md:min-w-60"
      aria-label="Поиск и команды"
      onclick={() => (ui.palette = true)}
    >
      <Search class="relative z-10 size-[18px]" aria-hidden="true" />
      <span class="relative z-10 hidden flex-1 text-left md:block">Поиск по журналу</span>
      <kbd class="relative z-10 hidden rounded-md border border-line bg-raised px-1.5 py-0.5 text-[11px] font-semibold md:block">{isMac ? '⌘' : 'Ctrl'} K</kbd>
    </button>

    {#if session.coins !== null}
      <div class="glass hidden min-h-11 items-center gap-3 rounded-2xl px-4 text-sm font-bold tabular-nums lg:flex" title="Монеты и кристаллы">
        <span class="relative z-10 flex items-center gap-1.5"><span class="size-3 rounded-full bg-warn" aria-hidden="true"></span>{session.coins}<span class="sr-only"> монет</span></span>
        {#if session.gems !== null}
          <span class="relative z-10 flex items-center gap-1.5"><Gem class="size-3.5 text-ok" aria-hidden="true" />{session.gems}<span class="sr-only"> кристаллов</span></span>
        {/if}
      </div>
    {/if}

    <button type="button" class="glass grid size-11 cursor-pointer place-items-center rounded-2xl text-muted transition-[color,transform] duration-150 hover:text-accent active:scale-90" aria-label="Помощник" onclick={() => openSheet({ type: 'assistant' })}>
      <Sparkles class="relative z-10 size-5" aria-hidden="true" />
    </button>

    <AmbientButton />

    <button
      type="button"
      class="glass flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl py-1 pr-1 pl-1 sm:pr-4 transition-transform duration-150 active:scale-[0.97]"
      aria-label="Профиль"
      onclick={() => go('settings')}
    >
      <Avatar src={session.avatar} name={session.name} class="relative z-10 size-9" />
      <span class="relative z-10 hidden text-left sm:block">
        {#if session.name}
          <span class="block max-w-36 truncate text-sm leading-tight font-semibold">{session.name}</span>
          <span class="block max-w-36 truncate text-[11px] leading-tight text-muted">{session.group}</span>
        {:else}<Skeleton class="h-8 w-28" />{/if}
      </span>
    </button>
  </div>
</header>
