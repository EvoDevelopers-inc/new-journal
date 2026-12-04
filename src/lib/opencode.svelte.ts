// Клиент opencode: настройки хранятся в chrome.storage.local, запросы идут через service worker.

const STORE = 'bj-opencode';
export const DEFAULT_BASE = 'http://127.0.0.1:4096';

import type { Choice, ORModel } from './providers';

export type Mode = 'cloud' | 'opencode' | 'openrouter';

export const oc = $state<{ mode: Mode; provider: Choice; base: string; password: string; orKey: string; orModel: string; status: 'unknown' | 'checking' | 'ok' | 'down'; error: string; loaded: boolean }>({
  mode: 'cloud',
  provider: 'auto',
  base: DEFAULT_BASE,
  password: '',
  orKey: '',
  orModel: '',
  status: 'unknown',
  error: '',
  loaded: false,
});

const ready = chrome.storage.local.get(STORE).then((s) => {
  const saved = s[STORE] as { mode?: Mode; provider?: Choice; base?: string; password?: string; orKey?: string; orModel?: string } | undefined;
  if (saved?.mode) oc.mode = saved.mode;
  if (saved?.provider) oc.provider = saved.provider;
  if (saved?.base) oc.base = saved.base;
  if (saved?.password) oc.password = saved.password;
  if (saved?.orKey) oc.orKey = saved.orKey;
  if (saved?.orModel) oc.orModel = saved.orModel;
  oc.loaded = true;
});

export async function configure(patch: { mode?: Mode; provider?: Choice; base?: string; password?: string; orKey?: string; orModel?: string }): Promise<void> {
  Object.assign(oc, patch);
  oc.status = 'unknown';
  await chrome.storage.local.set({ [STORE]: { mode: oc.mode, provider: oc.provider, base: oc.base, password: oc.password, orKey: oc.orKey, orModel: oc.orModel } });
}

const histories = new Map<string, { role: string; content: string }[]>();

export type Reply = { job?: unknown; b64?: string; image?: boolean; provider?: string; sessionId?: string; text?: string; name?: string; truncated?: boolean };

export function call(req: Record<string, unknown>, onDelta?: (t: string) => void): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const port = chrome.runtime.connect({ name: 'opencode' });
    port.onMessage.addListener((m: { type: string; message?: string } & Reply) => {
      if (m.type === 'ping') return;
      if (m.type === 'delta') return onDelta?.(m.text ?? '');
      port.disconnect();
      if (m.type === 'error') reject(new Error(m.message ?? 'Ошибка opencode'));
      else resolve(m);
    });
    port.onDisconnect.addListener(() => reject(new Error('Связь с расширением оборвалась. Обновите страницу.')));
    port.postMessage({ ...req, base: oc.base, password: oc.password });
  });
}

export async function check(): Promise<boolean> {
  await ready;
  if (oc.mode === 'cloud') {
    oc.status = 'ok';
    oc.error = '';
    return true;
  }
  if (oc.mode === 'openrouter') {
    const ok = !!oc.orKey && !!oc.orModel;
    oc.status = ok ? 'ok' : 'down';
    oc.error = ok ? '' : 'Укажите ключ и модель OpenRouter.';
    return ok;
  }
  oc.status = 'checking';
  try {
    await call({ op: 'health' });
    oc.status = 'ok';
    oc.error = '';
    return true;
  } catch (e) {
    oc.status = 'down';
    oc.error = e instanceof Error ? e.message : String(e);
    return false;
  }
}

export async function ask(text: string, sessionId?: string, title?: string, onDelta?: (t: string) => void): Promise<{ sessionId: string; text: string; provider?: string }> {
  await ready;
  if (oc.mode === 'cloud' || oc.mode === 'openrouter') {
    const id = sessionId || crypto.randomUUID();
    const history = (histories.get(id) ?? []).concat({ role: 'user', content: text });
    const own = oc.mode === 'openrouter';
    const r = await call({ op: 'cloud', provider: own ? 'openrouter' : oc.provider, messages: history, ...(own ? { key: oc.orKey, model: oc.orModel } : {}) }, onDelta);
    histories.set(id, history.concat({ role: 'assistant', content: r.text ?? '' }));
    oc.status = 'ok';
    return { sessionId: id, text: r.text ?? '', provider: r.provider };
  }
  const r = await call({ op: 'ask', text, sessionId, title });
  oc.status = 'ok';
  return { sessionId: r.sessionId ?? sessionId ?? '', text: r.text ?? '' };
}

/** Скачивает файл задания через service worker и возвращает его текст. */
export async function readMaterial(url: string): Promise<{ name: string; text: string; truncated: boolean; image?: boolean }> {
  const r = await call({ op: 'file', url });
  return { name: r.name ?? 'файл', text: r.text ?? '', truncated: Boolean(r.truncated), image: r.image };
}

/** Скачивает файл целиком (байты) для просмотра. */
export async function readBytes(url: string): Promise<{ name: string; bytes: Uint8Array }> {
  const r = await call({ op: 'bytes', url });
  const bin = atob(r.b64 ?? '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { name: r.name ?? 'файл', bytes };
}

/** Каталог моделей OpenRouter для выбора. */
export async function loadModels(): Promise<ORModel[]> {
  const r = (await call({ op: 'or-models' })) as unknown as { models: ORModel[] };
  return r.models;
}

/** Проверяет ключ OpenRouter без расхода токенов. */
export async function checkKey(key: string): Promise<{ label: string; usage: number | null; limit: number | null }> {
  return (await call({ op: 'or-check', key })) as unknown as { label: string; usage: number | null; limit: number | null };
}
