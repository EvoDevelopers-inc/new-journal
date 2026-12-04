<script lang="ts">
  import { ClipboardPaste, Copy, FileText, Languages, Loader, Paperclip, Send, Wand } from '@lucide/svelte';
  import { buildFile, CONTRACT, fileNameFor, parseDeliverable } from '$lib/agent/deliver';
  import { target as targetOf, TARGETS, type TargetId } from '$lib/agent/targets';
  import { openFile } from '$lib/ui.svelte';
  import { docxFile } from '$lib/md/docx';
  import type { Homework } from '$lib/api';
  import { ask, check, oc, readMaterial } from '$lib/opencode.svelte';
  import { extractText } from '$lib/extract';
  import { toast } from '$lib/toast.svelte';
  import OpencodeSetup from './OpencodeSetup.svelte';
  import RichText from './RichText.svelte';
  import Button from './ui/Button.svelte';

  let {
    item,
    onanswer,
    onfile,
  }: { item: Homework; onanswer: (text: string) => void; onfile: (file: File, source?: string) => void } = $props();

  type Kind = 'plan' | 'solve' | 'translate' | 'custom' | 'retranslate';
  let busy = $state<Kind | null>(null);
  let result = $state('');
  let failed = $state('');
  let sessionId = $state('');
  let setup = $state(false);
  let custom = $state('');
  // Материалы преподавателя: скачиваются при первом запросе или прикладываются вручную.
  let material = $state<{ name: string; text: string; truncated: boolean } | null>(null);
  let materialError = $state('');
  let picker: HTMLInputElement | undefined = $state();

  async function loadMaterial() {
    if (material || !item.file_path) return;
    try {
      material = await readMaterial(item.file_path);
      materialError = '';
    } catch (e) {
      materialError = e instanceof Error ? e.message : 'Не удалось прочитать материалы';
    }
  }

  async function pick(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      material = { name: f.name, ...(await extractText(f.name, new Uint8Array(await f.arrayBuffer()))) };
      materialError = '';
      toast.success(`Файл ${f.name} прочитан, помощник его видит`);
    } catch (err) {
      materialError = err instanceof Error ? err.message : 'Не удалось прочитать файл';
    }
    (e.currentTarget as HTMLInputElement).value = '';
  }

  const task = $derived(
    [
      `Предмет: ${item.name_spec}`,
      `Тема задания: ${item.theme}`,
      item.comment ? `Условие от преподавателя: ${item.comment}` : '',
      item.file_path && !material ? `Материалы от преподавателя (ссылка, помощник её открыть не смог): ${item.file_path}` : '',
      material ? `Материалы преподавателя, файл «${material.name}»${material.truncated ? ' (начало файла)' : ''}:\n"""\n${material.text}\n"""` : '',
      `Срок сдачи: ${item.completion_time}`,
    ]
      .filter(Boolean)
      .join('\n'),
  );

  const HEAD = 'Ты помогаешь студенту с домашним заданием. Отвечай по-русски, оформляй ответ в Markdown.';
  const PROMPTS = {
    plan: 'Объясни, как подойти к этому заданию: что нужно понять, по шагам что сделать, где типичные ошибки. Не пиши готовое решение целиком.',
    solve: 'Подготовь решение этого задания. Если это код, дай полный рабочий код с короткими пояснениями. Если текст, дай готовый связный ответ. Если данных для решения не хватает, прямо напиши, чего именно.',
  } as const;

  const cyrillic = (t: string) => (t.match(/[а-яё]/gi)?.length ?? 0) > t.length * 0.2;
  const TRANSLATE = (text: string) =>
    `Переведи текст ниже ${cyrillic(text) ? 'на английский' : 'на русский'}. Сохрани структуру и форматирование, названия технологий и код не переводи. Выведи только перевод.\n\n${text}`;

  async function run(kind: Kind, opts: { docx?: boolean } = {}) {
    if (busy) return;
    if (kind === 'custom' && !custom.trim()) return;
    if (oc.status !== 'ok' && !(await check())) {
      setup = true;
      return;
    }
    busy = kind;
    failed = '';
    try {
      if (kind !== 'translate' && kind !== 'retranslate') await loadMaterial();
      let prompt: string;
      let session: string | undefined;
      if (kind === 'translate') prompt = TRANSLATE(`${item.theme}\n\n${item.comment ?? ''}`.trim());
      else if (kind === 'retranslate') prompt = TRANSLATE(result);
      else if (kind === 'custom') {
        prompt = result || sessionId ? custom.trim() : `${HEAD}\n\n${task}\n\nПросьба студента: ${custom.trim()}`;
        session = sessionId || undefined;
      } else {
        prompt = `${HEAD}\n\n${task}\n\n${PROMPTS[kind]}`;
        session = kind === 'solve' ? undefined : sessionId || undefined;
      }
      let first = true;
      const r = await ask(prompt, session, `ДЗ: ${item.theme}`, (t) => {
        // Поток: результат растёт по мере ответа, прежний текст сбрасывается на первом куске.
        if (first) {
          result = '';
          first = false;
        }
        result += t;
      });
      if (kind !== 'translate' && kind !== 'retranslate') sessionId = r.sessionId;
      result = r.text;
      if (kind === 'custom') custom = '';
      if (opts.docx) word();
    } catch (e) {
      failed = e instanceof Error ? e.message : 'Не удалось получить ответ';
    } finally {
      busy = null;
    }
  }

  // Режим «файл на выходе»: модель обязана вернуть только содержимое файла, без разговоров.
  let outId = $state<TargetId>('docx');
  let wish = $state('');
  let making = $state(false);
  let written = $state(0);

  async function make() {
    if (making || busy) return;
    if (oc.status !== 'ok' && !(await check())) {
      setup = true;
      return;
    }
    making = true;
    written = 0;
    failed = '';
    const t = targetOf(outId);
    try {
      await loadMaterial();
      const base = `${CONTRACT(t, fileNameFor(t, item.theme))}\n\n${task}${wish.trim() ? `\n\nПожелания студента к файлу: ${wish.trim()}` : ''}\n\nВыполни задание и верни файл.`;
      let parsed = null;
      for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
        const r = await ask(attempt ? `${base}\n\nПредыдущий ответ не удалось разобрать. Верни СТРОГО один тег <file>, внутри только содержимое файла.` : base, undefined, `Файл: ${item.theme}`, (d) => (written += d.length));
        parsed = parseDeliverable(r.text);
      }
      if (!parsed) throw new Error('Модель не вернула файл. Попробуйте ещё раз или выберите другой сервис в настройках помощника.');
      const built = buildFile(t, parsed.content, item.theme);
      onfile(built.file, built.source);
      toast.success(`Файл ${built.file.name} готов и прикреплён`);
      openFile({ name: built.file.name, file: built.file, source: built.source, editable: true, onsave: onfile });
    } catch (e) {
      failed = e instanceof Error ? e.message : 'Не удалось собрать файл';
    } finally {
      making = false;
    }
  }

  const copy = () => navigator.clipboard.writeText(result).then(() => toast.success('Скопировано'));
  function word() {
    const f = docxFile(result, item.theme, item.theme);
    onfile(f, result);
    toast.success(`Прикреплён файл ${f.name}. Откройте и проверьте его перед отправкой.`);
  }
