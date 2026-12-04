# Архитектура

Расширение состоит из четырёх бандлов, которые общаются событиями окна, `chrome.runtime`-портом и локальным HTTP-мостом.

```mermaid
flowchart LR
  subgraph Page["Вкладка journal.top-academy.ru"]
    Orig["Оригинальный Angular<br/>(скрыт, продолжает работать)"]
    Hook["hook.js<br/>MAIN-world"]
    subgraph Content["content.js (изолированный мир)"]
      Shadow["Shadow DOM<br/>Svelte 5 приложение"]
    end
    Orig -- "XHR + Bearer" --> API
    Hook -. "патчит XHR,<br/>событие bj-token" .-> Shadow
  end
  Shadow -- "fetch + токен" --> API[("msapi.top-academy.ru")]
  Shadow <-- "runtime port" --> BG["background.js<br/>service worker"]
  BG -- "SSE" --> AI[("Vireonix / ApiKeyFreeLLM /<br/>Pollinations / OpenRouter")]
  BG -- "fetch" --> OC[("opencode<br/>localhost")]
  BG -- "long-poll" --> Bridge["mcp/server.mjs<br/>127.0.0.1:47831"]
  Bridge <-- "stdio JSON-RPC" --> Editor["Cursor / Claude"]
  BG -- "скачивание файлов" --> Files[("*.twcstorage.ru")]
```

## Слои

### 1. Хук токена: `src/hook/main-world.ts`

Content script живёт в изолированном мире и не видит заголовки, которые ставит страница. Хук выполняется в MAIN-world на `document_start`, патчит `XMLHttpRequest.prototype.open` и `setRequestHeader`, берёт `Authorization: Bearer …` запросов к `msapi.top-academy.ru` и `group_id` из их адресов. Результат уходит событиями `bj-token` и `bj-group`. Токен хранится в памяти; когда оригинал обновляет его, хук пересылает новый.

### 2. Content script: `src/content/index.ts`

- Работает только на `/ru/main/<известный раздел>/…`. На других разделах сайта (сигналы, FAQ, вакансии) приложение не монтируется; показывается кнопка «← Новый дизайн».
- `activate()` создаёт `#bj-root` с Shadow DOM, кладёт туда `app.css` (inline) и монтирует `App.svelte`. Оригинальный `<body>` скрывается правилом `html.bj-active body{display:none!important}`; он остаётся в DOM, потому что обновляет токен и держит шапку (из неё читаются монеты и кристаллы).
- Каждые 700 мс проверяется путь. Если оригинал ушёл на другой раздел, приложение размонтируется.
- Выключатель в popup (`chrome.storage.sync`, ключ `enabled`) срабатывает мгновенно через `onChanged`.

### 3. Приложение: `src/app`, `src/lib`

```
src/app/App.svelte        каркас: Topbar, Dock, страница по маршруту, шторки, FileModal, Toaster
src/app/app.css           ЕДИНСТВЕННЫЙ CSS в Shadow DOM: токены --bj-*, .glass, .paper*
src/lib/state.svelte.ts   настройки, маршрут (nav), роутер на history.pushState
src/lib/nav.ts            пункты навигации и горячие клавиши
src/lib/ui.svelte.ts      открытая шторка, палитра команд, окно файла
src/lib/api.ts            все запросы к msapi.top-academy.ru и типы ответов
src/lib/data.ts           общие ленивые ресурсы (Resource) и страничные хранилища (Paged)
src/lib/session.svelte.ts профиль, монеты и кристаллы, ожидание токена
src/lib/pages/*           десять разделов
src/lib/components/*      карточки, шторки, окно просмотра, настройка помощника
src/lib/components/ui/*   базовые элементы: Button, Card, Chip, Segmented, Tabs, Sheet, State
```

**Роутер.** Адреса такие же, как на сайте: `/ru/main/<раздел>/page/index`. `go()` делает `pushState`, ссылки и перезагрузка работают. `ROUTES` в `state.svelte.ts` перечисляет разделы, которые есть в новом интерфейсе.

**Данные.** `api.ts` отдаёт чистые функции, `data.ts` оборачивает их в `Resource` (состояние загрузки, ошибка, повтор) и кэширует по ключу, чтобы разные страницы не запрашивали одно и то же дважды. Списки заданий идут через `Paged` (`$state.raw`, чтобы не строить глубокие прокси). ДЗ и лабораторные запрашиваются отдельно и склеиваются, у записей есть метка `kind` (`hw` или `lab`); id могут совпадать, поэтому ключ записи `hwKey` = `kind:id`.

**Сдача работы.** `api.submitHomework` повторяет `HomeworkService.saveHomework` оригинала: multipart-форма `id`, `file`, `answerText`, `spentTimeHour`, `spentTimeMin`. XHR нужен ради прогресса загрузки.

**Стили.** Tailwind v4 собирается в `app.css` и целиком вставляется в shadow root как текст. Поэтому стили из `<style>` в `.svelte`-файлах не работают.

### 4. Service worker: `src/background/index.ts`

Один порт `opencode`. Content script открывает порт, шлёт `{op, …}` и получает `delta` (кусок ответа), `done` или `error`. Пока идёт запрос, worker шлёт `ping` раз в 10 секунд, чтобы Chrome не усыпил его.

