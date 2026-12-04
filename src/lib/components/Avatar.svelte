<script lang="ts">
  import { cn } from '$lib/utils';

  let { src = '', name = '', class: className = '', round = 'rounded-xl' }: { src?: string | null; name?: string | null; class?: string; round?: string } = $props();

  const label = $derived(name ?? '');

  // Пути к фото приходят то абсолютными, то относительными; относительные ведём на файловый сервер журнала.
  const url = $derived.by(() => {
    const s = (src ?? '').trim();
    if (!s) return '';
    if (/^(https?:)?\/\//.test(s) || s.startsWith('data:')) return s.startsWith('//') ? `https:${s}` : s;
    return `https://fs.top-academy.ru/${s.replace(/^\/+/, '')}`;
  });

  let failed = $state(false);
  let loaded = $state(false);
  $effect(() => {
    void url;
    failed = false;
    loaded = false;
  });

  const initials = $derived(
    label
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? '')
      .join('')
      .toUpperCase(),
  );
  // Цвет заглушки зависит от имени, чтобы у одного человека он не менялся между экранами.
  const hue = $derived([...label].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7));
</script>

<span
  class={cn('relative inline-grid shrink-0 place-items-center overflow-hidden text-xs font-bold select-none', round, className)}
  style:background={`linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 40) % 360} 70% 38%))`}
  style:color="#fff"
>
  <span aria-hidden="true">{initials || '·'}</span>
  {#if url && !failed}
    <img
      src={url}
      alt=""
      loading="lazy"
      decoding="async"
      referrerpolicy="no-referrer"
      class={cn('absolute inset-0 size-full object-cover transition-opacity duration-200', loaded ? 'opacity-100' : 'opacity-0')}
      onload={() => (loaded = true)}
      onerror={() => (failed = true)}
    />
  {/if}
</span>
