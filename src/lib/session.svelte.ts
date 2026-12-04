import { data } from './data';

// Профиль приходит из /settings/user-info. Монеты и кристаллы пока берём из шапки
// оригинального приложения: подписи типов баллов в user-info не указаны.
const user = data.user();

const scraped = $state<{ coins: number | null; gems: number | null }>({ coins: null, gems: null });
const num = (s: string | undefined) => (s && /^\d+$/.test(s.trim()) ? Number(s.trim()) : null);

function scrape(): boolean {
  const counts = [...document.querySelectorAll('.top-panel__coins .wrap-counts > .count-item > .count-item')].map((el) => num(el.textContent ?? ''));
  scraped.coins = counts[0] ?? null;
  scraped.gems = counts[1] ?? null;
  return scraped.coins !== null;
}

export const session = {
  get name() {
    return user.data?.full_name ?? '';
  },
  get group() {
    return user.data?.group_name ?? '';
  },
  get stream() {
    return user.data?.stream_name ?? '';
  },
  get avatar() {
    return user.data?.photo ?? '';
  },
  get level() {
    return user.data?.level ?? null;
  },
  get debtor() {
    return user.data?.visibility.is_debtor ?? false;
  },
  get coins() {
    return scraped.coins;
  },
  get gems() {
    return scraped.gems;
  },
};

export function watchSession(): void {
  if (scrape()) return;
  let tries = 0;
  const timer = window.setInterval(() => {
    if (scrape() || ++tries > 60) window.clearInterval(timer);
  }, 500);
}