| `op` | Что делает |
|---|---|
| `health` | проверка сервера opencode |
| `ask` | вопрос в сессию opencode, `delta` на каждый кусок |
| `abort` | прерывание текущего ответа |
| `cloud` | облачный ИИ по SSE; `provider`: `auto` или конкретный сервис; для `openrouter` ещё `key` и `model` |
| `or-models` | каталог моделей OpenRouter (публичный `GET /api/v1/models`) |
| `or-check` | проверка ключа OpenRouter (`GET /api/v1/auth/key`, токены не тратятся) |
| `file` | скачивание файла задания и разбор текста (docx, pdf, pptx) |
| `bytes` | то же, но вернуть байты в base64 для окна просмотра |
| `bridge-poll` | long-poll к мосту MCP |
| `bridge-result` | результат инструмента обратно в мост |

**Облачные сервисы** (`src/lib/providers.ts`) говорят на OpenAI-совместимом протоколе. «Авто» пробует Vireonix, ApiKeyFreeLLM, Pollinations по очереди (одна попытка на сервис). Ручной выбор повторяется до трёх раз. OpenRouter в «Авто» не входит: ему нужен ключ и модель. Ошибки 401, 402, 404, 429 от OpenRouter переводятся в понятные сообщения.

### 5. Помощник

`src/lib/opencode.svelte.ts` хранит режим (`cloud` / `openrouter` / `opencode`), провайдера, адрес и пароль opencode, ключ и модель OpenRouter. Всё это в `chrome.storage.local` под ключом `bj-opencode`. Функция `ask()` ведёт историю по `sessionId` и вызывает `call({op:'cloud', …})` либо `ask` для opencode.

Контекст для модели собирает `assistant-context.ts` (оценки, расписание, долги), условие открытого задания добавляет `HomeworkAssist.svelte`.

**«Готовый файл на выходе»** (`src/lib/agent/`). Это не настоящие tool calls: бесплатные модели их держат плохо. `targets.ts` описывает форматы (docx, ipynb, py, cpp, c, java, cs, js, html, sql, md, txt) и контракт промпта. `deliver.ts` просит вернуть только содержимое в теге `<file>`, `parseDeliverable` вырезает тег, ограждения и вводные фразы, `toNotebook` собирает `.ipynb`, `buildFile` делает `File`. При неудаче запрос повторяется один раз.

### 6. Просмотр файлов: `src/lib/files`, `FileModal`, `FileView`

`detectKind` определяет тип по расширению и по сигнатуре (ссылки журнала часто без расширения). Дальше:

- docx, pptx, xlsx разбираются самописным `office-html.ts` в HTML и рисуются как страница, слайды и листы (стили `.paper*` в `app.css`);
- zip показывается деревом, вложенные файлы открываются тем же `FileView`;
- код и текст идут в CodeMirror 6 (`CodeEditor.svelte`), `.ipynb` по ячейкам, изображения как `<img>`, pdf во встроенном просмотрщике;
- `.rar` не открывается.

Правка: код и текст правятся в CodeMirror, docx правится как Markdown и пересобирается в новый `.docx` (`src/lib/md/docx.ts`).

### 7. План посещаемости: `src/lib/attendance.ts`

Чистые функции без обращения к API. «Был» и «опоздал» считаются посещением, неотмеченные пары игнорируются. Для предмета с `T` уже прошедших и `F` будущих пар и `A` посещённых, при пороге `min` процентов нужно отсидеть `need = ceil(min/100 · (T + F) − A)` будущих пар. Остальные можно пропустить. Настройки порога и горизонта лежат в `localStorage` под `bj-att-plan`.

### 8. Мост MCP: `mcp/server.mjs` + `src/lib/bridge.svelte.ts`

```mermaid
sequenceDiagram
  participant E as Cursor / Claude
  participant S as mcp/server.mjs
  participant B as background.js
  participant C as content.js (вкладка журнала)
  E->>S: tools/call (stdio JSON-RPC)
  S->>S: кладёт команду в очередь
  B->>S: GET /poll (long-poll, секрет)
  S-->>B: команда
  B-->>C: port message
  C->>C: выполняет с токеном журнала
  C->>B: bridge-result
  B->>S: POST /result
  S-->>E: результат
```

Сервер слушает `127.0.0.1`, каждый запрос требует секрет из `~/.bl-journal-mcp.json`, чужие `Origin` отклоняются. Токен журнала с вкладки не уходит. Инструменты: `journal_status`, `list_homework`, `get_homework`, `read_material`, `read_submission`, `download_material`, `submit_homework`, `delete_submission`, `get_schedule`, `get_progress`, `get_attendance_plan`. Сдача и удаление требуют включённого `allowWrite` в настройках расширения. Подробности подключения: [mcp/README.md](../mcp/README.md).

## Сборка

`vite.config.ts` выбирает цель по `TARGET`: `hook`, `content`, `popup`, `background`. Каждая цель даёт один IIFE-файл без общих чанков. `npm run build` запускает все четыре и `scripts/finish.mjs`, который копирует `public/` в `dist/`, рисует иконки без зависимостей и экранирует noncharacters (U+FFFE, U+FFFF, U+FDD0–FDEF) в JS.

## Разрешения

`storage`; хосты: `msapi.top-academy.ru`, `*.top-academy.ru`, `*.twcstorage.ru` (файлы), три бесплатных ИИ-сервиса, `openrouter.ai`, `127.0.0.1` и `localhost` (opencode и мост MCP).

## Известные ограничения

- `.rar` не открывается.
- Редактор CodeMirror, не Monaco (web workers в Shadow DOM).
- Бесплатные облачные сервисы без гарантий доступности и приватности.
- Монеты и кристаллы читаются из шапки оригинала, поэтому оригинал должен оставаться в DOM.
