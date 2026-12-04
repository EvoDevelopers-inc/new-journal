<script lang="ts">
  import { Download, Eye, Pencil, X } from '@lucide/svelte';
  import { saveBytes } from '$lib/files/download';
  import { extOf, CODE, TEXT } from '$lib/files/kind';
  import { openFile } from '$lib/ui.svelte';
  import Button from './ui/Button.svelte';

  // Приложенный файл: открывается в большом окне, там же его можно поправить перед отправкой.
  let {
    file,
    source,
    onreplace,
    onremove,
  }: { file: File; source?: string; onreplace: (f: File, source?: string) => void; onremove: () => void } = $props();

  const ext = $derived(extOf(file.name));
  const editable = $derived(source !== undefined || ['docx', 'ipynb'].includes(ext) || CODE.includes(ext) || TEXT.includes(ext));
  const open = (edit = false) => openFile({ name: file.name, file, source, editable: edit ? true : editable, edit, onsave: onreplace });
</script>

<div class="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-raised p-3">
  <Button variant="ghost" class="min-h-9 px-3" onclick={() => open()}><Eye class="size-4" aria-hidden="true" />Открыть</Button>
  {#if editable}<Button variant="ghost" class="min-h-9 px-3" onclick={() => open(true)}><Pencil class="size-4" aria-hidden="true" />Править</Button>{/if}
  <Button variant="ghost" class="min-h-9 px-3" onclick={() => saveBytes(file.name, file)}><Download class="size-4" aria-hidden="true" />Скачать</Button>
  <button type="button" class="ml-auto grid size-9 cursor-pointer place-items-center rounded-xl text-muted transition-colors hover:text-bad" aria-label="Убрать файл" onclick={onremove}><X class="size-4" aria-hidden="true" /></button>
</div>
