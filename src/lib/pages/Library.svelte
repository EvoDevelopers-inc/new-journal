<script lang="ts">
  import { Download, ExternalLink } from '@lucide/svelte';
  import { api } from '$lib/api';
  import Chip from '$lib/components/ui/Chip.svelte';
  import Segmented from '$lib/components/ui/Segmented.svelte';
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import { data } from '$lib/data';
  import { formatShort } from '$lib/utils';

  const counts = data.libraryCounts();
  // Названия типов материалов в API не отдаются, поэтому показываем номер раздела.
  const types = $derived((counts.data ?? []).filter((c) => c.materials_count > 0).sort((a, b) => a.material_type_id - b.material_type_id));
  let type = $state<number | null>(null);
  const active = $derived(type ?? types[0]?.material_type_id ?? null);
  const list = $derived(active === null ? null : data.library(active));

  const options = $derived(types.map((t) => ({ value: t.material_type_id, label: `Раздел ${t.material_type_id}`, count: t.new_count > 0 ? `+${t.new_count}` : t.materials_count })));
  const open = (id: number) => void api.markMaterialUsed(id).catch(() => {});
</script>

<div class="space-y-5">
  <header class="pt-2"><h1 class="text-3xl font-bold tracking-tight md:text-4xl">Библиотека</h1></header>

  {#if counts.error}
    <State kind="error" text={counts.error.message} onretry={() => counts.reload()} />
  {:else if counts.loading}
    <Skeleton class="h-12 w-full max-w-lg" />
  {:else if !types.length}
    <State text="В библиотеке пока ничего нет" />
  {:else}
    <Segmented label="Раздел библиотеки" {options} class="w-full" bind:value={() => active ?? 0, (v) => (type = v)} />

    {#if list?.error}
      <State kind="error" text={list.error.message} onretry={() => list.reload()} />
    {:else if list?.loading}
      <div class="space-y-2">{#each Array(5) as _, k (k)}<Skeleton class="h-20" />{/each}</div>
    {:else}
      <ul class="glass rounded-[28px] p-1.5">
        {#each list?.data ?? [] as m (m.material_id)}
          {@const href = m.link || m.download_url}
          <li>
            <a
              {href}
              target="_blank"
              rel="noopener noreferrer"
              class="group flex min-h-[72px] items-center gap-3 rounded-2xl border border-transparent px-4 py-3 transition-[background-color,border-color,transform] duration-150 hover:border-line hover:bg-raised active:scale-[0.99]"
              onclick={() => open(m.material_id)}
            >
              <span class="min-w-0 flex-1">
                <span class="block truncate text-[15px] font-semibold">{m.theme}{#if m.is_new_material}<Chip tone="ok" class="ml-2 align-middle">Новое</Chip>{/if}</span>
                <span class="mt-0.5 block truncate text-xs text-muted">{m.name_spec} · {formatShort(m.date)}</span>
              </span>
              {#if m.link}<ExternalLink class="size-4 shrink-0 text-muted" aria-label="Откроется в новой вкладке" />{:else}<Download class="size-4 shrink-0 text-muted" aria-label="Скачать" />{/if}
            </a>
          </li>
        {:else}
          <li><State text="В этом разделе пусто" /></li>
        {/each}
      </ul>
    {/if}
  {/if}
</div>
