<script lang="ts">
  import { Paperclip } from '@lucide/svelte';
  import type { Homework } from '$lib/api';
  import { daysLeft, dueLabel, markTone, statusMeta, toneChip, toneText, type Tone } from '$lib/homework';
  import { cn, formatShort } from '$lib/utils';

  let { item, selected = false, onopen }: { item: Homework; selected?: boolean; onopen: (item: Homework) => void } = $props();

  const actionable = $derived(item.status === 3 || item.status === 0);
  const due = $derived(dueLabel(item.completion_time));
  const mark = $derived(item.homework_stud?.mark ?? null);

  // Слева коротко: сколько дней до срока, у сданных оценка или статус.
  const lead = $derived.by((): { big: string; small: string; tone: Tone } => {
    if (actionable) {
      const d = daysLeft(item.completion_time);
      if (d < 0) return { big: String(-d), small: 'дн. назад', tone: 'bad' };
      if (d === 0) return { big: '0', small: 'сегодня', tone: 'warn' };
      if (d === 1) return { big: '1', small: 'завтра', tone: 'warn' };
      return { big: String(d), small: 'дн.', tone: d <= 7 ? 'info' : 'muted' };
    }
    if (item.status === 1) return { big: mark !== null ? String(mark) : '✓', small: mark !== null ? 'оценка' : 'сдано', tone: markTone(mark) };
    return { big: '…', small: 'проверка', tone: 'warn' };
  });
  // Просроченное задание тоже может быть оценено: показываем это текстом, а не значком.
  const late = $derived(item.status === 0 && mark !== null ? `оценка ${mark}` : '');
</script>

<button
  type="button"
  class={cn('group flex w-full cursor-pointer items-center gap-3 px-3 py-3 text-left transition-colors duration-150 hover:bg-white/[0.04] focus-visible:bg-white/[0.06] sm:gap-4 sm:px-4', selected && 'bg-accent/10 shadow-[inset_3px_0_0_var(--bj-accent)]')}
  aria-current={selected || undefined}
  onclick={() => onopen(item)}
>
  <span class={cn('flex h-12 w-14 shrink-0 flex-col items-center justify-center rounded-xl', toneChip[lead.tone])}>
    <span class="text-xl leading-none font-bold tabular-nums">{lead.big}</span>
    <span class="mt-0.5 text-[10px] leading-none font-semibold">{lead.small}</span>
  </span>

  <span class="min-w-0 flex-1">
    <span class="line-clamp-2 text-[15px] leading-snug font-semibold">{item.theme}</span>
    <span class="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted">
      {#if item.kind === 'lab'}<span class="shrink-0 rounded bg-accent/15 px-1.5 py-px text-[10px] font-bold text-accent uppercase">Лаба</span>{/if}
      <span class="truncate">{item.name_spec}<span class="sm:hidden"> · {item.fio_teach}</span></span>
    </span>
    <span class="mt-0.5 hidden truncate text-xs text-muted sm:block">{item.fio_teach}</span>
    <span class={cn('mt-1 block text-xs font-semibold sm:hidden', actionable ? toneText[due.tone] : 'text-muted')}>
      {actionable ? `до ${formatShort(item.completion_time)}` : statusMeta(item.status).label}{late ? ` · ${late}` : ''}
    </span>
  </span>

  <span class="hidden shrink-0 flex-col items-end gap-0.5 text-right sm:flex">
    <span class={cn('text-sm font-semibold', actionable ? toneText[due.tone] : 'text-muted')}>{actionable ? `до ${formatShort(item.completion_time)}` : statusMeta(item.status).label}</span>
    <span class="flex items-center gap-1 text-xs text-muted">
      {#if late}{late}{/if}
      {#if item.file_path}<Paperclip class="size-3.5" aria-label="Есть материалы" />{/if}
    </span>
  </span>
</button>
