<script lang="ts">
  import { Tabs } from 'bits-ui';
  import { data } from '$lib/data';
  import { session } from '$lib/session.svelte';
  import { cn } from '$lib/utils';
  import Avatar from './Avatar.svelte';
  import Card from './ui/Card.svelte';
  import Skeleton from './ui/Skeleton.svelte';
  import State from './ui/State.svelte';

  let { i = 0 }: { i?: number } = $props();

  const group = data.leadersGroup();
  const stream = data.leadersStream();
  const lists = { group, stream } as const;

  const medal = ['bg-warn text-bg', 'bg-muted text-bg', 'bg-bad/70 text-bg'];
  const mine = (name: string) => name === session.name;
  const trigger =
    'min-h-9 cursor-pointer rounded-xl px-4 text-xs font-semibold text-muted transition-colors duration-150 data-[state=active]:bg-raised data-[state=active]:text-fg';
</script>

<Card title="Таблица лидеров" {i}>
  <Tabs.Root value="group">
    <Tabs.List class="mb-4 inline-flex gap-1 rounded-2xl border border-line p-1" aria-label="Рейтинг">
      <Tabs.Trigger value="group" class={trigger}>Группа</Tabs.Trigger>
      <Tabs.Trigger value="stream" class={trigger}>Поток</Tabs.Trigger>
    </Tabs.List>

    {#each ['group', 'stream'] as const as key (key)}
      {@const res = lists[key]}
      <Tabs.Content value={key}>
        {#if res.error}
          <State kind="error" text={res.error.message} onretry={() => res.reload()} />
        {:else if res.loading}
          <div class="space-y-2">{#each Array(6) as _, k (k)}<Skeleton class="h-11" />{/each}</div>
        {:else}
          <ol class="space-y-1.5">
            {#each (res.data ?? []).slice(0, 10) as l, idx (l.id)}
              <li class={cn('flex items-center gap-3 rounded-2xl px-3 py-2.5', mine(l.full_name) ? 'bg-accent/15 ring-1 ring-accent' : 'hover:bg-raised')}>
                <span class={cn('grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold tabular-nums', medal[idx] ?? 'bg-raised text-muted')}>{l.position}</span>
                <Avatar src={l.photo_path} name={l.full_name} class="size-8 text-[11px]" round="rounded-full" />
                <span class="min-w-0 flex-1 truncate text-sm font-medium">{l.full_name}{#if mine(l.full_name)}<span class="ml-2 text-xs text-accent">вы</span>{/if}</span>
                <span class="text-sm font-bold tabular-nums">{(l.amount ?? 0).toLocaleString('ru')}</span>
              </li>
            {:else}
              <State text="Пока нет данных" />
            {/each}
          </ol>
        {/if}
      </Tabs.Content>
    {/each}
  </Tabs.Root>
</Card>
