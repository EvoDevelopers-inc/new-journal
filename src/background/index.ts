import { extractText } from '../lib/extract';
import { PROVIDERS, provider, type Choice, type ORModel, type ProviderId } from '../lib/providers';

// Service worker: единственное место, которое ходит на локальный сервер opencode (`opencode serve`).
// Запросы из service worker не упираются в CORS страницы журнала.

type Req =
  | { op: 'health'; base: string; password: string }
  | { op: 'ask'; base: string; password: string; sessionId?: string; text: string; title?: string }
  | { op: 'file'; url: string }
  | { op: 'bytes'; url: string }
  | { op: 'bridge-poll'; port: number; secret: string }
  | { op: 'bridge-result'; port: number; secret: string; id: string; ok: boolean; result?: unknown; error?: string }
  | { op: 'cloud'; provider: Choice; messages: { role: string; content: string }[]; key?: string; model?: string }
  | { op: 'or-models' }
  | { op: 'or-check'; key: string }
  | { op: 'abort'; base: string; password: string; sessionId: string };

const headers = (password: string): Record<string, string> => ({
  'Content-Type': 'application/json',
  ...(password ? { Authorization: `Basic ${btoa(`opencode:${password}`)}` } : {}),
});

const clean = (base: string) => base.trim().replace(/\/+$/, '');

