<script lang="ts">
  import { CircleCheck, CircleX, Loader } from '@lucide/svelte';
  import { check, checkKey, configure, DEFAULT_BASE, loadModels, oc, type Mode } from '$lib/opencode.svelte';
  import { PROVIDERS, type Choice, type ORModel } from '$lib/providers';
  import { cn } from '$lib/utils';
  import Button from './ui/Button.svelte';
  import Segmented from './ui/Segmented.svelte';

  let base = $state(oc.base);
  let password = $state(oc.password);
  $effect(() => {
    if (oc.loaded) {
      base = oc.base;
      password = oc.password;
    }
  });

  async function save() {
    await configure({ base: base.trim() || DEFAULT_BASE, password });
    await check();
  }

  // OpenRouter: ключ, проверка ключа, выбор модели из каталога.
  let orKey = $state(oc.orKey);
  let orModel = $state(oc.orModel);
  let models = $state.raw<ORModel[]>([]);
  let modelsState = $state<'idle' | 'loading' | 'error'>('idle');
  let modelsError = $state('');
  let q = $state('');
  let onlyFree = $state(false);
  let keyInfo = $state('');
  let keyBusy = $state(false);
  $effect(() => {
    if (oc.loaded) {
      orKey = oc.orKey;
      orModel = oc.orModel;
    }
  });
  let asked = false;
  $effect(() => {
    if (oc.mode === 'openrouter' && !asked) void fetchModels();
  });

  async function fetchModels() {
    asked = true;
    modelsState = 'loading';
    try {
      const list = await loadModels();
      if (!list.length) throw new Error('Каталог пуст.');
      models = list;
      modelsState = 'idle';
    } catch (e) {
      modelsError = e instanceof Error ? e.message : 'Не удалось получить список моделей.';
      modelsState = 'error';
    }
  }

  const shown = $derived.by(() => {
    const t = q.trim().toLowerCase();
    return models.filter((m) => (!onlyFree || m.free) && (!t || m.id.toLowerCase().includes(t) || m.name.toLowerCase().includes(t))).slice(0, 60);
  });

  async function saveOr() {
    keyBusy = true;
    keyInfo = '';
    try {
      const id = orModel.trim();
      await configure({ orKey: orKey.trim(), orModel: id });
      const r = await checkKey(orKey.trim());
      keyInfo = `Ключ принят${r.label ? `: ${r.label}` : ''}.`;
      await check();
    } catch (e) {
      keyInfo = e instanceof Error ? e.message : 'Не удалось проверить ключ.';
      oc.status = 'down';
    } finally {
      keyBusy = false;
    }
  }
  const field = 'w-full min-h-11 rounded-xl border border-line bg-white/[0.04] px-3.5 text-sm outline-none placeholder:text-muted focus:border-accent';
  const label = 'mb-1.5 block text-xs font-semibold text-muted';
  const modes = [
    { value: 'cloud' as Mode, label: 'Облако' },
    { value: 'openrouter' as Mode, label: 'OpenRouter' },
    { value: 'opencode' as Mode, label: 'opencode' },
  ];
  const intro: Record<Mode, string> = {
    cloud: 'Бесплатные сервисы без ключа. Работает сразу.',
    openrouter: 'Ваш ключ и любая модель из каталога OpenRouter.',
    opencode: 'Сервер opencode на вашем компьютере.',
  };
  let mode = $state<Mode>(oc.mode);
  $effect(() => {
    mode = oc.mode;
  });
  $effect(() => {
    if (mode !== oc.mode) void pick(mode);
  });
  async function pick(m: Mode) {
    await configure({ mode: m });
    await check();
  }
</script>

<div class="space-y-5">
  <div>
    <Segmented label="Режим помощника" options={modes} bind:value={mode} class="w-full [&>button]:flex-1 [&>button]:justify-center" />
    <p class="mt-2 text-xs text-muted">{intro[mode]}</p>
  </div>
  {@render panel()}
</div>

