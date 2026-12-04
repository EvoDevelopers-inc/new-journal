<script lang="ts">
  import { ExternalLink, Mail, Phone } from '@lucide/svelte';
  import Avatar from '$lib/components/Avatar.svelte';
  import Ring from '$lib/components/Ring.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import McpSetup from '$lib/components/McpSetup.svelte';
  import OpencodeSetup from '$lib/components/OpencodeSetup.svelte';
  import Segmented from '$lib/components/ui/Segmented.svelte';
  import Tabs from '$lib/components/ui/Tabs.svelte';
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import { data } from '$lib/data';
  import { session } from '$lib/session.svelte';
  import { openClassic, settings } from '$lib/state.svelte';
  import { ACCENTS, saveSettings, type Theme } from '../../shared/settings';
  import { cn, formatDay } from '$lib/utils';

  const profile = data.profile();
  const fullName = (p: { ful_name?: string; full_name?: string }) => p.ful_name ?? p.full_name ?? session.name;
  const user = data.user();

  type Tab = 'profile' | 'look' | 'assistant';
  let tab = $state<Tab>('profile');
  const tabs = [
    { value: 'profile' as const, label: 'Профиль' },
    { value: 'look' as const, label: 'Оформление' },
    { value: 'assistant' as const, label: 'Помощник' },
  ];

  let theme = $state<Theme>(settings.theme);
  $effect(() => {
    if (theme !== settings.theme) void saveSettings({ theme });
  });
  $effect(() => {
    theme = settings.theme;
  });
</script>

<div class="space-y-4 md:space-y-5">
  <header class="pt-2"><h1 class="text-3xl font-bold tracking-tight md:text-4xl">Профиль</h1></header>

  <Tabs label="Разделы профиля" idBase="st" {tabs} bind:value={tab} />

  <div id="st-panel" role="tabpanel" aria-labelledby={`st-${tab}`} class="grid max-w-3xl gap-4 md:gap-5">
    {#if tab === 'profile'}
    <Card i={0}>
      {#if profile.error}
        <State kind="error" text={profile.error.message} onretry={() => profile.reload()} />
      {:else if profile.loading}
        <Skeleton class="h-40" />
      {:else if profile.data}
        {@const p = profile.data}
        <div class="flex items-center gap-4">
          <Avatar src={profile.data.photo_path || session.avatar} name={fullName(p)} class="size-16 text-lg" round="rounded-full" />
          <div class="min-w-0">
            <p class="truncate text-lg font-bold">{fullName(p)}</p>
            <p class="truncate text-sm text-muted">{session.group}{session.stream ? ` · ${session.stream}` : ''}</p>
          </div>
        </div>
        <dl class="mt-5 space-y-2.5 text-sm">
          {#if p.email}<div class="flex items-center gap-2.5"><Mail class="size-4 text-muted" aria-hidden="true" /><dd class="truncate">{p.email}</dd></div>{/if}
          {#each p.phones ?? [] as ph (ph.phone_number)}<div class="flex items-center gap-2.5"><Phone class="size-4 text-muted" aria-hidden="true" /><dd>{ph.phone_number}</dd></div>{/each}
          {#if p.date_birth}<p class="text-muted">День рождения: {formatDay(p.date_birth)}</p>{/if}
          {#if p.address}<p class="text-muted">{p.address}</p>{/if}
        </dl>
        <div class="mt-5 flex items-center gap-4 rounded-2xl border border-line bg-raised p-4">
          <Ring value={p.fill_percentage} size={64} stroke={7}><span class="text-sm font-bold tabular-nums">{p.fill_percentage}%</span></Ring>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-semibold">Заполненность профиля</p>
            <p class="text-xs text-muted">Контакты и данные меняются в оригинальном журнале.</p>
          </div>
          <Button onclick={() => openClassic('settings')}><ExternalLink class="size-4" aria-hidden="true" />Изменить</Button>
        </div>
      {/if}
    </Card>
    {:else if tab === 'look'}
    <Card title="Оформление" i={1}>
      <div class="space-y-5">
        <div>
          <p class="mb-2 text-xs font-semibold text-muted">Тема</p>
          <Segmented label="Тема" bind:value={theme} options={[{ value: 'dark', label: 'Тёмная' }, { value: 'light', label: 'Светлая' }, { value: 'auto', label: 'Как в системе' }]} />
        </div>
        <div>
          <p class="mb-2 text-xs font-semibold text-muted">Акцент</p>
          <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Цвет акцента">
            {#each ACCENTS as a (a.value)}
              <button
                type="button"
                role="radio"
                aria-checked={settings.accent === a.value}
                aria-label={a.label}
                class={cn('size-11 cursor-pointer rounded-full border-2 transition-[transform,border-color] duration-150 active:scale-90', settings.accent === a.value ? 'border-fg' : 'border-transparent')}
                style:background={a.value}
                onclick={() => saveSettings({ accent: a.value })}
              ></button>
            {/each}
          </div>
        </div>
        <label class="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-2xl border border-line bg-raised px-4">
          <span class="text-sm font-semibold">Анимации</span>
          <input type="checkbox" class="size-5 accent-[var(--bj-accent)]" checked={settings.motion} onchange={(e) => saveSettings({ motion: e.currentTarget.checked })} />
        </label>
        <Button variant="soft" class="w-full" onclick={() => saveSettings({ enabled: false })}>Вернуть оригинальный журнал</Button>
        {#if user.data}<p class="text-center text-xs text-muted">Студент с {formatDay(user.data.registration_date)} · уровень {user.data.level}</p>{/if}
      </div>
    </Card>
    {:else}
    <Card title="Модель помощника" i={1}>
      <OpencodeSetup />
    </Card>
    <Card title="Подключение редактора (MCP)" i={2}>
      <McpSetup />
    </Card>
    {/if}
  </div>
</div>
