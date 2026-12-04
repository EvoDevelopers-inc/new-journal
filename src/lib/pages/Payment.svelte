<script lang="ts">
  import { ExternalLink } from '@lucide/svelte';
  import Tabs from '$lib/components/ui/Tabs.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Chip from '$lib/components/ui/Chip.svelte';
  import Skeleton from '$lib/components/ui/Skeleton.svelte';
  import State from '$lib/components/ui/State.svelte';
  import { data } from '$lib/data';
  import { formatDay } from '$lib/utils';

  let tab = $state<'next' | 'plan' | 'history'>('next');
  const info = data.paymentInfo();
  const schedule = data.paymentSchedule();
  const history = data.paymentHistory();

  const money = (n: number | null | undefined) => `${(n ?? 0).toLocaleString('ru')} ₽`;
</script>

<div class="space-y-4 md:space-y-5">
  <header class="pt-2"><h1 class="text-3xl font-bold tracking-tight md:text-4xl">Оплата</h1></header>

  <Tabs label="Разделы оплаты" idBase="pay" tabs={[{ value: 'next', label: 'Платёж' }, { value: 'plan', label: 'График' }, { value: 'history', label: 'История' }]} bind:value={tab} />

  <div id="pay-panel" role="tabpanel" aria-labelledby={`pay-${tab}`} class="space-y-4">
  {#if tab === 'next'}
  <Card title="Ближайший платёж" i={0}>
    {#if info.error}
      <State kind="error" text={info.error.message} onretry={() => info.reload()} />
    {:else if info.loading}
      <Skeleton class="h-24" />
    {:else if info.data?.payment}
      {@const p = info.data.payment}
      <p class="text-4xl font-bold tracking-tight tabular-nums">{money(p.amount_to_pay || p.amount_next)}</p>
      <p class="mt-1 text-sm text-muted">до {formatDay(p.pay_date_start)}{p.purpose_of_payment ? ` · ${p.purpose_of_payment}` : ''}</p>
      {#if p.amount_debt}<p class="mt-3"><Chip tone="bad">Задолженность {money(p.amount_debt)}</Chip></p>{/if}
      {#if info.data.online_link}
        <a href={info.data.online_link} target="_blank" rel="noopener noreferrer" class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-2xl bg-accent px-5 text-sm font-semibold text-accent-fg shadow-[0_8px_28px_-8px_var(--bj-accent)] transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[0.96]">
          Оплатить онлайн <ExternalLink class="size-4" aria-hidden="true" />
        </a>
      {/if}
    {:else}
      <State text="Платежей к оплате нет" />
    {/if}
  </Card>

  {:else if tab === 'plan'}
    <Card title="График платежей" i={1}>
      {#if schedule.loading}<Skeleton class="h-32" />{:else if schedule.error}<State kind="error" text={schedule.error.message} onretry={() => schedule.reload()} />{:else}
        <ul class="divide-y divide-line">
          {#each schedule.data ?? [] as s (s.id)}
            <li class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold">{money(s.price)}</p>
                <p class="truncate text-xs text-muted">{formatDay(s.payment_date)}{s.description ? ` · ${s.description}` : ''}</p>
              </div>
              <Chip tone={s.status === 1 ? 'bad' : 'muted'}>{s.status === 1 ? 'Просрочен' : 'Запланирован'}</Chip>
            </li>
          {:else}
            <State text="График пуст" />
          {/each}
        </ul>
      {/if}
    </Card>

  {:else}
    <Card title="История" i={2}>
      {#if history.loading}<Skeleton class="h-32" />{:else if history.error}<State kind="error" text={history.error.message} onretry={() => history.reload()} />{:else}
        <ul class="divide-y divide-line">
          {#each history.data ?? [] as h, k (h.date + k)}
            <li class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold">{money(h.amount)}</p>
                <p class="truncate text-xs text-muted">{formatDay(h.date)}{h.description ? ` · ${h.description}` : ''}</p>
              </div>
            </li>
          {:else}
            <State text="Платежей ещё не было" />
          {/each}
        </ul>
      {/if}
    </Card>
  {/if}
  </div>
</div>