async function json<T>(res: Response): Promise<T> {
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

function explain(status: number): string {
  if (status === 401) return 'Сервер просит пароль. Укажите его в настройках помощника.';
  if (status === 403) return 'Сервер отклонил запрос расширения. Запустите opencode с `--cors chrome-extension://<id расширения>`.';
  return `opencode ответил ${status}`;
}

async function health(base: string, password: string): Promise<void> {
  const url = clean(base);
  let res = await fetch(`${url}/global/health`, { headers: headers(password) });
  // Старые версии opencode не знают /global/health: проверяем доступность списком сессий.
  if (res.status === 404) res = await fetch(`${url}/session`, { headers: headers(password) });
  if (!res.ok) throw new Error(explain(res.status));
}

async function ask(req: Extract<Req, { op: 'ask' }>): Promise<{ sessionId: string; text: string }> {
  const url = clean(req.base);
  let sessionId = req.sessionId;
  if (!sessionId) {
    const created = await fetch(`${url}/session`, { method: 'POST', headers: headers(req.password), body: JSON.stringify({ title: req.title ?? 'Журнал' }) });
    if (!created.ok) throw new Error(explain(created.status));
    sessionId = (await json<{ id: string }>(created)).id;
  }
  const res = await fetch(`${url}/session/${sessionId}/message`, {
    method: 'POST',
    headers: headers(req.password),
    body: JSON.stringify({ parts: [{ type: 'text', text: req.text }] }),
  });
  if (!res.ok) throw new Error(explain(res.status));
  const body = await json<{ parts?: { type: string; text?: string }[]; info?: { error?: { data?: { message?: string }; name?: string } } }>(res);
  const text = (body.parts ?? [])
    .filter((p) => p.type === 'text' && p.text)
    .map((p) => p.text)
    .join('\n\n')
    .trim();
  if (!text) throw new Error(body.info?.error?.data?.message ?? body.info?.error?.name ?? 'opencode не вернул текст. Проверьте, что в нём настроена модель.');
  return { sessionId, text };
}

async function download(url: string): Promise<{ name: string; buf: Uint8Array }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Файл не скачался: ответ ${res.status}`);
  const len = Number(res.headers.get('content-length') ?? 0);
  if (len > 15_000_000) throw new Error('Файл больше 15 МБ, помощник его не читает.');
  const buf = new Uint8Array(await res.arrayBuffer());
  // Ссылка из журнала редиректит на хранилище: имя берём из итогового адреса или Content-Disposition.
  const cd = res.headers.get('content-disposition') ?? '';
  const fromCd = /filename\*=utf-8''([^;]+)/i.exec(cd)?.[1] ?? /filename="?([^";]+)"?/i.exec(cd)?.[1];
  const safeDecode = (v: string) => {
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  const name = safeDecode(fromCd ?? new URL(res.url || url).pathname.split('/').pop() ?? 'file');
  return { name, buf };
}

/** Файл целиком для просмотра в расширении: байты уходят base64, порт передаёт только JSON. */
async function bytes(url: string): Promise<{ name: string; b64: string }> {
  const { name, buf } = await download(url);
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { name, b64: btoa(bin) };
}

/** Скачивает файл задания и возвращает его текст. Размер ограничен 15 МБ. */
async function file(url: string): Promise<{ name: string; text: string; truncated: boolean; image?: boolean }> {
  const { name, buf } = await download(url);
  const [a, b, c] = buf;
  const image = (a === 0x89 && b === 0x50) || (a === 0xff && b === 0xd8) || (a === 0x47 && b === 0x49 && c === 0x46) || (a === 0x52 && b === 0x49 && c === 0x46 && buf[8] === 0x57);
  if (image) return { name, text: '', truncated: false, image: true };
  return { name, ...(await extractText(name, buf)) };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Chat = { role: string; content: string }[];

/** Один запрос к одному сервису с потоком SSE. Бросает ошибку, если ничего не пришло. */
async function stream(id: ProviderId, messages: Chat, onDelta: (t: string) => void, own?: { key?: string; model?: string }): Promise<string> {
  const p = provider(id);
  const res = await fetch(p.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(id === 'openrouter' ? { Authorization: `Bearer ${own?.key ?? ''}`, 'X-Title': 'Journal Redesign' } : {}) },
    body: JSON.stringify({ model: id === 'openrouter' ? own?.model : p.model, messages, stream: true }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok || !res.body) {
    const detail = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 140);
    const known: Record<number, string> = { 401: 'ключ не принят, проверьте его в настройках', 402: 'на счёте OpenRouter не хватает средств для этой модели', 404: 'модель не найдена, проверьте её id', 429: 'лимит запросов, подождите минуту' };
    throw new Error(id === 'openrouter' && known[res.status] ? `OpenRouter: ${known[res.status]}${res.status === 404 && detail ? ` (${detail})` : ''}` : res.status === 429 ? `${p.title}: лимит, подождите минуту` : `${p.title} ответил ${res.status}${detail ? `: ${detail}` : ''}`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let full = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let cut: number;
    while ((cut = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, cut).trim();
      buf = buf.slice(cut + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const j = JSON.parse(payload) as { choices?: { delta?: { content?: string | null } }[]; error?: { message?: string } | string };
        const err = typeof j.error === 'string' ? j.error : j.error?.message;
        if (err && !full) throw new Error(`${p.title}: ${err}`);
        const t = j.choices?.[0]?.delta?.content;
        if (t) {
          full += t;
          onDelta(t);
        }
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
  if (!full.trim()) throw new Error(`${p.title} вернул пустой ответ`);
  return full.trim();
}

/** Перебирает сервисы: при сбое до первого символа берёт следующий. Выбранный вручную сервис пробуем трижды. */
async function cloud(choice: Choice, messages: Chat, onDelta: (t: string) => void, own?: { key?: string; model?: string }): Promise<{ text: string; provider: string }> {
  const order: ProviderId[] = choice === 'auto' ? PROVIDERS.map((p) => p.id) : [choice];
  if (choice === 'openrouter' && (!own?.key || !own.model)) throw new Error('Укажите ключ и модель OpenRouter в настройках помощника.');
  // Ключ не повторяем: ошибка 401 или 402 от повтора не исчезнет.
  const tries = choice === 'auto' ? 1 : choice === 'openrouter' ? 2 : 3;
  const errors: string[] = [];
  for (const id of order) {
    for (let attempt = 0; attempt < tries; attempt++) {
      if (attempt) await sleep(attempt * 1500);
      let started = false;
      try {
        const text = await stream(id, messages, (t) => ((started = true), onDelta(t)), own);
        return { text, provider: provider(id).title };
      } catch (e) {
        const msg = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError') ? `${provider(id).title}: нет ответа за 2 минуты` : e instanceof TypeError ? `${provider(id).title}: нет связи` : e instanceof Error ? e.message : String(e);
        // Если текст уже пошёл, а поток оборвался, отдаём как есть: перезапуск продублировал бы вывод.
        if (started) throw new Error(`${msg}. Ответ оборвался, повторите запрос.`);
        errors.push(msg);
      }
    }
  }
  throw new Error(errors.length > 1 ? `Все сервисы недоступны. ${errors.join('; ')}` : (errors[0] ?? 'Облачный помощник не ответил.'));
}

/** Каталог моделей OpenRouter (публичный, ключ не нужен). */
async function orModels(): Promise<{ models: ORModel[] }> {
  const res = await fetch('https://openrouter.ai/api/v1/models');
  if (!res.ok) throw new Error(`OpenRouter не отдал список моделей: ответ ${res.status}`);
  const j = (await res.json()) as { data?: { id: string; name?: string; context_length?: number; pricing?: { prompt?: string; completion?: string } }[] };
  const models = (j.data ?? []).map((m) => ({ id: m.id, name: m.name ?? m.id, free: Number(m.pricing?.prompt ?? 1) === 0 && Number(m.pricing?.completion ?? 1) === 0, context: m.context_length ?? 0 }));
  return { models: models.sort((a, b) => Number(b.free) - Number(a.free) || a.id.localeCompare(b.id)) };
}

/** Проверка ключа: запрос не тратит токены. */
async function orCheck(key: string): Promise<{ label: string; usage: number | null; limit: number | null }> {
  const res = await fetch('https://openrouter.ai/api/v1/auth/key', { headers: { Authorization: `Bearer ${key}` } });
  if (res.status === 401) throw new Error('OpenRouter не принял ключ.');
  if (!res.ok) throw new Error(`OpenRouter ответил ${res.status}`);
  const j = (await res.json()) as { data?: { label?: string; usage?: number; limit?: number | null } };
  return { label: j.data?.label ?? '', usage: j.data?.usage ?? null, limit: j.data?.limit ?? null };
}

/** Мост к MCP-серверу редактора: ждём задание (long-poll) и отдаём результат. Запросы идут отсюда, чтобы не упираться в CORS страницы. */
async function bridgePoll(port: number, secret: string): Promise<{ job: unknown }> {
  const res = await fetch(`http://127.0.0.1:${port}/poll`, { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(35_000) });
  if (res.status === 401) throw new Error('Мост отклонил секрет. Проверьте его в настройках.');
  if (!res.ok) throw new Error(`Мост ответил ${res.status}`);
  return (await res.json()) as { job: unknown };
}

