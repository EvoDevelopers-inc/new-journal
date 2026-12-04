<script lang="ts">
  import { Download, FileText, X } from '@lucide/svelte';
  import { fade, scale } from 'svelte/transition';
  import { saveBytes } from '$lib/files/download';
  import { readBytes } from '$lib/opencode.svelte';
  import { closeFile, ui } from '$lib/ui.svelte';
  import FileView from './FileView.svelte';

  // Большое окно просмотра поверх всего: файл из журнала скачивается через расширение, локальный читается сразу.
  const target = $derived(ui.file);
  let loaded = $state<{ name: string; bytes: Uint8Array } | null>(null);
  let error = $state('');
  let busy = $state(false);
  let dialog: HTMLDivElement | undefined = $state();

  $effect(() => {
    const t = target;
    loaded = null;
    error = '';
    if (!t) return;
    let dead = false;
    busy = true;
    (async () => {
      try {
        if (t.file) {
          const bytes = new Uint8Array(await t.file.arrayBuffer());
          if (!dead) loaded = { name: t.file.name, bytes };
        } else if (t.url) {
          const r = await readBytes(t.url);
          // Имя из заголовка надёжнее подписи в журнале: в нём есть расширение.
          if (!dead) loaded = { name: /\.[a-z0-9]{2,5}$/i.test(r.name) ? r.name : t.name, bytes: r.bytes };
        }
      } catch (e) {
        if (!dead) error = e instanceof Error ? e.message : 'Не удалось открыть файл';
      } finally {
        if (!dead) busy = false;
      }
    })();
    queueMicrotask(() => dialog?.focus());
    return () => {
      dead = true;
    };
  });

  // Esc закрывает только это окно, а не панель под ним.
  $effect(() => {
    if (!target) return;
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      closeFile();
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  });

  const title = $derived(loaded?.name ?? target?.name ?? '');
  const download = () => {
    if (loaded) saveBytes(loaded.name, loaded.bytes);
    else if (target?.url) window.open(target.url, '_blank', 'noopener,noreferrer');
  };
</script>

{#if target}
  <div class="fixed inset-0 z-[70] grid place-items-center p-2 sm:p-6" role="presentation">
    <button type="button" class="absolute inset-0 cursor-default bg-black/70" aria-label="Закрыть окно просмотра" tabindex="-1" onclick={closeFile} transition:fade={{ duration: 150 }}></button>
    <div
      bind:this={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabindex="-1"
      class="glass-strong relative flex h-full max-h-[min(900px,100%)] w-full max-w-[1100px] flex-col overflow-hidden rounded-[28px] outline-none"
      transition:scale={{ start: 0.97, duration: 180 }}
    >
      <header class="relative z-10 flex items-center gap-3 border-b border-line px-5 py-3">
        <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent"><FileText class="size-[18px]" aria-hidden="true" /></span>
        <h2 class="min-w-0 flex-1 truncate text-base font-bold">{title}</h2>
        <button type="button" class="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted transition-colors hover:text-fg" onclick={download}><Download class="size-4" aria-hidden="true" /><span class="max-sm:hidden">Скачать</span></button>
        <button type="button" class="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-raised text-muted transition-[color,transform] duration-150 hover:text-fg active:scale-90" aria-label="Закрыть" onclick={closeFile}><X class="size-[18px]" aria-hidden="true" /></button>
      </header>
      <div class="relative z-10 min-h-0 flex-1 p-4 sm:p-5">
        {#if error}
          <p class="p-2 text-sm text-warn" role="alert">{error} Попробуйте «Скачать».</p>
        {:else if busy || !loaded}
          <p class="p-2 text-sm text-muted" role="status">Скачиваем файл…</p>
        {:else}
          {#key loaded}
            <FileView name={loaded.name} bytes={loaded.bytes} source={target.source} editable={target.editable} startEdit={target.edit} onsave={target.onsave} ondownload={saveBytes} />
          {/key}
        {/if}
      </div>
    </div>
  </div>
{/if}
