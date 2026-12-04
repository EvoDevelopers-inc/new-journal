<script lang="ts">
  import { playPause } from '$lib/ambient.svelte';
  import { ClipboardCheck, CornerDownLeft, ExternalLink, GraduationCap, Headphones, Newspaper, Palette, Sparkles } from '@lucide/svelte';
  import { Command, Dialog } from 'bits-ui';
  import { saveSettings } from '../../shared/settings';
  import { data, hwKey } from '$lib/data';
  import { dueLabel } from '$lib/homework';
  import { NAV } from '$lib/nav';
  import { go, openClassic, resolvedTheme } from '$lib/state.svelte';
  import { openSheet, ui } from '$lib/ui.svelte';

  // Подгружаем данные для поиска, как только палитра открыта первый раз.
  const current = data.hw(3);
  const overdue = data.hw(0);
  const visits = data.visits();
  const news = data.news();
  $effect(() => {
    if (ui.palette) void Promise.all([current.init(), overdue.init()]);
  });

  const subjects = $derived([...new Set((visits.data ?? []).map((v) => v.spec_name))].sort());
  const homework = $derived([...overdue.items, ...current.items]);

  const run = (fn: () => void) => () => {
    ui.palette = false;
    fn();
  };

  const row =
    'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm outline-none data-[selected]:bg-[var(--bj-glass-hi)]';
  const heading = 'px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted uppercase';
</script>

<Dialog.Root bind:open={ui.palette}>
  <Dialog.Portal to={ui.portal}>
    <Dialog.Overlay class="bj-overlay fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]" />
    <Dialog.Content
      aria-label="Поиск и команды"
      class="bj-pop glass-strong fixed top-[12vh] left-1/2 z-50 w-[min(640px,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-[28px] outline-none"
    >
      <Dialog.Title class="sr-only">Поиск и команды</Dialog.Title>
      <Command.Root class="relative z-10" loop>
        <Command.Input
          placeholder="Что найти? Предмет, задание, раздел…"
          class="h-14 w-full border-b border-line bg-transparent px-5 text-base outline-none placeholder:text-muted"
        />
        <Command.List class="max-h-[min(56vh,460px)] overflow-y-auto p-2">
          <Command.Viewport>
            <Command.Empty class="py-10 text-center text-sm text-muted">Ничего не нашлось</Command.Empty>

            <Command.Group>
              <Command.GroupHeading class={heading}>Разделы</Command.GroupHeading>
              <Command.GroupItems>
                {#each NAV as n (n.route)}
                  <Command.Item value={n.label} keywords={['раздел', n.route]} class={row} onSelect={run(() => go(n.route))}>
                    <n.icon class="size-[18px] text-muted" aria-hidden="true" />
                    <span class="flex-1">{n.label}</span>
                    <span class="text-xs text-muted">g {n.key}</span>
                  </Command.Item>
                {/each}
              </Command.GroupItems>
            </Command.Group>

            {#if homework.length}
              <Command.Group>
                <Command.GroupHeading class={heading}>Домашние задания</Command.GroupHeading>
                <Command.GroupItems>
                  {#each homework as h (hwKey(h))}
                    <Command.Item value={`${h.theme} ${h.name_spec} ${h.id}`} class={row} onSelect={run(() => openSheet({ type: 'homework', item: h }))}>
                      <ClipboardCheck class="size-[18px] shrink-0 text-muted" aria-hidden="true" />
                      <span class="min-w-0 flex-1 truncate">{h.theme}</span>
                      <span class="shrink-0 text-xs text-muted">{dueLabel(h.completion_time).text}</span>
                    </Command.Item>
                  {/each}
                </Command.GroupItems>
              </Command.Group>
            {/if}

            {#if subjects.length}
              <Command.Group>
                <Command.GroupHeading class={heading}>Предметы</Command.GroupHeading>
                <Command.GroupItems>
                  {#each subjects as s (s)}
                    <Command.Item value={`предмет ${s}`} class={row} onSelect={run(() => openSheet({ type: 'subject', name: s }))}>
                      <GraduationCap class="size-[18px] shrink-0 text-muted" aria-hidden="true" />
                      <span class="flex-1 truncate">{s}</span>
                    </Command.Item>
                  {/each}
                </Command.GroupItems>
              </Command.Group>
            {/if}

            {#if news.data?.length}
              <Command.Group>
                <Command.GroupHeading class={heading}>Новости</Command.GroupHeading>
                <Command.GroupItems>
                  {#each news.data as n (n.id_bbs)}
                    <Command.Item value={`новость ${n.theme}`} class={row} onSelect={run(() => openSheet({ type: 'news', id: n.id_bbs, title: n.theme }))}>
                      <Newspaper class="size-[18px] shrink-0 text-muted" aria-hidden="true" />
                      <span class="flex-1 truncate">{n.theme}</span>
                    </Command.Item>
                  {/each}
                </Command.GroupItems>
              </Command.Group>
            {/if}

            <Command.Group>
              <Command.GroupHeading class={heading}>Действия</Command.GroupHeading>
              <Command.GroupItems>
                <Command.Item value="сменить тему светлая тёмная" class={row} onSelect={run(() => saveSettings({ theme: resolvedTheme() === 'dark' ? 'light' : 'dark' }))}>
                  <Palette class="size-[18px] text-muted" aria-hidden="true" /><span class="flex-1">Сменить тему</span>
                </Command.Item>
                <Command.Item value="помощник opencode спросить ии" class={row} onSelect={run(() => openSheet({ type: 'assistant' }))}>
                  <Sparkles class="size-[18px] text-muted" aria-hidden="true" /><span class="flex-1">Спросить помощника</span>
                </Command.Item>
                <Command.Item value="фоновый звук музыка эмбиент пауза" class={row} onSelect={run(() => void playPause())}>
                  <Headphones class="size-[18px] text-muted" aria-hidden="true" /><span class="flex-1">Фоновый звук: пуск или пауза</span>
                </Command.Item>
                <Command.Item value="оригинальный журнал старый дизайн" class={row} onSelect={run(() => openClassic('dashboard'))}>
                  <ExternalLink class="size-[18px] text-muted" aria-hidden="true" /><span class="flex-1">Открыть оригинальный журнал</span>
                </Command.Item>
              </Command.GroupItems>
            </Command.Group>
          </Command.Viewport>
        </Command.List>
        <footer class="flex items-center justify-between gap-4 border-t border-line px-5 py-2.5 text-xs text-muted">
          <span>↑ ↓ выбрать</span>
          <span class="flex items-center gap-1"><CornerDownLeft class="size-3.5" aria-hidden="true" /> открыть</span>
          <span>Esc закрыть</span>
        </footer>
      </Command.Root>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
