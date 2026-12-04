<script lang="ts">
  import { Award } from '@lucide/svelte';
  import Tabs from '$lib/components/ui/Tabs.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import { data } from '$lib/data';
  import { cn, formatShort } from '$lib/utils';

  let tab = $state<'ach' | 'act'>('ach');
  const achievements = data.achievements();
  const activity = data.activity();
  const names = data.translations();

  const title = (key: string) => names.data?.[key] ?? key.replace(/[_.]/g, ' ');
  const earned = $derived((achievements.data ?? []).filter((a) => a.is_active).length);
</script>

<div class="space-y-4 md:space-y-5">
  <header class="pt-2">
    <h1 class="text-3xl font-bold tracking-tight md:text-4xl">Награды</h1>
    {#if achievements.data}<p class="mt-1 text-sm text-muted">Получено {earned} из {achievements.data.length}</p>{/if}
  </header>

  <Tabs label="Разделы наград" idBase="rw" tabs={[{ value: 'ach', label: 'Достижения', count: achievements.data ? `${earned}/${achievements.data.length}` : undefined }, { value: 'act', label: 'Активность' }]} bind:value={tab} />

  <div id="rw-panel" role="tabpanel" aria-labelledby={`rw-${tab}`}>
  {#if tab === 'ach'}
  <Card title="Достижения" i={0}>
    {#if achievements.error}
      <State kind="error" text={achievements.error.message} onretry={() => achievements.reload()} />
    {:else if achievements.loading}
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{#each Array(6) as _, k (k)}<Skeleton class="h-20" />{/each}</div>
    {:else}
      <ul class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {#each achievements.data ?? [] as a (a.id)}
          <li class={cn('flex items-center gap-3 rounded-2xl border border-line bg-raised p-4', !a.is_active && 'opacity-45')}>
            <span class={cn('grid size-11 shrink-0 place-items-center rounded-xl', a.is_active ? 'bg-accent/15 text-accent' : 'bg-raised text-muted')}><Award class="size-5" aria-hidden="true" /></span>
            <span class="min-w-0">
              <span class="line-clamp-2 text-sm font-semibold">{title(a.translate_key)}</span>
              <span class="text-xs text-muted">{a.is_active ? 'Получено' : 'Пока закрыто'}</span>
            </span>
          </li>
        {:else}
          <li><State text="Достижений пока нет" /></li>
        {/each}
      </ul>
    {/if}
  </Card>

  {:else}
  <Card title="Недавняя активность" i={1}>
    {#if activity.error}
      <State kind="error" text={activity.error.message} onretry={() => activity.reload()} />
    {:else if activity.loading}
      <Skeleton class="h-32" />
    {:else}
      <ul class="divide-y divide-line">
        {#each (activity.data ?? []).slice(0, 20) as a, k (a.date + k)}
          <li class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold">{a.achievements_name || a.point_types_name}</p>
              <p class="text-xs text-muted">{formatShort(a.date)} · {a.point_types_name}</p>
            </div>
            <span class={cn('text-sm font-bold tabular-nums', a.current_point >= 0 ? 'text-ok' : 'text-bad')}>{a.current_point > 0 ? '+' : ''}{a.current_point}</span>
          </li>
        {:else}
          <State text="Пока нет событий" />
        {/each}
      </ul>
    {/if}
  </Card>
  {/if}
  </div>
</div>
