<script lang="ts">
  import { CloudRain, Flame, Headphones, Moon, Music2, Pause, Play, Sun, Waves } from '@lucide/svelte';
  import { saveSettings } from '../../shared/settings';
  import { resolvedTheme } from '$lib/state.svelte';
  import { Popover } from 'bits-ui';
  import { ambient, LAYERS, playPause, setVolume, toggleLayer, type Layer } from '$lib/ambient.svelte';
  import { ui } from '$lib/ui.svelte';
  import { cn } from '$lib/utils';

  const dark = $derived(resolvedTheme() === 'dark');
  const icons: Record<Layer, typeof Music2> = { pad: Music2, rain: CloudRain, ocean: Waves, fire: Flame };
</script>

<Popover.Root>
  <Popover.Trigger
    class="glass grid size-11 cursor-pointer place-items-center rounded-2xl text-muted transition-[color,transform] duration-150 hover:text-fg active:scale-90"
    aria-label="Звук и тема"
  >
    <Headphones class={cn('relative z-10 size-5', ambient.playing && 'text-accent')} aria-hidden="true" />
    {#if ambient.playing}<span class="absolute top-2 right-2 z-10 size-2 animate-pulse rounded-full bg-accent"></span>{/if}
  </Popover.Trigger>
  <Popover.Portal to={ui.portal}>
    <Popover.Content class="bj-pop glass-strong z-50 w-[min(320px,calc(100vw-1.5rem))] rounded-3xl p-4 outline-none" sideOffset={10} align="end">
      <div class="relative z-10 space-y-4">
        <div class="flex gap-1 rounded-2xl border border-line p-1" role="group" aria-label="Тема">
          {#each [{ isDark: false, label: 'Светлая', Icon: Sun }, { isDark: true, label: 'Тёмная', Icon: Moon }] as { isDark, label, Icon } (label)}
            <button
              type="button"
              aria-pressed={dark === isDark}
              class={cn('flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-[background-color,color] duration-150', dark === isDark ? 'bg-accent text-accent-fg' : 'text-muted hover:text-fg')}
              onclick={() => saveSettings({ theme: isDark ? 'dark' : 'light' })}
            ><Icon class="size-4" aria-hidden="true" />{label}</button>
          {/each}
        </div>

        <div class="flex items-center justify-between gap-3">
          <div>
            <p class="text-sm font-bold">Фоновый звук</p>
            <p class="text-xs text-muted">Клавиша M: пуск и пауза</p>
          </div>
          <button
            type="button"
            class="grid size-12 cursor-pointer place-items-center rounded-full bg-accent text-accent-fg shadow-[0_8px_28px_-8px_var(--bj-accent)] transition-transform duration-150 active:scale-90"
            aria-label={ambient.playing ? 'Пауза' : 'Включить'}
            onclick={() => void playPause()}
          >
            {#if ambient.playing}<Pause class="size-5" aria-hidden="true" />{:else}<Play class="size-5" aria-hidden="true" />{/if}
          </button>
        </div>

        <div class="grid grid-cols-2 gap-2" role="group" aria-label="Слои звука">
          {#each LAYERS as l (l.key)}
            {@const Icon = icons[l.key]}
            <button
              type="button"
              aria-pressed={ambient.layers[l.key]}
              class={cn('flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border px-3 text-sm font-semibold transition-[background-color,border-color,transform] duration-150 active:scale-[0.97]', ambient.layers[l.key] ? 'border-accent bg-accent/15 text-fg' : 'border-line bg-raised text-muted hover:text-fg')}
              onclick={() => toggleLayer(l.key)}
            >
              <Icon class="size-4" aria-hidden="true" />{l.label}
            </button>
          {/each}
        </div>

        <label class="block">
          <span class="mb-1.5 flex justify-between text-xs font-semibold text-muted"><span>Громкость</span><span class="tabular-nums">{Math.round(ambient.volume * 100)}%</span></span>
          <input type="range" min="0" max="1" step="0.01" value={ambient.volume} class="w-full accent-[var(--bj-accent)]" oninput={(e) => setVolume(Number(e.currentTarget.value))} />
        </label>
      </div>
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>
