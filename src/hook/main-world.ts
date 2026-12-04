// Работает в MAIN-мире страницы. Оригинальное Angular-приложение само ходит в API и ставит
// заголовок Authorization; мы только пересылаем свежий Bearer-токен нашему content script.
// Токен живёт в памяти, ни в какое хранилище не пишется. Хранилище приложения мы не читаем.

const API_HOST = 'msapi.top-academy.ru';
const EVENT = 'bj-token';

let latest = '';

function publish(token: string): void {
  if (!token || token === latest) return;
  latest = token;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: token }));
}

function fromHeader(value: unknown): string {
  const text = String(value ?? '');
  return text.startsWith('Bearer ') ? text.slice(7) : '';
}

type BjXhr = XMLHttpRequest & { __bjApi?: boolean };

let latestGroup = '';

// Приложение подставляет id текущей группы в запросы (group_id=84): подсматриваем его оттуда же.
function publishGroup(url: string): void {
  const id = /[?&]group_id=(\d+)/.exec(url)?.[1];
  if (!id || id === latestGroup) return;
  latestGroup = id;
  window.dispatchEvent(new CustomEvent('bj-group', { detail: id }));
}

const nativeOpen = XMLHttpRequest.prototype.open;
XMLHttpRequest.prototype.open = function (this: BjXhr, method: string, url: string | URL, ...rest: unknown[]) {
  this.__bjApi = String(url).includes(API_HOST);
  if (this.__bjApi) publishGroup(String(url));
  return (nativeOpen as (...a: unknown[]) => void).call(this, method, url, ...rest);
} as typeof XMLHttpRequest.prototype.open;

const nativeSetHeader = XMLHttpRequest.prototype.setRequestHeader;
XMLHttpRequest.prototype.setRequestHeader = function (this: BjXhr, name: string, value: string) {
  if (this.__bjApi && name.toLowerCase() === 'authorization') publish(fromHeader(value));
  return nativeSetHeader.call(this, name, value);
};

const nativeFetch = window.fetch;
window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
  try {
    const url = input instanceof Request ? input.url : String(input);
    if (url.includes(API_HOST)) {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      publish(fromHeader(headers.get('authorization')));
    }
  } catch {
    /* хук не должен ломать запросы приложения */
  }
  return nativeFetch.call(window, input, init);
};

// Content script мог стартовать позже первого запроса: даём ему способ переспросить.
window.addEventListener('bj-token-request', () => {
  if (latest) window.dispatchEvent(new CustomEvent(EVENT, { detail: latest }));
  if (latestGroup) window.dispatchEvent(new CustomEvent('bj-group', { detail: latestGroup }));
});
export {};
