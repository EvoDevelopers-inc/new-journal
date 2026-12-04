<script lang="ts">
  import FileModal from '$lib/components/FileModal.svelte';
  import AssistantSheet from '$lib/components/AssistantSheet.svelte';
  import CommandPalette from '$lib/components/CommandPalette.svelte';
  import Dock from '$lib/components/Dock.svelte';
  import HomeworkSheet from '$lib/components/HomeworkSheet.svelte';
  import MoreSheet from '$lib/components/MoreSheet.svelte';
  import NewsSheet from '$lib/components/NewsSheet.svelte';
  import ShortcutsHelp from '$lib/components/ShortcutsHelp.svelte';
  import SubjectSheet from '$lib/components/SubjectSheet.svelte';
  import Toaster from '$lib/components/Toaster.svelte';
  import Topbar from '$lib/components/Topbar.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Sheet from '$lib/components/ui/Sheet.svelte';
  import { hwKey } from '$lib/data';
  import { NAV } from '$lib/nav';
  import Dashboard from '$lib/pages/Dashboard.svelte';
  import Feedback from '$lib/pages/Feedback.svelte';
  import Homework from '$lib/pages/Homework.svelte';
  import Library from '$lib/pages/Library.svelte';
  import News from '$lib/pages/News.svelte';
  import Payment from '$lib/pages/Payment.svelte';
  import Progress from '$lib/pages/Progress.svelte';
  import Rewards from '$lib/pages/Rewards.svelte';
  import Schedule from '$lib/pages/Schedule.svelte';
  import Settings from '$lib/pages/Settings.svelte';
  import { startBridge } from '$lib/bridge.svelte';
  import { watchSession } from '$lib/session.svelte';
  import { go, motionOn, nav, resolvedTheme, settings } from '$lib/state.svelte';
  import { shutdown as stopAmbient, playPause } from '$lib/ambient.svelte';
  import { closeSheet, openSheet, ui } from '$lib/ui.svelte';

  let { host }: { host: HTMLElement } = $props();

  // Тема, акцент и режим анимаций задаём на host: токены в app.css читаются через :host([data-*]).
  $effect(() => {
    host.dataset.theme = resolvedTheme();
    host.dataset.motion = motionOn() ? 'on' : 'off';
    host.style.setProperty('--bj-accent-base', settings.accent);
  });

  watchSession();
  startBridge();
  $effect(() => () => stopAmbient());

  let portal = $state<HTMLElement>();
  $effect(() => {
    ui.portal = portal;
  });

  // «g», затем буква: переход. Окно ожидания второй клавиши: 1,2 секунды.
  let awaitingG = 0;
  function onKey(e: KeyboardEvent) {
    if (e.metaKey && e.key.toLowerCase() === 'k' || e.ctrlKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      ui.palette = !ui.palette;
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.composedPath()[0];
    if (el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (ui.palette || ui.file) return;

    if (e.key === '/') {
      e.preventDefault();
      ui.palette = true;
    } else if (e.key.toLowerCase() === 'm') {
      void playPause();
    } else if (e.key.toLowerCase() === 'a') {
      openSheet({ type: 'assistant' });
    } else if (e.key === '?') {
      ui.help = !ui.help;
    } else if (Date.now() < awaitingG) {
      awaitingG = 0;
      const target = NAV.find((n) => n.key === e.key.toLowerCase());
      if (target) {
        e.preventDefault();
        closeSheet();
        go(target.route);
      }
    } else if (e.key.toLowerCase() === 'g') {
      awaitingG = Date.now() + 1200;
    }
  }

  const sheetTitle = $derived.by(() => {
    const s = ui.sheet;
    if (!s) return '';
    switch (s.type) {
      case 'homework':
        return s.item.theme;
      case 'news':
        return s.title;
      case 'subject':
        return s.name;
      case 'assistant':
        return 'Помощник';
      default:
        return 'Разделы';
    }
  });
</script>

<svelte:window onkeydown={onKey} />

<div class="relative min-h-dvh bg-bg font-sans text-fg antialiased">
  <div class="bj-ambient" aria-hidden="true"></div>

  <a href="#bj-main" class="sr-only rounded-xl bg-accent px-4 py-2 font-semibold text-accent-fg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50">К содержимому</a>

  <svelte:boundary onerror={(e) => console.error('[journal-redesign] dock', e)}>
    <Dock />
    {#snippet failed()}{/snippet}
  </svelte:boundary>
  <div class="relative pb-28 md:pb-10 md:pl-[100px]">
    <svelte:boundary onerror={(e) => console.error('[journal-redesign] topbar', e)}>
      <Topbar />
      {#snippet failed()}<div class="h-16"></div>{/snippet}
    </svelte:boundary>
    <main id="bj-main" class="mx-auto w-full max-w-[1280px] px-4 md:px-8">
      {#key nav.route}
        <svelte:boundary onerror={(e) => console.error('[journal-redesign]', e)}>
          {#if nav.route === 'dashboard'}<Dashboard />
          {:else if nav.route === 'schedule'}<Schedule />
          {:else if nav.route === 'homework'}<Homework />
          {:else if nav.route === 'progress'}<Progress />
          {:else if nav.route === 'library'}<Library />
          {:else if nav.route === 'news'}<News />
          {:else if nav.route === 'rewards'}<Rewards />
          {:else if nav.route === 'feedback'}<Feedback />
          {:else if nav.route === 'payment'}<Payment />
          {:else}<Settings />{/if}
          {#snippet failed(error, reset)}
            <div class="glass mx-auto mt-16 max-w-md rounded-[28px] p-6 text-center">
              <div class="relative z-10">
                <h1 class="text-xl font-bold">Раздел не открылся</h1>
                <p class="mt-2 text-sm text-muted">{error instanceof Error ? error.message : 'Неизвестная ошибка'}</p>
                <div class="mt-5 flex justify-center gap-2">
                  <Button variant="primary" onclick={() => (nav.route === 'dashboard' ? reset() : go('dashboard'))}>На главную</Button>
                  <Button onclick={reset}>Повторить</Button>
                </div>
              </div>
            </div>
          {/snippet}
        </svelte:boundary>
      {/key}
    </main>
  </div>

  <Sheet open={ui.sheet !== null} onclose={closeSheet} title={sheetTitle}>
    {#if ui.sheet?.type === 'homework'}
      {#key hwKey(ui.sheet.item)}<HomeworkSheet item={ui.sheet.item} />{/key}
    {:else if ui.sheet?.type === 'news'}
      {#key ui.sheet.id}<NewsSheet id={ui.sheet.id} />{/key}
    {:else if ui.sheet?.type === 'subject'}
      {#key ui.sheet.name}<SubjectSheet name={ui.sheet.name} />{/key}
    {:else if ui.sheet?.type === 'assistant'}
      <AssistantSheet />
    {:else if ui.sheet?.type === 'more'}
      <MoreSheet />
    {/if}
  </Sheet>

  <Sheet open={ui.help} onclose={() => (ui.help = false)} title="Горячие клавиши">
    <ShortcutsHelp />
  </Sheet>

  <svelte:boundary onerror={(e) => console.error('[journal-redesign] palette', e)}>
    <CommandPalette />
    {#snippet failed()}{/snippet}
  </svelte:boundary>
  <FileModal />
  <Toaster />
  <div bind:this={portal}></div>
</div>
