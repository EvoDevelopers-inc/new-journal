<script lang="ts">
  import { Check, Copy } from '@lucide/svelte';
  import { parseMarkdown, type Inline } from '$lib/md/parse';

  let { text }: { text: string } = $props();

  const blocks = $derived(parseMarkdown(text));

  let copied = $state<number | null>(null);
  async function copy(body: string, i: number) {
    await navigator.clipboard.writeText(body).catch(() => {});
    copied = i;
    window.setTimeout(() => (copied = null), 1500);
  }

  const heading = ['', 'text-lg font-bold', 'text-base font-bold', 'text-sm font-bold'];
  const cell = 'border border-line px-3 py-2 text-left align-top';
</script>

{#snippet inl(nodes: Inline[])}
  {#each nodes as n, k (k)}
    {#if n.t === 'text'}{n.v}
    {:else if n.t === 'strong'}<strong class="font-semibold text-fg">{@render inl(n.c)}</strong>
    {:else if n.t === 'em'}<em>{@render inl(n.c)}</em>
    {:else if n.t === 'del'}<del class="opacity-60">{@render inl(n.c)}</del>
    {:else if n.t === 'code'}<code class="rounded-md bg-black/35 px-1.5 py-0.5 font-mono text-[0.85em] text-accent">{n.v}</code>
    {:else if n.t === 'link'}<a href={n.href} target="_blank" rel="noopener noreferrer" class="text-accent underline underline-offset-2">{@render inl(n.c)}</a>{/if}
  {/each}
{/snippet}

<div class="select-text space-y-3 text-sm leading-relaxed break-words">
  {#each blocks as b, i (i)}
    {#if b.t === 'h'}
      <p class={`${heading[b.level]} mt-1 text-fg`} role="heading" aria-level={b.level + 2}>{@render inl(b.c)}</p>
    {:else if b.t === 'p'}
      <p class="whitespace-pre-line">{@render inl(b.c)}</p>
    {:else if b.t === 'list'}
      {#if b.ordered}
        <ol class="space-y-1.5 pl-5 marker:font-semibold marker:text-muted" style="list-style: decimal">
          {#each b.items as it, k (k)}<li style:margin-left={`${it.depth * 16}px`}>{@render inl(it.c)}</li>{/each}
        </ol>
      {:else}
        <ul class="space-y-1.5 pl-5 marker:text-accent" style="list-style: disc">
          {#each b.items as it, k (k)}<li style:margin-left={`${it.depth * 16}px`}>{@render inl(it.c)}</li>{/each}
        </ul>
      {/if}
    {:else if b.t === 'quote'}
      <blockquote class="border-l-2 border-accent/60 pl-3 whitespace-pre-line text-muted">{@render inl(b.c)}</blockquote>
    {:else if b.t === 'hr'}
      <hr class="border-line" />
    {:else if b.t === 'table'}
      <div class="overflow-x-auto rounded-xl border border-line">
        <table class="w-full border-collapse text-[13px]">
          <thead class="bg-raised"><tr>{#each b.head as h, k (k)}<th class={`${cell} font-semibold`}>{@render inl(h)}</th>{/each}</tr></thead>
          <tbody>{#each b.rows as r, ri (ri)}<tr>{#each r as c, k (k)}<td class={cell}>{@render inl(c)}</td>{/each}</tr>{/each}</tbody>
        </table>
      </div>
    {:else}
      <div class="overflow-hidden rounded-2xl border border-line bg-black/40">
        <div class="flex items-center justify-between border-b border-line px-3 py-1.5 text-xs text-muted">
          <span>{b.lang || 'код'}</span>
          <button type="button" class="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 font-semibold transition-colors hover:text-fg" onclick={() => copy(b.v, i)}>
            {#if copied === i}<Check class="size-3.5 text-ok" aria-hidden="true" />Скопировано{:else}<Copy class="size-3.5" aria-hidden="true" />Копировать{/if}
          </button>
        </div>
        <pre class="overflow-x-auto p-3 font-mono text-[13px] leading-relaxed">{b.v}</pre>
      </div>
    {/if}
  {/each}
</div>