async function bridgeResult(req: Extract<Req, { op: 'bridge-result' }>): Promise<void> {
  const res = await fetch(`http://127.0.0.1:${req.port}/result`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${req.secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: req.id, ok: req.ok, result: req.result, error: req.error }),
  });
  if (!res.ok) throw new Error(`Мост ответил ${res.status}`);
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'opencode') return;
  port.onMessage.addListener((req: Req) => {
    // Пока идёт долгий ответ модели, пингуем порт: иначе service worker уснёт через 30 секунд.
    const cloudMode = req.op === 'cloud';
    const keepAlive = setInterval(() => port.postMessage({ type: 'ping' }), 10_000);
    const finish = () => clearInterval(keepAlive);
    const fail = (e: unknown) => {
      finish();
      const net = (): string => {
        if (req.op === 'bridge-poll' || req.op === 'bridge-result') return 'Мост MCP недоступен: редактор ещё не запустил сервер (node mcp/server.mjs).';
        if (req.op === 'file' || req.op === 'bytes') return `Не удалось скачать файл с ${new URL(req.url).host}: сервер недоступен или не разрешает доступ расширению. Приложите файл вручную.`;
        return cloudMode || req.op === 'or-models' || req.op === 'or-check' ? 'Не удаётся связаться с облачным помощником. Проверьте интернет.' : 'Не удаётся подключиться к opencode. Запущен ли `opencode serve`?';
      };
      const msg = e instanceof TypeError ? net() : e instanceof Error ? e.message : String(e);
      port.postMessage({ type: 'error', message: msg });
    };
    if (req.op === 'health') {
      health(req.base, req.password).then(() => (finish(), port.postMessage({ type: 'done' })), fail);
    } else if (req.op === 'file') {
      file(req.url).then((r) => (finish(), port.postMessage({ type: 'done', ...r })), fail);
    } else if (req.op === 'or-models') {
      orModels().then((r) => (finish(), port.postMessage({ type: 'done', ...r })), fail);
    } else if (req.op === 'or-check') {
      orCheck(req.key).then((r) => (finish(), port.postMessage({ type: 'done', ...r })), fail);
    } else if (req.op === 'bridge-poll') {
      bridgePoll(req.port, req.secret).then((r) => (finish(), port.postMessage({ type: 'done', ...r })), fail);
    } else if (req.op === 'bridge-result') {
      bridgeResult(req).then(() => (finish(), port.postMessage({ type: 'done' })), fail);
    } else if (req.op === 'bytes') {
      bytes(req.url).then((r) => (finish(), port.postMessage({ type: 'done', ...r })), fail);
    } else if (req.op === 'cloud') {
      cloud(req.provider, req.messages, (text) => port.postMessage({ type: 'delta', text }), { key: req.key, model: req.model }).then((r) => (finish(), port.postMessage({ type: 'done', ...r })), fail);
    } else if (req.op === 'ask') {
      ask(req).then((r) => (finish(), port.postMessage({ type: 'done', ...r })), fail);
    } else {
      fetch(`${clean(req.base)}/session/${req.sessionId}/abort`, { method: 'POST', headers: headers(req.password) }).then(() => (finish(), port.postMessage({ type: 'done' })), fail);
    }
  });
});
