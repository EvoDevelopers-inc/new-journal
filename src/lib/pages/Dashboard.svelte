<script lang="ts">
  import { ClipboardCheck, GraduationCap, Medal, UserCheck } from '@lucide/svelte';
  import AreaChart from '$lib/components/AreaChart.svelte';
  import DueCard from '$lib/components/DueCard.svelte';
  import Leaderboard from '$lib/components/Leaderboard.svelte';
  import NewsList from '$lib/components/NewsList.svelte';
  import NowCard from '$lib/components/NowCard.svelte';
  import Stat from '$lib/components/Stat.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import { data } from '$lib/data';
  import { monthly, trend, trimLead } from '$lib/derive';
  import { session } from '$lib/session.svelte';
  import { firstName, formatDay, greeting, todayIso, weekday } from '$lib/utils';

  const visits = data.visits();
  const counters = data.hwCounters();
  const rank = data.rankGroup();

  const months = $derived(trimLead(monthly(visits.data ?? [], 12), (m) => m.lessons > 0));
  const avg = $derived(trend(months.map((m) => m.avg)));
  const att = $derived(trend(months.map((m) => m.attendance)));
  const pending = $derived((counters.data?.[3] ?? 0) + (counters.data?.[0] ?? 0));
</script>

<div class="space-y-4 md:space-y-5">
  <header class="pt-2">
    <p class="text-sm text-muted first-letter:uppercase">{weekday(todayIso())}, {formatDay(todayIso())}</p>
    <h1 class="mt-1 text-3xl font-bold tracking-tight md:text-4xl">{greeting()}{session.name ? `, ${firstName(session.name)}` : ''}</h1>
  </header>

  <div class="grid gap-4 md:gap-5 lg:grid-cols-[1.15fr_1fr]">
    <NowCard i={0} />
    <DueCard i={1} />
  </div>

  <div class="grid grid-cols-2 gap-4 md:gap-5 xl:grid-cols-4">
    <Stat i={2} label="Средний балл" value={avg.current} decimals={1} delta={avg.delta} icon={GraduationCap} loading={visits.loading} />
    <Stat i={3} label="Посещаемость" value={att.current} suffix="%" delta={att.delta} icon={UserCheck} loading={visits.loading} />
    <Stat i={4} label="Заданий в работе" value={counters.data ? pending : null} deltaGoodWhenUp={false} icon={ClipboardCheck} loading={counters.loading} hint={counters.data?.[0] ? `${counters.data[0]} просрочено` : undefined} />
    <Stat i={5} label="Место в группе" value={rank.data?.studentPosition ?? null} icon={Medal} loading={rank.loading} hint={rank.data?.totalCount ? `из ${rank.data.totalCount}` : undefined} />
  </div>

  <div class="grid gap-4 md:gap-5 lg:grid-cols-[1.4fr_1fr]">
    <Card title="Средний балл по месяцам" i={6}>
      {#if visits.error}
        <State kind="error" text={visits.error.message} onretry={() => visits.reload()} />
      {:else if visits.loading}
        <Skeleton class="h-60" />
      {:else}
        <AreaChart title="Средний балл" points={months.map((m) => ({ label: m.label, value: m.avg }))} max={5} min={0} />
      {/if}
    </Card>
    <Leaderboard i={7} />
  </div>

  <NewsList i={8} />
</div>
