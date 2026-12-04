# AGENTS.md

Для ИИ-агентов (Claude Code, Cursor, Codex). Здесь то, что нельзя быстро понять из кода. Устройство целиком: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Что это

Расширение Chrome (MV3) для `journal.top-academy.ru`. Оригинальный Angular-интерфейс остаётся в странице, но скрыт. Поверх него Svelte 5 рисует свой интерфейс в Shadow DOM. Данные берутся из того же API (`msapi.top-academy.ru`) с токеном оригинального приложения.

Язык интерфейса и комментариев в коде: русский. Отвечайте пользователю по-русски.

## Команды

```bash
npm install
npm run build        # dist/, очищает его перед сборкой
npm run check        # svelte-check, должен давать 0 ошибок
```

Тестов нет. Проверка: `npm run check`, сборка, затем стенд ниже.

## Как проверить интерфейс без настоящего журнала

В `dev/` лежит стенд: страница-имитация журнала, моки `chrome.*` и вымышленные данные.

```bash
npm run build
python3 dev/serve.py &                 # http://127.0.0.1:4173/ru/main/dashboard/page/index
node scripts/screens.mjs               # обновить docs/screens/*.png
```

- Адрес обязан начинаться с `/ru/main/<раздел>/page/index`, иначе content script ничего не смонтирует.
- Сборка стирает `dist/`, поэтому сервер после каждой сборки перезапускайте.
- Приложение живёт в `document.getElementById('bj-root').shadowRoot`. Для автоматизации ищите элементы там.
- Мок порта `chrome.runtime.connect` находится в `dev/harness.html`. Новая операция фонового скрипта (`op`) без мока в стенде зависнет, добавьте ветку рядом с `or-models`.
- Параметр `?act=tab=Помощник;click=Открыть` выполняет шаги после загрузки (см. конец `dev/harness.html`).
- Живой журнал стенд не заменяет. Данные в нём вымышленные.

## Границы системы

| Мир | Файл | Что делает |
|---|---|---|
| MAIN-world страницы | `src/hook/main-world.ts` | подсматривает Bearer-токен и `group_id` в XHR оригинала, шлёт событием `bj-token` |
| Content script | `src/content/index.ts` + `src/app/App.svelte` | Shadow DOM, Svelte-приложение, свой роутер |
| Service worker | `src/background/index.ts` | всё, что нельзя из страницы из-за CORS: ИИ-сервисы, скачивание файлов, мост MCP |
| Popup | `src/popup/` | выключатель нового дизайна |
| MCP-сервер | `mcp/server.mjs` | отдельный процесс Node для Cursor и Claude |

Токен хранится только в памяти. В `localStorage` и cookie журнала расширение не лезет.

## Правила, которые легко нарушить

1. **Стили компонентов в Shadow DOM.** В shadow root вставляется только `src/app/app.css`. Блок `<style>` внутри `.svelte` туда не попадает. Любой CSS, который нужен в интерфейсе (например, `.paper*` для документов), пишите в `app.css`. Классы Tailwind в разметке работают.
2. **`@property` из Tailwind v4** не действуют в Shadow DOM. `content/index.ts` выносит их в документ (`hoistProperties`).
3. **Сборка из четырёх IIFE-бандлов** (`hook`, `content`, `popup`, `background`), не ES-модули. Один бандл не может импортировать другой. Общий код копируется в каждый.
4. **Noncharacters в бандле.** CodeMirror содержит литерал U+FFFF. Chrome отказывается грузить такой `content.js` («Кодировка отличается от UTF-8»). `scripts/finish.mjs` заменяет их на escape-последовательности. Новые зависимости проверяйте: после сборки `grep -P '[\x{FFFE}\x{FFFF}]' dist/*.js` должен быть пустым.
5. **Запросы к сторонним хостам идут через background.** Из content script они упираются в CORS. Новый хост добавьте в `host_permissions` в `public/manifest.json`.
6. **Производительность списка ДЗ.** Список ДЗ большой (несколько сотен записей). Используйте `$state.raw` для массивов (`paged.svelte.ts`), не создавайте глубокие прокси, не ставьте `backdrop-filter` на каждую строку.
7. **Редактор файлов не Monaco.** Monaco нужны web workers, в Shadow DOM страницы журнала они работают плохо. Используется CodeMirror 6 (`CodeEditor.svelte`).
8. **`.rar` не открывается**, для него нужен распаковщик. Не обещайте этого в тексте интерфейса.
9. **Запись только с разрешения.** Мост MCP может сдавать и удалять работы, но `bridge.allowWrite` по умолчанию выключен. Не обходите эту проверку (`src/lib/bridge.svelte.ts`).
10. **Секреты.** Ключ OpenRouter лежит в `chrome.storage.local` и уходит только на `openrouter.ai` из background. Не логируйте его, не добавляйте в сообщения об ошибках. Секрет моста MCP лежит в `~/.bl-journal-mcp.json`.

## Где что менять

| Задача | Куда |
|---|---|
| Новый раздел | `ROUTES` в `src/lib/state.svelte.ts`, страница в `src/lib/pages/`, пункт в `src/lib/nav.ts`, показ в `App.svelte` |
| Новый запрос к API журнала | `src/lib/api.ts` (метод + тип), ресурс в `src/lib/data.ts` |
| Новая шторка | вариант в `Sheet` (`src/lib/ui.svelte.ts`), компонент, ветка в `App.svelte` |
| Новый ИИ-сервис без ключа | `PROVIDERS` в `src/lib/providers.ts` и `host_permissions` |
| Новая операция фонового скрипта | тип `Req` и ветка в `src/background/index.ts`, ветка в `dev/harness.html` |
| Новый инструмент MCP | `mcp/server.mjs` (описание) и обработчик в `src/lib/bridge.svelte.ts` |
| Новый тип файла в окне просмотра | `src/lib/files/kind.ts`, `FileView.svelte` |
| Новый формат «готового файла» от модели | `src/lib/agent/targets.ts` |
| Тема, цвета, стекло | `src/app/app.css` (переменные `--bj-*`) |

## Стиль

- Svelte 5 runes (`$state`, `$derived`, `$effect`, `$props`). Не используйте `export let` и `$:`.
- Tailwind v4, свои токены в `app.css`. Минимальная цель нажатия 44 px. Анимации только `transform` и `opacity`, 150–300 мс, `ease-out`; уважайте `prefers-reduced-motion` (`motionOn()`).
- Тексты интерфейса: короткие, без рекламных оборотов и без пустых утверждений. Заголовки называют содержимое. Не придумывайте факты о возможностях, которых нет в коде.
- Комментарии объясняют причину («почему»), по-русски.

## Что не проверено вживую

Стенд использует вымышленные данные. Без настоящего журнала не проверены: скачивание файлов из хранилища, отображение PDF под CSP сайта, сдача работы на сервер, работа моста MCP внутри настоящих Cursor и Claude, ответы настоящих моделей. Если правите эти места, скажите пользователю, что проверили только на стенде.
