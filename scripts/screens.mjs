// Снимает скриншоты для docs/screens через headless Chrome и стенд dev/serve.py (вымышленные данные).
// Запуск: python3 dev/serve.py &  затем  node scripts/screens.mjs [имя ...]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = fileURLToPath(new URL('../docs/screens/', import.meta.url));
const PORT = 9333;

// act: шаги через «;». tab=текст нажимает вкладку, click=регэксп нажимает кнопку или ссылку.
const SHOTS = [
  { name: 'dashboard', path: 'dashboard' },
  { name: 'schedule', path: 'schedule' },
  { name: 'homework', path: 'homework' },
  { name: 'homework-detail', path: 'homework', act: 'click=Реализовать CRUD', h: 1000 },
  { name: 'viewer', path: 'homework', act: 'click=Реализовать CRUD;click=Открыть', h: 1000 },
  { name: 'progress-attendance', path: 'progress', act: 'tab=Посещаемость', h: 1000 },
  { name: 'assistant-settings', path: 'settings', act: 'tab=Помощник;tab=OpenRouter', h: 1000 },
  { name: 'mobile', path: 'dashboard', w: 390, h: 844, dpr: 2, mobile: true },
];

const only = process.argv.slice(2);
const shots = only.length ? SHOTS.filter((s) => only.includes(s.name)) : SHOTS;
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/bj-shots-profile', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let tabs;
for (let i = 0; i < 40 && !tabs?.length; i++) {
  try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { await sleep(250); }
}
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); pending.get(d.id)?.(d); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalIn = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value;

for (const s of shots) {
  await send('Emulation.setDeviceMetricsOverride', { width: s.w ?? 1440, height: s.h ?? 900, deviceScaleFactor: s.dpr ?? 1, mobile: !!s.mobile });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await send('Page.navigate', { url: `http://127.0.0.1:4173/ru/main/${s.path}/page/index?act=${encodeURIComponent(s.act ?? '')}` });
  for (let i = 0; i < 60; i++) { await sleep(500); if ((await evalIn('document.title')) === 'ready') break; } // стенд ставит title=ready, когда шаги выполнены
  await sleep(1200);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}${s.name}.png`, Buffer.from(shot.result.data, 'base64'));
  console.log('ok', s.name);
}
ws.close();
proc.kill();
