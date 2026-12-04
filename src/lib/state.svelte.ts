import { DEFAULTS, loadSettings, onSettingsChange, type Settings } from '../shared/settings';

export type Route =
  | 'dashboard'
  | 'schedule'
  | 'progress'
  | 'homework'
  | 'library'
  | 'news'
  | 'rewards'
  | 'feedback'
  | 'payment'
  | 'settings';

/** Сегмент в URL оригинала для каждого раздела: так ссылки и перезагрузка продолжают работать. */
export const ROUTES: readonly Route[] = ['dashboard', 'schedule', 'progress', 'homework', 'library', 'news', 'rewards', 'feedback', 'payment', 'settings'];

export function routeFromPath(path = location.pathname): Route | null {
  const seg = /^\/ru\/main\/([^/]+)\//.exec(path)?.[1];
  return ROUTES.find((r) => r === seg) ?? null;
}

export const settings = $state<Settings>({ ...DEFAULTS });

export const nav = $state<{ route: Route }>({ route: routeFromPath() ?? 'dashboard' });

export function go(route: Route): void {
  if (nav.route === route) return;
  history.pushState(null, '', `/ru/main/${route}/page/index`);
  nav.route = route;
  document.getElementById('bj-root')?.scrollTo({ top: 0 });
}

/** Для разделов, которых в новом интерфейсе нет (сигналы, FAQ, вакансии и т.д.). */
export function openClassic(segment: string): void {
  sessionStorage.setItem('bj-classic', '1');
  location.assign(`/ru/main/${segment}/page/index`);
}

window.addEventListener('popstate', () => {
  const next = routeFromPath();
  if (next) nav.route = next;
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const dark = window.matchMedia('(prefers-color-scheme: dark)');

export const env = $state({ reducedMotion: reduced.matches, systemDark: dark.matches });
reduced.addEventListener('change', () => (env.reducedMotion = reduced.matches));
dark.addEventListener('change', () => (env.systemDark = dark.matches));

export const motionOn = () => settings.motion && !env.reducedMotion;
export const resolvedTheme = () => (settings.theme === 'auto' ? (env.systemDark ? 'dark' : 'light') : settings.theme);

function assign(next: Settings): void {
  Object.assign(settings, next);
}

void loadSettings().then(assign);
onSettingsChange(assign);
