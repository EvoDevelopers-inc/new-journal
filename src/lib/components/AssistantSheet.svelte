<script lang="ts">
  import { ArrowUp, RotateCcw, Sparkles } from '@lucide/svelte';
  import { chat, reset, send } from '$lib/chat.svelte';
  import { check, oc } from '$lib/opencode.svelte';
  import { cn } from '$lib/utils';
  import OpencodeSetup from './OpencodeSetup.svelte';
  import RichText from './RichText.svelte';
  import Button from './ui/Button.svelte';

  let draft = $state('');
  let list: HTMLElement | undefined = $state();
  let input: HTMLTextAreaElement | undefined = $state();

  $effect(() => {
    if (oc.loaded && oc.status === 'unknown') void check();
  });
  $effect(() => {
    void chat.messages.length;
    void chat.sending;
    void chat.messages.at(-1)?.text;
    // Во время потока скролл мгновенный: плавный «догоняет» текст и дёргается.
    queueMicrotask(() => list?.scrollTo({ top: list.scrollHeight, behavior: chat.sending ? 'auto' : 'smooth' }));
  });

  const quick = ['Что сдавать в первую очередь?', 'Составь план на сегодня', 'По каким предметам у меня просадка?', 'Что у меня сегодня по расписанию?'];

  function submit(text = draft) {
    if (!text.trim()) return;
    draft = '';
    void send(text);
    queueMicrotask(() => input?.focus());
  }
</script>

{#if oc.status === 'down' && !chat.messages.length}
  <OpencodeSetup />
{:else if (oc.status === 'unknown' || oc.status === 'checking') && !chat.messages.length}
  <p class="py-10 text-center text-sm text-muted" role="status">Подключаемся…</p>
{:else}
  <div class="flex h-full min-h-[60dvh] flex-col gap-3">
    <div bind:this={list} class="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1" aria-live="polite">
      {#if !chat.messages.length}
        <div class="rounded-2xl border border-line bg-raised p-4 text-sm">
          <p class="flex items-center gap-2 font-semibold"><Sparkles class="size-4 text-accent" aria-hidden="true" />Помощник знает ваши задания, расписание и оценки</p>
          <p class="mt-1 text-muted">Спросите о приоритетах, плане дня или слабых предметах. Для самих домашек откройте задание: там есть кнопка помощи.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          {#each quick as q (q)}
            <button type="button" class="min-h-10 cursor-pointer rounded-full border border-line bg-raised px-4 text-sm font-semibold text-muted transition-[color,transform] duration-150 hover:text-fg active:scale-95" onclick={() => submit(q)}>{q}</button>
          {/each}
        </div>
      {/if}

      {#each chat.messages as m, i (i)}
        <div class={cn('max-w-[92%] rounded-3xl px-4 py-3', m.role === 'user' ? 'ml-auto bg-accent text-accent-fg' : m.error ? 'border border-bad/40 bg-bad/10 text-bad' : 'border border-line bg-raised')}>
          {#if m.role === 'assistant' && !m.error}<RichText text={m.text} />{#if m.streaming}<span class="mt-1 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-accent align-middle" aria-hidden="true"></span>{/if}{:else}<p class="select-text text-sm leading-relaxed whitespace-pre-line">{m.text}</p>{/if}
        </div>
      {/each}

      {#if chat.sending && !chat.messages.at(-1)?.streaming}
        <div class="flex w-fit items-center gap-1.5 rounded-3xl border border-line bg-raised px-4 py-3" role="status" aria-label="Помощник отвечает">
          {#each [0, 1, 2] as d (d)}<span class="size-2 animate-bounce rounded-full bg-muted" style:animation-delay={`${d * 140}ms`}></span>{/each}
        </div>
      {/if}
    </div>

    <form
      class="flex items-end gap-2"
      onsubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <textarea
        bind:this={input}
        bind:value={draft}
        rows="1"
        placeholder="Спросите что-нибудь…"
        class="max-h-32 min-h-12 flex-1 resize-none rounded-2xl border border-line bg-raised px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-accent"
        onkeydown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      ></textarea>
      <Button type="submit" variant="primary" class="size-12 px-0" label="Отправить" disabled={chat.sending || !draft.trim()}><ArrowUp class="size-5" aria-hidden="true" /></Button>
    </form>
    {#if chat.messages.length}
      <button type="button" class="inline-flex min-h-9 w-fit cursor-pointer items-center gap-1.5 text-xs text-muted transition-colors hover:text-fg" onclick={reset}><RotateCcw class="size-3.5" aria-hidden="true" />Начать заново</button>
    {/if}
  </div>
{/if}
