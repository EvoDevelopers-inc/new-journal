<script lang="ts">
  import { NAV } from '$lib/nav';

  const general: [string, string][] = [
    ['Ctrl / ⌘ + K  или  /', 'Поиск и команды'],
    ['A', 'Помощник'],
    ['M', 'Фоновый звук: пуск и пауза'],
    ['?', 'Эта справка'],
    ['Esc', 'Закрыть панель'],
    ['Ctrl / ⌘ + Enter', 'Отправить работу'],
  ];
  const kbd = 'rounded-md border border-line bg-raised px-2 py-1 text-xs font-semibold';
</script>

<div class="space-y-6">
  <section>
    <h3 class="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Общие</h3>
    <ul class="divide-y divide-line">
      {#each general as [k, t] (k)}
        <li class="flex items-center justify-between gap-4 py-2.5 text-sm"><span>{t}</span><kbd class={kbd}>{k}</kbd></li>
      {/each}
    </ul>
  </section>
  <section>
    <h3 class="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Переходы: нажмите g, затем букву</h3>
    <ul class="divide-y divide-line">
      {#each NAV as n (n.route)}
        <li class="flex items-center justify-between gap-4 py-2.5 text-sm"><span>{n.label}</span><kbd class={kbd}>g {n.key}</kbd></li>
      {/each}
    </ul>
  </section>
</div>
