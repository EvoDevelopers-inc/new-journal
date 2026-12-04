<script lang="ts">
  import { bridge, configureBridge } from '$lib/bridge.svelte';
  import Chip from './ui/Chip.svelte';

  // Настройки моста к редактору: включение, порт, секрет и отдельное разрешение на запись.
  let secret = $state(bridge.secret);
  let port = $state(String(bridge.port));
  $effect(() => {
    if (bridge.loaded) {
      secret = bridge.secret;
      port = String(bridge.port);
    }
  });

  const save = () => configureBridge({ secret: secret.trim(), port: Number(port) || 47831 });
  const field = 'min-h-11 w-full rounded-xl border border-line bg-white/[0.04] px-3.5 text-sm outline-none placeholder:text-muted focus:border-accent';
</script>

<div class="space-y-4 text-sm">
  <p class="text-xs text-muted">Cursor, Claude Code и Claude Desktop читают задания, материалы, расписание и оценки через локальный сервер из папки <code class="rounded bg-white/[0.06] px-1.5 py-0.5">mcp/</code>. Токен журнала остаётся в расширении. Вкладка журнала должна быть открыта.</p>
  <p class="text-xs text-muted">Секрет и порт покажет команда <code class="rounded bg-white/[0.06] px-1.5 py-0.5">node mcp/server.mjs --info</code>. Вставьте их ниже и включите подключение.</p>

  <label class="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl border border-line px-3.5">
    <span class="font-semibold">Подключение к редактору</span>
    <span class="flex items-center gap-3">
      {#if bridge.enabled}<Chip tone={bridge.status === 'ok' ? 'ok' : 'bad'}>{bridge.status === 'ok' ? 'на связи' : 'нет связи'}</Chip>{/if}
      <input type="checkbox" class="size-5 accent-[var(--bj-accent)]" checked={bridge.enabled} onchange={(e) => configureBridge({ enabled: e.currentTarget.checked })} />
    </span>
  </label>

  <div class="grid gap-3 sm:grid-cols-[1fr_120px]">
    <label class="block"><span class="mb-1 block text-xs font-semibold text-muted">Секрет моста</span>
      <input class={field} type="password" bind:value={secret} onchange={save} placeholder="из node mcp/server.mjs --info" autocomplete="off" spellcheck="false" />
    </label>
    <label class="block"><span class="mb-1 block text-xs font-semibold text-muted">Порт</span>
      <input class={field} inputmode="numeric" bind:value={port} onchange={save} />
    </label>
  </div>

  <label class="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-line p-3.5">
    <span><span class="block font-semibold">Разрешить сдачу и удаление работ</span><span class="mt-1 block text-xs text-muted">Без этого редактор только читает. С разрешением он может отправить работу на проверку и отозвать её.</span></span>
    <input type="checkbox" class="mt-1 size-5 shrink-0 accent-[var(--bj-accent)]" checked={bridge.allowWrite} onchange={(e) => configureBridge({ allowWrite: e.currentTarget.checked })} />
  </label>

  {#if bridge.enabled && bridge.error}<p class="text-xs text-warn" role="status">{bridge.error}</p>{/if}
  {#if bridge.last}<p class="text-xs text-muted">Последняя команда: {bridge.last}</p>{/if}
</div>
