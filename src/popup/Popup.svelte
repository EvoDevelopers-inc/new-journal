<script lang="ts">
  import { ACCENTS, DEFAULTS, loadSettings, onSettingsChange, saveSettings, type Settings, type Theme } from '../shared/settings';

  let s = $state<Settings>({ ...DEFAULTS });
  void loadSettings().then((v) => Object.assign(s, v));
  onSettingsChange((v) => Object.assign(s, v));

  const themes: { value: Theme; label: string }[] = [
    { value: 'auto', label: 'Авто' },
    { value: 'dark', label: 'Тёмная' },
    { value: 'light', label: 'Светлая' },
  ];
</script>

<main class="w-[320px] space-y-5 bg-[#0a0f1d] p-5 text-[#e6ebf7]">
  <header class="flex items-center justify-between">
    <h1 class="text-base font-bold">Journal Redesign</h1>
    <label class="relative inline-flex h-7 w-12 cursor-pointer items-center">
      <input type="checkbox" class="peer sr-only" aria-label="Новый интерфейс" checked={s.enabled} onchange={(e) => saveSettings({ enabled: e.currentTarget.checked })} />
      <span class="absolute inset-0 rounded-full bg-[#2a3556] transition-colors duration-150 peer-checked:bg-[var(--c)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--c)]" style:--c={s.accent}></span>
      <span class="absolute left-0.5 size-6 rounded-full bg-white transition-transform duration-200 ease-out peer-checked:translate-x-5"></span>
    </label>
  </header>

  <section class={s.enabled ? 'space-y-5' : 'pointer-events-none space-y-5 opacity-45'}>
    <div>
      <h2 id="t" class="mb-2 text-xs font-semibold tracking-wider text-[#98a4c4] uppercase">Тема</h2>
      <div role="radiogroup" aria-labelledby="t" class="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#121a2e] p-1">
        {#each themes as t (t.value)}
          <button
            type="button"
            role="radio"
            aria-checked={s.theme === t.value}
            class="min-h-10 cursor-pointer rounded-lg text-sm transition-colors duration-150 {s.theme === t.value ? 'font-semibold text-[#04201b]' : 'text-[#98a4c4] hover:text-white'}"
            style:background={s.theme === t.value ? s.accent : 'transparent'}
            onclick={() => saveSettings({ theme: t.value })}>{t.label}</button
          >
        {/each}
      </div>
    </div>

    <div>
      <h2 id="a" class="mb-2 text-xs font-semibold tracking-wider text-[#98a4c4] uppercase">Акцент</h2>
      <div role="radiogroup" aria-labelledby="a" class="flex gap-2.5">
        {#each ACCENTS as a (a.value)}
          <button
            type="button"
            role="radio"
            aria-checked={s.accent === a.value}
            aria-label={a.label}
            title={a.label}
            class="size-10 cursor-pointer rounded-full border-2 transition-transform duration-150 active:scale-90 {s.accent === a.value ? 'border-white' : 'border-transparent'}"
            style:background={a.value}
            onclick={() => saveSettings({ accent: a.value })}
          ></button>
        {/each}
      </div>
    </div>

    <label class="flex min-h-11 cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#121a2e] px-4 text-sm">
      Анимации
      <input type="checkbox" class="size-5 cursor-pointer" style:accent-color={s.accent} checked={s.motion} onchange={(e) => saveSettings({ motion: e.currentTarget.checked })} />
    </label>
  </section>

  <p class="text-xs text-[#98a4c4]">Выключите переключатель сверху, чтобы вернуть оригинальный журнал.</p>
</main>
