<script lang="ts">
  import { EditorState } from '@codemirror/state';
  import { oneDark } from '@codemirror/theme-one-dark';
  import { basicSetup, EditorView } from 'codemirror';
  import { onMount } from 'svelte';
  import { language } from '$lib/files/lang';

  // Редактор кода на CodeMirror 6: подсветка, номера строк, поиск (Ctrl/Cmd+F), отмена, сворачивание.
  let { value, ext = 'txt', readonly = false, onchange, class: cls = '' }: { value: string; ext?: string; readonly?: boolean; onchange?: (v: string) => void; class?: string } = $props();

  let host: HTMLDivElement | undefined = $state();
  let view: EditorView | undefined;

  onMount(() => {
    if (!host) return;
    view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          oneDark,
          ...language(ext),
          EditorState.readOnly.of(readonly),
          EditorView.editable.of(!readonly),
          EditorView.lineWrapping,
          EditorView.theme({
            '&': { height: '100%', backgroundColor: 'transparent', fontSize: '13px' },
            '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '1.6' },
            '.cm-gutters': { backgroundColor: 'transparent', border: 'none' },
            '&.cm-focused': { outline: 'none' },
          }),
          EditorView.updateListener.of((u) => u.docChanged && onchange?.(u.state.doc.toString())),
        ],
      }),
    });
    return () => view?.destroy();
  });
</script>

<div bind:this={host} class="min-h-0 overflow-hidden rounded-xl border border-line bg-black/30 select-text {cls}"></div>
