/** Маленький загрузчик данных: реактивные loading/data/error и ручной reload. */
export class Resource<T> {
  data = $state<T | undefined>(undefined);
  error = $state<Error | undefined>(undefined);
  loading = $state(true);
  #run: () => Promise<T>;
  #seq = 0;

  constructor(run: () => Promise<T>) {
    this.#run = run;
    void this.reload();
  }

  async reload(): Promise<void> {
    const seq = ++this.#seq;
    this.loading = true;
    this.error = undefined;
    try {
      const value = await this.#run();
      if (seq === this.#seq) this.data = value;
    } catch (e) {
      if (seq === this.#seq) this.error = e instanceof Error ? e : new Error(String(e));
    } finally {
      if (seq === this.#seq) this.loading = false;
    }
  }
}
