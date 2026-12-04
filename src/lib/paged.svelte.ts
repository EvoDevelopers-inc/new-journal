/** Постраничный список с догрузкой. Останавливается на пустой странице или когда новых элементов нет. */
export class Paged<T> {
  items = $state.raw<T[]>([]);
  loading = $state(false);
  done = $state(false);
  error = $state<Error | undefined>(undefined);
  #page = 0;
  #seen = new Set<string | number>();
  #fetch: (page: number) => Promise<T[]>;
  #key: (item: T) => string | number;

  constructor(fetch: (page: number) => Promise<T[]>, key: (item: T) => string | number) {
    this.#fetch = fetch;
    this.#key = key;
  }

  /** Первая загрузка: ничего не делаем, если уже есть данные. */
  async init(): Promise<void> {
    if (this.#page === 0) await this.next();
  }

  async next(): Promise<void> {
    if (this.loading || this.done) return;
    this.loading = true;
    this.error = undefined;
    try {
      const rows = await this.#fetch(this.#page + 1);
      this.#page += 1;
      const fresh = rows.filter((r) => !this.#seen.has(this.#key(r)));
      for (const r of fresh) this.#seen.add(this.#key(r));
      this.items = [...this.items, ...fresh];
      if (!fresh.length) this.done = true;
    } catch (e) {
      this.error = e instanceof Error ? e : new Error(String(e));
    } finally {
      this.loading = false;
    }
  }

  #all: Promise<void> | null = null;

  /** Подгружает все страницы подряд (для поиска и фильтров по всему списку). Повторный вызов ждёт тот же проход. */
  all(maxPages = 80): Promise<void> {
    if (this.done) return Promise.resolve();
    this.#all ??= (async () => {
      try {
        while (!this.done && this.#page < maxPages && !this.error) {
          if (this.loading) await new Promise((r) => setTimeout(r, 60));
          else await this.next();
        }
      } finally {
        this.#all = null;
      }
    })();
    return this.#all;
  }

  /** Сброс и повторная загрузка первой страницы (после сдачи работы). */
  async reset(): Promise<void> {
    this.#page = 0;
    this.#all = null;
    this.#seen.clear();
    this.items = [];
    this.done = false;
    this.loading = false;
    await this.next();
  }

  /** Убирает элемент из списка сразу, не дожидаясь сервера. */
  remove(key: string | number): void {
    this.items = this.items.filter((i) => this.#key(i) !== key);
  }
}
