<script lang="ts">
  import { api } from '$lib/api';
  import { safeHtml } from '$lib/homework';
  import { Resource } from '$lib/resource.svelte';
  import Skeleton from './ui/Skeleton.svelte';
  import State from './ui/State.svelte';

  let { id }: { id: number } = $props();

  // Ресурс пересоздаётся при смене id: родитель оборачивает компонент в {#key}.
  const detail = new Resource(() => api.newsDetail(id));
  const html = $derived(detail.data ? safeHtml(detail.data.text_bbs) : '');
</script>

{#if detail.error}
  <State kind="error" text={detail.error.message} onretry={() => detail.reload()} />
{:else if detail.loading}
  <div class="space-y-3"><Skeleton class="h-5 w-2/3" /><Skeleton class="h-4" /><Skeleton class="h-4" /><Skeleton class="h-4 w-4/5" /></div>
{:else}
  <article
    class="text-[15px] leading-relaxed [&_a]:text-accent [&_a]:underline [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_img]:my-3 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-2xl [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3 [&_strong]:font-bold"
  >
    {@html html}
  </article>
{/if}
