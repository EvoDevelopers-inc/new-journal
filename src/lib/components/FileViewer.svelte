<script lang="ts">
  import { Download, Eye, FileText } from '@lucide/svelte';
  import { openFile } from '$lib/ui.svelte';
  import Button from './ui/Button.svelte';

  // Файл по ссылке из журнала: «Посмотреть» открывает большое окно, «Скачать» отдаёт браузеру.
  let { url, title, hint }: { url: string; title: string; hint?: string } = $props();
</script>

<div class="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-raised p-3">
  <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent"><FileText class="size-[18px]" aria-hidden="true" /></span>
  <div class="min-w-0 flex-1">
    <p class="truncate text-sm font-semibold">{title}</p>
    {#if hint}<p class="truncate text-xs text-muted">{hint}</p>{/if}
  </div>
  <Button variant="soft" class="min-h-9 px-3" onclick={() => openFile({ name: title, url })}><Eye class="size-4" aria-hidden="true" />Открыть</Button>
  <a href={url} download target="_blank" rel="noopener noreferrer" class="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-2xl px-3 text-sm font-semibold text-muted transition-[color,transform] duration-150 hover:text-fg active:scale-[0.96]"><Download class="size-4" aria-hidden="true" />Скачать</a>
</div>
