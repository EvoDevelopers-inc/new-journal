<script lang="ts">
  import { ChevronDown, ClipboardList, FileUp, Paperclip, Send, Sparkles, Trash2, Upload } from '@lucide/svelte';
  import { ApiError, api, type Homework } from '$lib/api';
  import { refreshHomework } from '$lib/data';
  import { dueLabel, markTone, statusMeta, toneText } from '$lib/homework';
  import { toast } from '$lib/toast.svelte';
  import { closeSheet } from '$lib/ui.svelte';
  import { cn, formatDay } from '$lib/utils';
  import Button from './ui/Button.svelte';
  import Chip from './ui/Chip.svelte';
  import AttachedFile from './AttachedFile.svelte';
  import FileViewer from './FileViewer.svelte';
  import Tabs from './ui/Tabs.svelte';
  import HomeworkAssist from './HomeworkAssist.svelte';

  let { item, onclose = closeSheet }: { item: Homework; onclose?: () => void } = $props();

  const canSubmit = $derived(item.status === 3 || item.status === 0);
  const due = $derived(dueLabel(item.completion_time));
  const status = $derived(statusMeta(item.status));
  const stud = $derived(item.homework_stud);

  type Tab = 'task' | 'submit' | 'helper' | 'work';
  let tab = $state<Tab>('task');
  let file = $state<File | null>(null);
  // Исходный Markdown файла, если он собран помощником: по нему файл можно править и пересобрать.
  let fileSource = $state<string | undefined>(undefined);
  let answer = $state('');
  let hours = $state(0);
  let minutes = $state(30);
  let progress = $state(0);
  let sending = $state(false);
  let dragging = $state(false);
  let confirmDelete = $state(false);
  let deleting = $state(false);

  const tabs = $derived(
    canSubmit
      ? [
          { value: 'task' as const, label: 'Задание', icon: ClipboardList },
          { value: 'submit' as const, label: 'Сдать', icon: Upload, count: file ? '1' : undefined },
          { value: 'helper' as const, label: 'Помощник', icon: Sparkles },
        ]
      : [
          { value: 'task' as const, label: 'Задание', icon: ClipboardList },
          { value: 'work' as const, label: 'Моя работа', icon: Paperclip },
        ],
  );
  const feedback = $derived(item.homework_comment && (item.homework_comment.text_comment || item.homework_comment.attachment_path) ? item.homework_comment : null);
  const hasWork = $derived(Boolean(stud && (stud.file_path || stud.filename || stud.stud_answer || stud.mark !== null)));
  const toSubmit = () => (tab = 'submit');

  const empty = $derived(!file && !answer.trim());
  const size = (b: number) => (b > 1_048_576 ? `${(b / 1_048_576).toFixed(1)} МБ` : `${Math.max(1, Math.round(b / 1024))} КБ`);

  function pick(files: FileList | null | undefined) {
    const f = files?.[0];
    if (f) {
      file = f;
      fileSource = undefined;
    }
  }
  function preset(totalMin: number) {
    hours = Math.floor(totalMin / 60);
    minutes = totalMin % 60;
  }
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, Math.floor(Number.isFinite(v) ? v : 0)));

  async function send() {
    if (sending || empty) return;
    sending = true;
    progress = 0;
    try {
      await api.submitHomework({ id: item.id, file, answer: answer.trim(), hours: clamp(hours, 23), minutes: clamp(minutes, 59) }, (p) => (progress = p));
      toast.success('Работа отправлена на проверку');
      onclose();
      void refreshHomework();
    } catch (e) {
      toast.error(e instanceof ApiError || e instanceof Error ? e.message : 'Не удалось отправить работу');
    } finally {
      sending = false;
    }
  }

  async function withdraw() {
    deleting = true;
    try {
      await api.deleteHomework(item.id);
      toast.success('Работа отозвана. Можно сдать заново.');
      onclose();
      void refreshHomework();
    } catch {
      toast.error('Не удалось отозвать работу');
    } finally {
      deleting = false;
      confirmDelete = false;
    }
  }

  const stepper = 'w-16 rounded-xl border border-line bg-raised px-3 py-2.5 text-center text-base font-semibold tabular-nums outline-none focus:border-accent';
