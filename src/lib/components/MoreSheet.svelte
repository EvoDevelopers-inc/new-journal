<script lang="ts">
  import { ChevronRight, ExternalLink, Keyboard } from '@lucide/svelte';
  import { NAV } from '$lib/nav';
  import { go, openClassic } from '$lib/state.svelte';
  import { closeSheet, ui } from '$lib/ui.svelte';

  const row = 'flex min-h-14 w-full cursor-pointer items-center gap-4 rounded-2xl px-3 text-left text-[15px] font-semibold transition-[background-color,transform] duration-150 hover:bg-raised active:scale-[0.99]';
</script>

<ul class="space-y-1">
  {#each NAV.filter((n) => n.group === 'more') as n (n.route)}
    <li>
      <button
        type="button"
        class={row}
        onclick={() => {
          closeSheet();
          go(n.route);
        }}
      >
        <span class="grid size-10 place-items-center rounded-xl bg-raised text-accent"><n.icon class="size-5" aria-hidden="true" /></span>
        <span class="flex-1">{n.label}</span>
        <ChevronRight class="size-4 text-muted" aria-hidden="true" />
      </button>
    </li>
  {/each}
  <li class="my-2 h-px bg-line" aria-hidden="true"></li>
  <li>
    <button type="button" class={row} onclick={() => ((ui.help = true), closeSheet())}>
      <span class="grid size-10 place-items-center rounded-xl bg-raised text-muted"><Keyboard class="size-5" aria-hidden="true" /></span>
      <span class="flex-1">Горячие клавиши</span>
    </button>
  </li>
  <li>
    <button type="button" class={row} onclick={() => openClassic('dashboard')}>
      <span class="grid size-10 place-items-center rounded-xl bg-raised text-muted"><ExternalLink class="size-5" aria-hidden="true" /></span>
      <span class="flex-1">Оригинальный журнал</span>
    </button>
  </li>
</ul>