</script>

<section class="rounded-2xl border border-line bg-raised p-4" aria-label="Помощник">

  {#if setup && oc.status !== 'ok'}
    <div class="mt-4"><OpencodeSetup /></div>
  {:else}
    <div class="flex flex-wrap gap-2">
      <Button disabled={busy !== null} onclick={() => run('plan')}>{#if busy === 'plan'}<Loader class="size-4 animate-spin" aria-hidden="true" />{/if}Как делать</Button>
      <Button variant="soft" disabled={busy !== null} onclick={() => run('solve')}>{#if busy === 'solve'}<Loader class="size-4 animate-spin" aria-hidden="true" />{/if}Решить</Button>
      <Button variant="ghost" disabled={busy !== null} onclick={() => run('translate')}>{#if busy === 'translate'}<Loader class="size-4 animate-spin" aria-hidden="true" />{:else}<Languages class="size-4" aria-hidden="true" />{/if}Перевести</Button>
    </div>
    <form
      class="mt-3 flex gap-2"
      onsubmit={(e) => {
        e.preventDefault();
        void run('custom');
      }}
    >
      <label class="sr-only" for="hw-ask">Попросить помощника</label>
      <input id="hw-ask" bind:value={custom} class="min-h-11 min-w-0 flex-1 rounded-2xl border border-line bg-black/20 px-4 text-sm outline-none placeholder:text-muted focus:border-accent" placeholder="Попросите: оформи как отчёт, объясни проще, добавь пример…" autocomplete="off" />
      <Button type="submit" variant="primary" disabled={busy !== null || !custom.trim()} aria-label="Отправить помощнику">{#if busy === 'custom'}<Loader class="size-4 animate-spin" aria-hidden="true" />{:else}<Send class="size-4" aria-hidden="true" />{/if}</Button>
    </form>
    <div class="mt-4 rounded-2xl border border-line p-3">
      <p class="text-xs font-semibold text-muted">Готовый файл на выходе</p>
      <div class="mt-2 flex flex-wrap gap-2">
        <label class="min-w-0 flex-1 basis-40"><span class="sr-only">Формат файла</span>
          <select bind:value={outId} class="min-h-11 w-full cursor-pointer rounded-2xl border border-line bg-raised px-3 text-sm outline-none focus:border-accent">
            {#each TARGETS as t (t.id)}<option value={t.id}>{t.label}</option>{/each}
          </select>
        </label>
        <Button variant="primary" disabled={making || busy !== null} onclick={make}>{#if making}<Loader class="size-4 animate-spin" aria-hidden="true" />Пишем… {written} зн.{:else}<Wand class="size-4" aria-hidden="true" />Сделать файл{/if}</Button>
      </div>
      <label class="mt-2 block"><span class="sr-only">Пожелания к файлу</span>
        <input bind:value={wish} class="min-h-11 w-full rounded-2xl border border-line bg-black/20 px-4 text-sm outline-none placeholder:text-muted focus:border-accent" placeholder="Пожелания: язык, объём, оформление, что учесть…" autocomplete="off" />
      </label>
      <p class="mt-2 text-xs text-muted">Модель вернёт только содержимое файла, без приветствий. Файл прикрепится к сдаче, проверьте его в окне просмотра.</p>
    </div>
    <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      {#if material}
        <span class="inline-flex items-center gap-1.5 text-ok"><Paperclip class="size-3.5" aria-hidden="true" />Помощник читает: {material.name}{material.truncated ? ' (начало)' : ''}</span>
      {:else if item.file_path}
        <span class="text-muted">К заданию приложен файл, он прочитается при первом запросе.</span>
      {/if}
      <input bind:this={picker} type="file" class="sr-only" tabindex="-1" aria-hidden="true" onchange={pick} />
      <button type="button" class="cursor-pointer font-semibold text-accent underline-offset-2 hover:underline" onclick={() => picker?.click()}>{material ? 'Заменить файл' : 'Приложить файл для помощника'}</button>
    </div>
    {#if materialError}<p class="mt-2 text-xs text-warn" role="status">{materialError}</p>{/if}
    {#if busy}<p class="mt-3 text-xs text-muted" role="status">Модель думает, обычно до минуты…</p>{/if}
  {/if}

  {#if failed}<p class="mt-3 text-sm text-bad" role="alert">{failed}</p>{/if}

  {#if result}
    <div class="mt-4 max-h-96 overflow-y-auto rounded-2xl border border-line bg-black/20 p-4"><RichText text={result} />{#if busy}<span class="mt-1 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-accent align-middle" aria-hidden="true"></span>{/if}</div>
    <div class="mt-3 flex flex-wrap gap-2" style:display={busy ? "none" : undefined}>
      <Button onclick={() => (onanswer(result), toast.success('Ответ вставлен в комментарий'))}><ClipboardPaste class="size-4" aria-hidden="true" />В комментарий</Button>
      <Button onclick={word}><FileText class="size-4" aria-hidden="true" />Файл Word</Button>
      <Button variant="ghost" disabled={busy !== null} onclick={() => run('retranslate')}>{#if busy === 'retranslate'}<Loader class="size-4 animate-spin" aria-hidden="true" />{:else}<Languages class="size-4" aria-hidden="true" />{/if}Перевести</Button>
      <Button variant="ghost" onclick={copy}><Copy class="size-4" aria-hidden="true" />Копировать</Button>
    </div>
    <p class="mt-3 text-xs text-muted">Это черновик: прочитайте, поймите и поправьте перед сдачей. Отправка остаётся за вами.</p>
  {/if}
</section>
