import { buildContext } from './assistant-context';
import { ask } from './opencode.svelte';

export type Msg = { role: 'user' | 'assistant'; text: string; error?: boolean; streaming?: boolean; provider?: string };

const SYSTEM =
  'Ты помощник студента в электронном журнале учебного центра. Отвечай по-русски, коротко и по делу. ' +
  'Не выдумывай данные: опирайся на сводку ниже. Если советуешь порядок действий, называй конкретные задания и сроки.';

export const chat = $state<{ messages: Msg[]; sending: boolean; sessionId: string }>({ messages: [], sending: false, sessionId: '' });

export async function send(text: string): Promise<void> {
  const q = text.trim();
  if (!q || chat.sending) return;
  chat.messages.push({ role: 'user', text: q });
  chat.sending = true;
  try {
    const prompt = chat.sessionId ? q : `${SYSTEM}\n\nСводка:\n${await buildContext()}\n\nВопрос студента: ${q}`;
    let idx = -1;
    const r = await ask(prompt, chat.sessionId || undefined, 'Помощник журнала', (t) => {
      // Первый кусок создаёт сообщение ассистента, остальные дописывают.
      if (idx < 0) idx = chat.messages.push({ role: 'assistant', text: '', streaming: true }) - 1;
      const m = chat.messages[idx];
      if (m) m.text += t;
    });
    chat.sessionId = r.sessionId;
    const done: Msg = { role: 'assistant', text: r.text, provider: r.provider };
    if (idx >= 0) chat.messages[idx] = done;
    else chat.messages.push(done);
  } catch (e) {
    // Если поток оборвался на середине, оставляем уже пришедший текст и добавляем ошибку отдельным сообщением.
    chat.messages.forEach((m) => (m.streaming = false));
    chat.messages.push({ role: 'assistant', text: e instanceof Error ? e.message : 'Не удалось получить ответ', error: true });
  } finally {
    chat.sending = false;
  }
}

export function reset(): void {
  chat.messages = [];
  chat.sessionId = '';
}