</script>

<div class="space-y-5">
  <div class="flex flex-wrap items-center gap-2">
    <Chip>{item.name_spec}</Chip>
    {#if item.kind === 'lab'}<Chip tone="info">Лабораторная</Chip>{/if}
    <Chip tone={status.tone}>{status.label}</Chip>
    {#if canSubmit}<Chip tone={due.tone}>{due.text}</Chip>{/if}
  </div>

  <p class="text-sm text-muted">
    <span class={cn('font-semibold', canSubmit ? toneText[due.tone] : 'text-fg')}>До {formatDay(item.completion_time)}</span>
    <span aria-hidden="true"> · </span>{item.fio_teach}
  </p>

  <Tabs label="Разделы задания" idBase="hws" {tabs} bind:value={tab} />

  <div id="hws-panel" role="tabpanel" aria-labelledby={`hws-${tab}`} class="space-y-4">
    {#if tab === 'task'}
      {#if item.comment}
        <div>
          <h3 class="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Что нужно сделать</h3>
          <p class="text-sm leading-relaxed whitespace-pre-line select-text">{item.comment}</p>
        </div>
      {:else}
        <p class="text-sm text-muted">Преподаватель не оставил описания. Всё нужное может быть в файле ниже.</p>
      {/if}

      {#if item.file_path}
        <FileViewer url={item.file_path} title="Материалы от преподавателя" hint="Задание, методичка или шаблон" />
      {/if}


      {#if canSubmit}
        <Button variant="primary" class="w-full" onclick={toSubmit}><Upload class="size-4" aria-hidden="true" />Перейти к сдаче</Button>
      {/if}

    {:else if tab === 'work'}
      {#if hasWork && stud}
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-3">
            <p class="text-sm text-muted">Сдано {formatDay(stud.creation_time)}</p>
            {#if stud.mark !== null}<Chip tone={markTone(stud.mark)}>Оценка {stud.mark}</Chip>{/if}
          </div>
          {#if stud.file_path}
            <FileViewer url={stud.file_path} title={stud.filename || 'Выполненная работа'} hint="Файл, который вы сдали" />
          {/if}
          {#if stud.stud_answer}
            <div class="rounded-2xl border border-line bg-raised p-4">
              <h3 class="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Ваш комментарий</h3>
              <p class="text-sm leading-relaxed whitespace-pre-line select-text">{stud.stud_answer}</p>
            </div>
          {/if}
        </div>
      {:else}
        <p class="text-sm text-muted">Сведений о сданной работе нет.</p>
      {/if}

      {#if feedback}
        <div class="rounded-2xl border border-line bg-raised p-4">
          <h3 class="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Комментарий преподавателя{feedback.date_updated ? ` · ${formatDay(feedback.date_updated)}` : ''}</h3>
          {#if feedback.text_comment}<p class="text-sm leading-relaxed whitespace-pre-line select-text">{feedback.text_comment}</p>{/if}
          {#if feedback.attachment_path}<div class="mt-3"><FileViewer url={feedback.attachment_path} title={feedback.attachment || 'Вложение преподавателя'} /></div>{/if}
        </div>
      {/if}

      {#if item.status === 2}
        {#if confirmDelete}
          <div class="flex items-center gap-2">
            <Button variant="danger" class="flex-1" disabled={deleting} onclick={withdraw}>{deleting ? 'Отзываем…' : 'Да, отозвать работу'}</Button>
            <Button onclick={() => (confirmDelete = false)}>Отмена</Button>
          </div>
        {:else}
          <Button variant="soft" class="w-full" onclick={() => (confirmDelete = true)}><Trash2 class="size-4" aria-hidden="true" />Отозвать и сдать заново</Button>
        {/if}
      {/if}

    {:else if tab === 'helper'}
      <HomeworkAssist
        {item}
        onanswer={(t) => ((answer = answer ? `${answer}\n\n${t}` : t), toSubmit())}
        onfile={(f, md) => ((file = f), (fileSource = md), toSubmit())}
      />

    {:else}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <form
      class="space-y-4"
      onsubmit={(e) => {
        e.preventDefault();
        void send();
      }}
      onkeydown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void send();
      }}
    >
      <label
        class={cn(
          'flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-[background-color,border-color,transform] duration-150',
          dragging ? 'scale-[1.01] border-accent bg-accent/10' : 'border-line bg-raised hover:border-accent/60',
        )}
        ondragover={(e) => {
          e.preventDefault();
          dragging = true;
        }}
        ondragleave={() => (dragging = false)}
        ondrop={(e) => {
          e.preventDefault();
          dragging = false;
          pick(e.dataTransfer?.files);
        }}
      >
        <input type="file" class="sr-only" onchange={(e) => pick(e.currentTarget.files)} />
        {#if file}
          <Paperclip class="size-6 text-accent" aria-hidden="true" />
          <span class="max-w-full truncate text-sm font-semibold">{file.name}</span>
          <span class="text-xs text-muted">{size(file.size)} · нажмите, чтобы заменить</span>
        {:else}
          <FileUp class="size-7 text-muted" aria-hidden="true" />
          <span class="text-sm font-semibold">Перетащите файл или нажмите</span>
          <span class="text-xs text-muted">Архив, документ, скриншот: что просит преподаватель</span>
        {/if}
      </label>
      {#if file}
        <AttachedFile {file} source={fileSource} onreplace={(f, md) => ((file = f), (fileSource = md))} onremove={() => ((file = null), (fileSource = undefined))} />
      {/if}

      <label class="block">
        <span class="mb-1.5 block text-xs font-semibold text-muted">Комментарий к работе</span>
        <textarea
          bind:value={answer}
          rows="3"
          placeholder="Ссылка на репозиторий, пояснения, вопросы…"
          class="w-full resize-y rounded-2xl border border-line bg-raised px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-accent"
        ></textarea>
      </label>

      <details class="group">
        <summary class="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-fg"><ChevronDown class="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />Сколько времени заняло{hours || minutes ? `: ${hours ? `${hours} ч ` : ''}${minutes ? `${minutes} мин` : ''}` : ' (необязательно)'}</summary>
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <input type="number" min="0" max="23" inputmode="numeric" aria-label="Часы" class={stepper} bind:value={hours} />
          <span class="text-sm text-muted">ч</span>
          <input type="number" min="0" max="59" inputmode="numeric" aria-label="Минуты" class={stepper} bind:value={minutes} />
          <span class="text-sm text-muted">мин</span>
          <span class="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true"></span>
          {#each [[30, '30 мин'], [60, '1 ч'], [120, '2 ч']] as [m, l] (m)}
            <button type="button" class="min-h-9 cursor-pointer rounded-full border border-line bg-raised px-3 text-xs font-semibold text-muted transition-[color,transform] duration-150 hover:text-fg active:scale-95" onclick={() => preset(Number(m))}>{l}</button>
          {/each}
        </div>
      </details>

      <div class="space-y-2">
        {#if sending}
          <div class="h-1.5 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label="Загрузка" aria-valuenow={Math.round(progress * 100)} aria-valuemin="0" aria-valuemax="100">
            <div class="h-full rounded-full bg-accent transition-[width] duration-200 ease-out" style:width={`${Math.max(6, progress * 100)}%`}></div>
          </div>
        {/if}
        <Button type="submit" variant="primary" class="w-full" disabled={sending || empty}>
          <Send class="size-4" aria-hidden="true" />{sending ? `Отправляем… ${Math.round(progress * 100)}%` : 'Отправить на проверку'}
        </Button>
        <p class="text-center text-xs text-muted">{empty ? 'Добавьте файл или комментарий' : 'Ctrl + Enter: отправить'}</p>
      </div>
    </form>
    {/if}
  </div>
</div>
