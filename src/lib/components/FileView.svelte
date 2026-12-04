<script lang="ts">
  import { ArrowLeft, Download, FileArchive, FileText, Folder, Save } from '@lucide/svelte';
  import { onDestroy } from 'svelte';
  import { decodeUtf8, extractText, unzip } from '$lib/extract';
  import { detectKind, extOf, IMAGE_MIME, officeKind, type Kind } from '$lib/files/kind';
  import { renderOffice, type Office } from '$lib/files/office-html';
  import { docxFile } from '$lib/md/docx';
  import { cn } from '$lib/utils';
  import CodeEditor from './CodeEditor.svelte';
  import FileView from './FileView.svelte';
  import RichText from './RichText.svelte';
  import Button from './ui/Button.svelte';

  // Показывает файл по его содержимому: документы страницами, архивы деревом, код в редакторе.
  let {
    name,
    bytes,
    source,
    editable = false,
    startEdit = false,
    onsave,
    ondownload,
  }: { name: string; bytes: Uint8Array; source?: string; editable?: boolean; startEdit?: boolean; onsave?: (file: File, source?: string) => void; ondownload?: (name: string, bytes: Uint8Array) => void } = $props();

  let kind = $state<Kind>('binary');
  let office = $state<Office | null>(null);
  let part = $state(0);
  let text = $state('');
  let draft = $state('');
  let tab = $state<'view' | 'edit'>('view');
  let error = $state('');
  let loading = $state(true);
  let entries = $state<{ name: string; data: Uint8Array }[]>([]);
  let inner = $state<{ name: string; data: Uint8Array } | null>(null);
  let url = $state('');
  let pdfText = $state('');
  let note = $state('');

  const ext = $derived(extOf(name));
  const base = $derived(name.replace(/\.[^.]+$/, ''));
  const dirty = $derived(draft !== text);

  const cells = $derived.by(() => {
    if (kind !== 'ipynb') return null;
    try {
      const nb = JSON.parse(text) as { cells?: { cell_type: string; source: string | string[]; outputs?: { text?: string | string[]; data?: Record<string, string | string[]> }[] }[] };
      const join = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join('') : (v ?? ''));
      return (nb.cells ?? []).map((c) => ({
        type: c.cell_type,
        src: join(c.source),
        out: (c.outputs ?? []).map((o) => join(o.text) || join(o.data?.['text/plain'])).filter(Boolean).join('\n'),
      }));
    } catch {
      return null;
    }
  });

  $effect(() => {
    void bytes;
    void name;
    let dead = false;
    (async () => {
      loading = true;
      error = '';
      office = null;
      inner = null;
      part = 0;
      tab = startEdit ? 'edit' : 'view';
      note = '';
      try {
        let k = detectKind(name, bytes);
        if (k === 'zip') {
          const list = [...(await unzip(bytes, true)).entries()].map(([n, data]) => ({ name: n, data }));
          const o = officeKind(list.map((e) => e.name));
          if (o) k = o;
          else entries = list.sort((a, b) => a.name.localeCompare(b.name));
        }
        if (dead) return;
        if (k === 'docx' || k === 'pptx' || k === 'xlsx') {
          office = await renderOffice(bytes, k);
          if (k === 'docx') {
            text = source ?? (await extractText(name, bytes).then((r) => r.text, () => ''));
            draft = text;
          }
        } else if (k === 'image') {
          url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: IMAGE_MIME[ext] ?? 'image/png' }));
        } else if (k === 'pdf') {
          url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
          pdfText = await extractText(name, bytes).then((r) => r.text, () => '');
        } else if (k === 'code' || k === 'text' || k === 'ipynb') {
          text = decodeUtf8(bytes);
          draft = text;
        }
        if (!dead) kind = k;
      } catch (e) {
        error = e instanceof Error ? e.message : 'Не удалось открыть файл';
      } finally {
        if (!dead) loading = false;
      }
    })();
    return () => {
      dead = true;
    };
  });

  onDestroy(() => url && URL.revokeObjectURL(url));

  function save() {
    if (kind === 'docx') {
      const f = docxFile(draft, base);
      onsave?.(new File([f], `${base}.docx`, { type: f.type }), draft);
    } else onsave?.(new File([draft], name, { type: 'text/plain' }));
    text = draft;
  }

  const size = (n: number) => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} МБ` : n > 1024 ? `${Math.round(n / 1024)} КБ` : `${n} Б`);
  const canEdit = $derived(editable && (kind === 'code' || kind === 'text' || kind === 'ipynb' || kind === 'docx'));
</script>

{#if loading}
  <p class="p-6 text-sm text-muted" role="status">Открываем файл…</p>
{:else if error}
  <div class="p-6 text-sm"><p class="text-warn" role="alert">{error}</p></div>
{:else if inner}
  <div class="flex h-full min-h-0 flex-col gap-3">
    <button type="button" class="inline-flex w-fit cursor-pointer items-center gap-1.5 text-sm font-semibold text-accent hover:underline" onclick={() => (inner = null)}><ArrowLeft class="size-4" aria-hidden="true" />Назад к архиву</button>
    <div class="min-h-0 flex-1 overflow-auto"><FileView name={inner.name.split('/').pop() ?? inner.name} bytes={inner.data} {ondownload} /></div>
  </div>
{:else}
  <div class="flex h-full min-h-0 flex-col gap-3">
    {#if canEdit}
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex gap-1 rounded-full border border-line p-0.5" role="tablist" aria-label="Режим файла">
          {#each [['view', kind === 'docx' ? 'Как в Word' : 'Просмотр'], ['edit', kind === 'docx' ? 'Править текст' : 'Править']] as [v, l] (v)}
            <button type="button" role="tab" aria-selected={tab === v} class={cn('min-h-8 cursor-pointer rounded-full px-4 text-xs font-semibold transition-colors', tab === v ? 'bg-accent text-accent-fg' : 'text-muted hover:text-fg')} onclick={() => (tab = v as typeof tab)}>{l}</button>
          {/each}
        </div>
        {#if tab === 'edit'}
          <Button variant="primary" class="ml-auto min-h-9 px-4" disabled={!dirty} onclick={save}><Save class="size-4" aria-hidden="true" />Сохранить в файл</Button>
        {/if}
      </div>
      {#if tab === 'edit' && kind === 'docx'}<p class="text-xs text-warn">Текст правится как Markdown. При сохранении получится новый .docx без картинок и сложного оформления.</p>{/if}
    {/if}

    <div class="min-h-0 flex-1 overflow-auto">
      {#if tab === 'edit' && canEdit}
        <CodeEditor class="h-full min-h-[50dvh]" value={draft} ext={kind === 'docx' ? 'md' : ext} onchange={(v) => (draft = v)} />
      {:else if office}
        {#if office.parts.length > 1}
          <div class="mb-3 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label={office.kind === 'pptx' ? 'Слайды' : 'Листы'}>
            {#each office.parts as p, i (i)}
              <button type="button" role="tab" aria-selected={part === i} class={cn('min-h-9 shrink-0 cursor-pointer rounded-full border px-4 text-xs font-semibold transition-colors', part === i ? 'border-accent bg-accent/15 text-fg' : 'border-line text-muted hover:text-fg')} onclick={() => (part = i)}>{p.title}</button>
            {/each}
          </div>
        {/if}
        <article class={cn('paper', office.kind === 'docx' ? 'paper-page' : office.kind === 'pptx' ? 'paper-slide' : 'paper-sheet')}>{@html office.parts[part]?.html ?? ''}</article>
      {:else if kind === 'code' || kind === 'text'}
        <CodeEditor class="h-full min-h-[50dvh]" value={text} {ext} readonly />
      {:else if kind === 'ipynb'}
        {#if cells}
          <div class="space-y-3">
            {#each cells as c, i (i)}
              {#if c.type === 'markdown'}
                <div class="rounded-xl border border-line bg-raised p-4"><RichText text={c.src} /></div>
              {:else}
                <div>
                  <CodeEditor value={c.src} ext="py" readonly />
                  {#if c.out}<pre class="mt-1 overflow-x-auto rounded-xl border border-line bg-black/20 p-3 font-mono text-xs whitespace-pre-wrap select-text">{c.out}</pre>{/if}
                </div>
              {/if}
            {/each}
          </div>
        {:else}
          <p class="mb-2 text-xs text-warn">Не получилось разобрать ноутбук, показан исходный JSON.</p>
          <CodeEditor class="min-h-[50dvh]" value={text} ext="json" readonly />
        {/if}
      {:else if kind === 'image'}
        <img src={url} alt={name} class="mx-auto max-h-full max-w-full rounded-xl object-contain" />
      {:else if kind === 'pdf'}
        <iframe src={url} title={name} class="h-full min-h-[70dvh] w-full rounded-xl border border-line bg-white"></iframe>
        {#if pdfText}
          <details class="mt-3 rounded-xl border border-line bg-raised p-3 text-sm">
            <summary class="cursor-pointer font-semibold">Если PDF не отобразился: текст из файла</summary>
            <pre class="mt-2 font-sans text-sm leading-relaxed whitespace-pre-wrap select-text">{pdfText}</pre>
          </details>
        {/if}
      {:else if kind === 'zip'}
        <ul class="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-raised">
          {#each entries as e (e.name)}
            <li>
              <button type="button" class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-white/[0.04]" onclick={() => (inner = e)}>
                {#if e.name.includes('/')}<Folder class="size-4 shrink-0 text-muted" aria-hidden="true" />{:else}<FileText class="size-4 shrink-0 text-muted" aria-hidden="true" />{/if}
                <span class="min-w-0 flex-1 truncate">{e.name}</span>
                <span class="shrink-0 text-xs text-muted tabular-nums">{size(e.data.length)}</span>
              </button>
            </li>
          {:else}
            <li class="px-4 py-6 text-sm text-muted">Архив пуст.</li>
          {/each}
        </ul>
      {:else if kind === 'rar'}
        <div class="grid place-items-center gap-3 rounded-2xl border border-line bg-raised p-8 text-center">
          <FileArchive class="size-8 text-muted" aria-hidden="true" />
          <p class="font-semibold">Архивы .rar здесь не открываются</p>
          <p class="max-w-sm text-sm text-muted">Для этого формата нужен отдельный распаковщик, которого в расширении нет. Скачайте файл и распакуйте его на компьютере. Архивы .zip открываются.</p>
          {#if ondownload}<Button variant="primary" onclick={() => ondownload?.(name, bytes)}><Download class="size-4" aria-hidden="true" />Скачать архив</Button>{/if}
        </div>
      {:else}
        <div class="grid place-items-center gap-3 rounded-2xl border border-line bg-raised p-8 text-center">
          <p class="font-semibold">Этот тип файла показать нельзя</p>
          <p class="max-w-sm text-sm text-muted">{note || 'Скачайте его и откройте подходящей программой.'}</p>
          {#if ondownload}<Button variant="primary" onclick={() => ondownload?.(name, bytes)}><Download class="size-4" aria-hidden="true" />Скачать</Button>{/if}
        </div>
      {/if}
    </div>
  </div>
{/if}

