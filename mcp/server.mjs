#!/usr/bin/env node
// MCP-сервер для Cursor, Claude Code и Claude Desktop. Без зависимостей, нужен только Node 18+.
//
// Схема: редактор запускает этот процесс (stdio) → процесс держит локальный мост на 127.0.0.1 →
// расширение в открытой вкладке журнала опрашивает мост и выполняет команды со своей сессией.
// Токен журнала наружу не выходит: он остаётся в расширении, сюда приходят только результаты.

import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createServer, request as httpRequest } from 'node:http';
import { fileURLToPath } from 'node:url';

const CONFIG = join(homedir(), '.bl-journal-mcp.json');
const log = (...a) => process.stderr.write(`[bl-journal-mcp] ${a.join(' ')}\n`);

function loadConfig() {
  let cfg = {};
  try {
    cfg = JSON.parse(readFileSync(CONFIG, 'utf8'));
  } catch {
    /* первый запуск */
  }
  if (!cfg.secret) {
    cfg = { secret: randomBytes(24).toString('hex'), port: 47831, ...cfg };
    writeFileSync(CONFIG, JSON.stringify(cfg, null, 2));
    try {
      chmodSync(CONFIG, 0o600);
    } catch {
      /* Windows */
    }
  }
  if (process.env.BJ_MCP_PORT) cfg.port = Number(process.env.BJ_MCP_PORT);
  return cfg;
}
const cfg = loadConfig();
const SELF = resolve(fileURLToPath(import.meta.url));

if (process.argv.includes('--info')) {
  const cmd = JSON.stringify({ command: 'node', args: [SELF] }, null, 2);
  console.log(`Секрет моста: ${cfg.secret}\nПорт: ${cfg.port}\nФайл настроек: ${CONFIG}\n`);
  console.log(`Cursor (~/.cursor/mcp.json или .cursor/mcp.json в проекте):\n{ "mcpServers": { "bl-journal": ${cmd.replace(/\n/g, '\n  ')} } }\n`);
  console.log(`Claude Code:\nclaude mcp add bl-journal -- node ${SELF}\n`);
  console.log('Секрет и порт вставьте в расширении: Профиль → Помощник → «Редактор (MCP)».');
  process.exit(0);
}

// ---------------------------------------------------------------- мост к расширению

const queue = []; // задания, которые ещё никто не забрал
const waiting = []; // открытые long-poll запросы расширения
const pending = new Map(); // id → { resolve, reject, timer }
let lastPoll = 0;
let seq = 0;

function dispatch() {
  while (queue.length && waiting.length) {
    const res = waiting.shift();
    if (res.writableEnded) continue;
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ job: queue.shift() }));
  }
}

async function callExtension(tool, args, timeoutMs = 90_000) {
  // Даём расширению несколько секунд, чтобы подключиться (вкладку могли только что открыть).
  for (let i = 0; i < 16 && Date.now() - lastPoll > 40_000; i++) await new Promise((r) => setTimeout(r, 500));
  if (Date.now() - lastPoll > 40_000) {
    throw new Error('Расширение не подключено. Откройте journal.top-academy.ru с включённым расширением и включите «Редактор (MCP)» в Профиле → Помощник, указав секрет и порт.');
  }
  const id = String(++seq);
  return new Promise((resolveJob, rejectJob) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      rejectJob(new Error(`Расширение не ответило за ${timeoutMs / 1000} с.`));
    }, timeoutMs);
    pending.set(id, { resolve: resolveJob, reject: rejectJob, timer });
    queue.push({ id, tool, args });
    dispatch();
  });
}

const authorized = (req) => {
  const origin = req.headers.origin;
  // Страницы сайтов сюда не ходят. BJ_MCP_ALLOW_ORIGIN нужен только для отладки на локальном стенде.
  if (origin && !origin.startsWith('chrome-extension://') && origin !== process.env.BJ_MCP_ALLOW_ORIGIN) return false;
  return req.headers.authorization === `Bearer ${cfg.secret}`;
};

function readBody(req) {
  return new Promise((res, rej) => {
    const parts = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 60_000_000) return rej(new Error('Слишком большой запрос'));
      parts.push(c);
    });
    req.on('end', () => res(Buffer.concat(parts).toString('utf8')));
    req.on('error', rej);
  });
}

