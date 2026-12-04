import { mount, unmount } from 'svelte';
import App from '../app/App.svelte';
import css from '../app/app.css?inline';
import { loadFonts } from '../app/fonts';
import { routeFromPath } from '../lib/state.svelte';
import { loadSettings, onSettingsChange } from '../shared/settings';

const HOST_ID = 'bj-root';
const HIDE_ID = 'bj-hide';
const root = document.documentElement;

let app: ReturnType<typeof mount> | null = null;
let host: HTMLElement | null = null;
let watcher = 0;

/** @property из Tailwind v4 в Shadow DOM не работают, поэтому регистрируем их на уровне документа. */
function hoistProperties(): void {
  const blocks = css.match(/@property\s+--[\w-]+\s*\{[^}]*\}/g);
  if (!blocks || document.getElementById('bj-props')) return;
  const style = document.createElement('style');
  style.id = 'bj-props';
  style.textContent = blocks.join('\n');
  root.append(style);
}

function hideOriginal(on: boolean): void {
  document.getElementById(HIDE_ID)?.remove();
  root.classList.toggle('bj-active', on);
  if (!on) return;
  // Оригинальное приложение продолжает работать (оно же обновляет токен), но не показывается.
  const style = document.createElement('style');
  style.id = HIDE_ID;
  style.textContent = 'html.bj-active body{display:none!important}';
  root.append(style);
}

function activate(): void {
  if (app) return;
  hideOriginal(true);
  hoistProperties();
  loadFonts();

  host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;overflow-y:auto;overflow-x:hidden;';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = css;
  const target = document.createElement('div');
  shadow.append(style, target);
  root.append(host);

  app = mount(App, { target, props: { host } });

  // Если оригинал ушёл на другой раздел или на страницу входа, возвращаем сайту экран.
  watcher = window.setInterval(() => {
    if (!location.pathname.startsWith('/ru/main/')) deactivate();
  }, 700);
}

function deactivate(): void {
  window.clearInterval(watcher);
  if (app) void unmount(app);
  app = null;
  host?.remove();
  host = null;
  hideOriginal(false);
}

/** Классический режим: показываем маленькую кнопку возврата и ждём, пока пользователь вернётся на наш раздел. */
function classicMode(): void {
  const mountPill = () => {
    if (document.getElementById('bj-pill')) return;
    const pill = document.createElement('button');
    pill.id = 'bj-pill';
    pill.type = 'button';
    pill.textContent = '← Новый дизайн';
    pill.style.cssText =
      'position:fixed;right:16px;bottom:16px;z-index:2147483000;min-height:44px;padding:0 18px;border:0;border-radius:16px;background:#5eead4;color:#04201b;font:600 14px system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.35)';
    pill.addEventListener('click', () => {
      sessionStorage.removeItem('bj-classic');
      location.assign('/ru/main/dashboard/page/index');
    });
    document.body.append(pill);
  };
  const tick = window.setInterval(() => {
    if (!document.body) return;
    mountPill();
    if (routeFromPath()) {
      sessionStorage.removeItem('bj-classic');
      location.reload();
    }
    if (!location.pathname.startsWith('/ru/main/')) window.clearInterval(tick);
  }, 600);
}

async function boot(): Promise<void> {
  if (!location.pathname.startsWith('/ru/main/')) return;
  const settings = await loadSettings();

  const decide = (enabled: boolean) => {
    if (enabled && routeFromPath()) activate();
    else deactivate();
  };

  if (!routeFromPath()) {
    if (sessionStorage.getItem('bj-classic') === '1') classicMode();
    return;
  }
  sessionStorage.removeItem('bj-classic');
  decide(settings.enabled);
  onSettingsChange((s) => decide(s.enabled));
}

void boot();