{#snippet panel()}
  {#if oc.mode === 'cloud'}
    <fieldset class="space-y-1.5">
      <legend class="sr-only">Сервис</legend>
      {#each [{ id: 'auto', title: 'Авто', note: 'Пробует сервисы по очереди, берёт первый, что ответил' }, ...PROVIDERS] as p (p.id)}
        <label class={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors', oc.provider === p.id ? 'border-accent bg-accent/10' : 'border-line hover:border-muted')}>
          <input type="radio" name="provider" class="accent-[var(--bj-accent)]" checked={oc.provider === p.id} onchange={() => void configure({ provider: p.id as Choice })} />
          <span class="min-w-0 flex-1"><span class="block text-sm font-semibold">{p.title}</span><span class="block text-xs text-muted">{p.note}</span></span>
        </label>
      {/each}
    </fieldset>
    <p class="text-xs text-muted">Сторонние сервисы без гарантий: могут ограничивать запросы и хранить логи. Вопрос уходит вместе со сводкой по оценкам и расписанию. Паролей и личных данных туда не отправляйте.</p>
  {:else if oc.mode === 'openrouter'}
    <form class="space-y-4" onsubmit={(e) => { e.preventDefault(); void saveOr(); }}>
      <label class="block">
        <span class={label}>API-ключ</span>
        <input class={field} type="password" bind:value={orKey} placeholder="sk-or-v1-…" autocomplete="off" spellcheck="false" />
        <span class="mt-1.5 block text-xs text-muted">Создаётся на openrouter.ai/keys. Хранится в этом браузере, уходит только на openrouter.ai.</span>
      </label>

      <div>
        <span class={label}>Модель</span>
        <input class={cn(field, 'font-mono')} bind:value={orModel} placeholder="openai/gpt-4o-mini" aria-label="Id модели" autocomplete="off" spellcheck="false" />
        <div class="mt-2 overflow-hidden rounded-xl border border-line">
          <div class="flex items-center gap-2 border-b border-line px-3">
            <input class="min-h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" bind:value={q} placeholder="Найти в каталоге" aria-label="Поиск модели" autocomplete="off" />
            <label class="flex cursor-pointer items-center gap-1.5 text-xs font-semibold whitespace-nowrap text-muted"><input type="checkbox" bind:checked={onlyFree} class="accent-[var(--bj-accent)]" />бесплатные</label>
          </div>
          {#if modelsState === 'loading'}
            <p class="px-3 py-4 text-xs text-muted" role="status">Загружаем каталог…</p>
          {:else if modelsState === 'error'}
            <p class="px-3 pt-3 text-xs text-bad" role="alert">{modelsError} Id можно ввести вручную.</p>
            <button type="button" class="m-3 mt-1 cursor-pointer text-xs font-semibold text-accent hover:underline" onclick={() => void fetchModels()}>Повторить</button>
          {:else}
            <ul class="max-h-52 divide-y divide-line overflow-auto" aria-label="Модели OpenRouter">
              {#each shown as m (m.id)}
                <li>
                  <button type="button" class={cn('flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left transition-colors hover:bg-white/[0.05]', orModel === m.id && 'bg-accent/10')} aria-pressed={orModel === m.id} onclick={() => (orModel = m.id)}>
                    <span class="min-w-0 flex-1"><span class="block truncate text-sm font-semibold">{m.name}</span><span class="block truncate font-mono text-[11px] text-muted">{m.id}</span></span>
                    {#if m.free}<span class="shrink-0 text-[11px] font-semibold text-ok">free</span>{/if}
                  </button>
                </li>
              {:else}
                <li class="px-3 py-4 text-xs text-muted">Ничего не нашлось.</li>
              {/each}
            </ul>
          {/if}
        </div>
        {#if models.length}<p class="mt-1.5 text-xs text-muted">Показано {shown.length} из {models.length}.</p>{/if}
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={keyBusy || !orKey.trim() || !orModel.trim()}>{keyBusy ? 'Проверяем…' : 'Сохранить и проверить'}</Button>
        <span class="flex min-w-0 items-center gap-2 text-sm" aria-live="polite">
          {#if keyBusy}<Loader class="size-4 animate-spin text-muted" aria-hidden="true" />
          {:else if keyInfo}
            {#if oc.status === 'down'}<CircleX class="size-4 shrink-0 text-bad" aria-hidden="true" /><span class="text-bad">{keyInfo}</span>
            {:else}<CircleCheck class="size-4 shrink-0 text-ok" aria-hidden="true" /><span class="text-ok">{keyInfo}</span>{/if}
          {/if}
        </span>
      </div>
    </form>
  {:else}
    <form class="space-y-4" onsubmit={(e) => { e.preventDefault(); void save(); }}>
      <div>
        <span class={label}>Запуск сервера</span>
        <pre class="overflow-x-auto rounded-xl bg-black/40 p-3 font-mono text-[13px]">opencode serve --port 4096</pre>
        <p class="mt-1.5 text-xs text-muted">Если сервер отвечает 403, добавьте <code class="font-mono">--cors chrome-extension://&lt;id&gt;</code>. Id виден на chrome://extensions.</p>
      </div>
      <label class="block"><span class={label}>Адрес сервера</span><input class={field} bind:value={base} placeholder={DEFAULT_BASE} inputmode="url" autocomplete="off" spellcheck="false" /></label>
      <label class="block"><span class={label}>Пароль (если задан OPENCODE_SERVER_PASSWORD)</span><input class={field} type="password" bind:value={password} autocomplete="off" /></label>
      <div class="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={oc.status === 'checking'}>{oc.status === 'checking' ? 'Проверяем…' : 'Сохранить и проверить'}</Button>
        <span class="flex min-w-0 items-center gap-2 text-sm" aria-live="polite">
          {#if oc.status === 'checking'}<Loader class="size-4 animate-spin text-muted" aria-hidden="true" />
          {:else if oc.status === 'ok'}<CircleCheck class="size-4 shrink-0 text-ok" aria-hidden="true" /><span class="text-ok">Подключено</span>
          {:else if oc.status === 'down'}<CircleX class="size-4 shrink-0 text-bad" aria-hidden="true" /><span class="text-bad">{oc.error}</span>{/if}
        </span>
      </div>
    </form>
  {/if}
{/snippet}