const bridge = createServer(async (req, res) => {
  const cors = { 'Access-Control-Allow-Origin': req.headers.origin ?? '', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
  // Заголовки CORS ставим сразу: ответ на long-poll может уйти позже из очереди заданий.
  for (const [k, v] of Object.entries(cors)) res.setHeader(k, v);
  const send = (code, body) => res.writeHead(code, { 'Content-Type': 'application/json', ...cors }).end(JSON.stringify(body));
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  if (!authorized(req)) return send(401, { error: 'Неверный секрет' });
  const url = new URL(req.url ?? '/', 'http://x');
  try {
    if (req.method === 'GET' && url.pathname === '/health') return send(200, { ok: true, extension: Date.now() - lastPoll < 40_000 });
    if (req.method === 'GET' && url.pathname === '/poll') {
      lastPoll = Date.now();
      if (queue.length) return send(200, { job: queue.shift() });
      waiting.push(res);
      const t = setTimeout(() => {
        const i = waiting.indexOf(res);
        if (i >= 0) waiting.splice(i, 1);
        if (!res.writableEnded) send(200, { job: null });
      }, 25_000);
      res.on('close', () => clearTimeout(t));
      return;
    }
    if (req.method === 'POST' && url.pathname === '/result') {
      const { id, ok, result, error } = JSON.parse(await readBody(req));
      const p = pending.get(String(id));
      if (p) {
        clearTimeout(p.timer);
        pending.delete(String(id));
        ok ? p.resolve(result) : p.reject(new Error(error || 'Ошибка расширения'));
      }
      return send(200, { ok: true });
    }
    if (req.method === 'POST' && url.pathname === '/rpc') {
      // Вызов от второго процесса MCP (например, Cursor и Claude запущены одновременно).
      const { tool, args } = JSON.parse(await readBody(req));
      try {
        return send(200, { ok: true, result: await callExtension(tool, args) });
      } catch (e) {
        return send(200, { ok: false, error: e.message });
      }
    }
    send(404, { error: 'Не найдено' });
  } catch (e) {
    send(500, { error: e.message });
  }
});

let owner = false;
function bind() {
  return new Promise((resolveBind) => {
    bridge.once('error', (e) => {
      if (e.code !== 'EADDRINUSE') log('мост не запустился:', e.message);
      owner = false;
      resolveBind(false);
    });
    bridge.listen(cfg.port, '127.0.0.1', () => {
      owner = true;
      resolveBind(true);
    });
  });
}

function remoteCall(tool, args) {
  return new Promise((resolveCall, rejectCall) => {
    const body = JSON.stringify({ tool, args });
    const req = httpRequest({ host: '127.0.0.1', port: cfg.port, path: '/rpc', method: 'POST', headers: { Authorization: `Bearer ${cfg.secret}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => {
        try {
          const j = JSON.parse(Buffer.concat(parts).toString('utf8'));
          j.ok ? resolveCall(j.result) : rejectCall(new Error(j.error));
        } catch (e) {
          rejectCall(e);
        }
      });
    });
    req.on('error', rejectCall);
    req.setTimeout(100_000, () => req.destroy(new Error('Мост не ответил')));
    req.end(body);
  });
}

async function run(tool, args) {
  if (owner) return callExtension(tool, args);
  try {
    return await remoteCall(tool, args);
  } catch (e) {
    // Хозяин моста мог закрыться: пробуем стать им сами.
    if (e.code === 'ECONNREFUSED' && (await bind())) return callExtension(tool, args);
    throw e;
  }
}

// ---------------------------------------------------------------- инструменты

const STATUS = { type: 'string', enum: ['active', 'review', 'done', 'all'], description: 'active: к сдаче и просроченные, review: на проверке, done: оценённые, all: все' };
const KIND = { type: 'string', enum: ['hw', 'lab'], description: 'hw — домашнее задание, lab — лабораторная (по умолчанию hw)' };

const TOOLS = [
  { name: 'journal_status', description: 'Состояние подключения и данные студента (имя, группа).', inputSchema: { type: 'object', properties: {} } },
  {
    name: 'list_homework',
    description: 'Список заданий (ДЗ и лабораторные) с фильтрами. Возвращает id, тип, тему, предмет, преподавателя, срок, статус, оценку.',
    inputSchema: { type: 'object', properties: { status: STATUS, query: { type: 'string', description: 'Поиск по названию, предмету, преподавателю, сроку' }, kind: { type: 'string', enum: ['all', 'hw', 'lab'] }, limit: { type: 'number', description: 'Сколько вернуть (по умолчанию 30)' } } },
  },
  {
    name: 'get_homework',
    description: 'Полные данные задания: условие, срок, файл материалов, сданная работа студента, комментарий преподавателя.',
    inputSchema: { type: 'object', properties: { id: { type: 'number' }, kind: KIND }, required: ['id'] },
  },
  {
    name: 'read_material',
    description: 'Читает файл материалов задания (docx, pptx, xlsx, pdf, текст, код) и возвращает его текст. Для скачивания самого файла используйте download_material.',
    inputSchema: { type: 'object', properties: { id: { type: 'number' }, kind: KIND }, required: ['id'] },
  },
  {
    name: 'read_submission',
    description: 'Читает уже сданную студентом работу (файл) и возвращает текст.',
    inputSchema: { type: 'object', properties: { id: { type: 'number' }, kind: KIND }, required: ['id'] },
  },
  {
    name: 'download_material',
    description: 'Скачивает файл материалов задания на диск и возвращает путь. Так редактор получает исходный файл целиком (архивы, картинки, проекты).',
    inputSchema: { type: 'object', properties: { id: { type: 'number' }, kind: KIND, dir: { type: 'string', description: 'Папка (по умолчанию ./journal-downloads)' } }, required: ['id'] },
  },
  {
    name: 'submit_homework',
    description: 'Сдаёт работу: прикладывает локальный файл и/или текст ответа. Необходимо разрешение «Разрешить сдачу работ» в расширении. Действие необратимо до удаления сданной работы.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'number' }, kind: KIND, file_path: { type: 'string', description: 'Путь к файлу работы на диске' }, answer: { type: 'string', description: 'Текстовый комментарий к работе' }, hours: { type: 'number' }, minutes: { type: 'number' } },
      required: ['id'],
    },
  },
  { name: 'delete_submission', description: 'Удаляет сданную работу, чтобы сдать заново. Нужно разрешение на запись в расширении.', inputSchema: { type: 'object', properties: { id: { type: 'number' }, kind: KIND }, required: ['id'] } },
  { name: 'get_schedule', description: 'Расписание занятий на ближайшие дни.', inputSchema: { type: 'object', properties: { days: { type: 'number', description: 'Сколько дней вперёд (по умолчанию 7)' }, from: { type: 'string', description: 'Дата начала YYYY-MM-DD (по умолчанию сегодня)' } } } },
  { name: 'get_progress', description: 'Успеваемость: средний балл и посещаемость по предметам и месяцам, последние оценки, экзамены.', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_attendance_plan', description: 'Сколько пар можно пропустить за период, чтобы по каждому предмету посещаемость осталась не ниже порога.', inputSchema: { type: 'object', properties: { min: { type: 'number', description: 'Порог в процентах (по умолчанию 75)' }, days: { type: 'number', description: 'Горизонт в днях (по умолчанию 30)' } } } },
];

const text = (value) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] });

async function download(url, dir) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Файл не скачался: ответ ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const cd = res.headers.get('content-disposition') ?? '';
  const fromCd = /filename\*=utf-8''([^;]+)/i.exec(cd)?.[1] ?? /filename="?([^";]+)"?/i.exec(cd)?.[1];
  let name = fromCd ?? basename(new URL(res.url || url).pathname) ?? 'file';
  try {
    name = decodeURIComponent(name);
  } catch {
    /* оставляем как есть */
  }
  name = name.replace(/[\\/:*?"<>|]+/g, '_') || 'file';
  mkdirSync(dir, { recursive: true });
  const path = join(dir, name);
  writeFileSync(path, buf);
  return { path, bytes: buf.length };
}

async function callTool(name, args = {}) {
  switch (name) {
    case 'download_material': {
      const hw = await run('get_homework', { id: args.id, kind: args.kind });
      if (!hw.material_url) throw new Error('У этого задания нет файла материалов.');
      const saved = await download(hw.material_url, resolve(args.dir ?? 'journal-downloads'));
      return text({ saved_to: saved.path, bytes: saved.bytes, theme: hw.theme });
    }
    case 'submit_homework': {
      let file;
      if (args.file_path) {
        const p = resolve(args.file_path);
        if (!existsSync(p)) throw new Error(`Файл не найден: ${p}`);
        const data = readFileSync(p);
        if (data.length > 20_000_000) throw new Error('Файл больше 20 МБ.');
        file = { name: basename(p), base64: data.toString('base64') };
      }
      return text(await run('submit_homework', { id: args.id, kind: args.kind, file, answer: args.answer ?? '', hours: args.hours ?? 0, minutes: args.minutes ?? 0 }));
    }
    case 'journal_status':
    case 'list_homework':
    case 'get_homework':
    case 'read_material':
    case 'read_submission':
    case 'delete_submission':
    case 'get_schedule':
    case 'get_progress':
    case 'get_attendance_plan':
      return text(await run(name, args));
    default:
      throw new Error(`Неизвестный инструмент: ${name}`);
  }
}

// ---------------------------------------------------------------- MCP по stdio (JSON-RPC, строка на сообщение)

const out = (msg) => process.stdout.write(`${JSON.stringify(msg)}\n`);

async function handle(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') {
    return out({ jsonrpc: '2.0', id, result: { protocolVersion: params?.protocolVersion ?? '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'bl-journal', version: '0.1.0' } } });
  }
  if (method === 'ping') return out({ jsonrpc: '2.0', id, result: {} });
  if (method === 'tools/list') return out({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  if (method === 'tools/call') {
    try {
      out({ jsonrpc: '2.0', id, result: await callTool(params?.name, params?.arguments) });
    } catch (e) {
      out({ jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: e.message }] } });
    }
    return;
  }
  if (id !== undefined) out({ jsonrpc: '2.0', id, error: { code: -32601, message: `Метод не поддерживается: ${method}` } });
}

await bind();
log(owner ? `мост на 127.0.0.1:${cfg.port}` : `мост уже запущен другим процессом (порт ${cfg.port}), работаем через него`);

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    try {
      void handle(JSON.parse(line));
    } catch (e) {
      log('не разобрал сообщение:', e.message);
    }
  }
});
process.stdin.on('end', () => process.exit(0));
