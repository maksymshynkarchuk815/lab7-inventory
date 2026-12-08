# Сервіс інвентаризації (ЛР № 7)

Облік речей (ноутбуки, проєктори, меблі): реєстрація через веб-форму з фото, перегляд,
зміна, заміна фото, видалення і пошук. Express.js 5 + PostgreSQL 17 у Docker,
фото зберігаються файлами в томі `photos`.

## Запуск з нуля

Потрібен лише [Docker Desktop](https://www.docker.com/products/docker-desktop/).

1. Клонувати репозиторій і перейти в теку:
   ```
   git clone <адреса репозиторію>
   cd lab7-inventory
   ```
2. Створити `.env` з `.env.sample` і задати свій пароль у `DB_PASSWORD`:
   ```
   copy .env.sample .env          (Windows)
   cp .env.sample .env            (Linux / macOS)
   ```
3. Запустити сервер і базу:
   ```
   docker compose up --build
   ```
4. Відкрити:
   - форма реєстрації: http://localhost:8080/RegisterForm.html
   - форма пошуку: http://localhost:8080/SearchForm.html
   - документація Swagger UI: http://localhost:8080/docs

Зупинка: `docker compose down` (речі й фото зберігаються в томах `db-data` і `photos`).
Повне очищення: `docker compose down --volumes`.

Після зміни залежностей у `package.json`: `docker compose up --build --renew-anon-volumes`
(інакше лишиться старий том `node_modules`).

### Аргументи командного рядка

| Параметр | Опис |
|---|---|
| `-h, --host <address>` | адреса сервера (у контейнері `0.0.0.0`) |
| `-p, --port <number>` | порт сервера |
| `-c, --cache <path>` | директорія для файлів фото (створюється, якщо її немає) |

Усі три обов'язкові. У контейнері їх передає `compose.yaml` зі значень `.env`
(`SERVER_HOST`, `SERVER_PORT`, `PHOTO_DIR`).

## Розробка

- **Автоматичний перезапуск**: сервер у контейнері працює через `nodemon`; зміна будь-якого
  `.js`, `.json`, `.yaml` чи `.html` файлу на диску перезапускає його без перезбирання образу.
- **Відлагодження**: інспектор Node.js слухає порт `9229` (лише `127.0.0.1`). У Chrome відкрити
  `chrome://inspect` → *Configure…* → додати `localhost:9229` → *inspect*.
- **Postman**: імпортувати `collection.json`. У *Settings → General → Working directory*
  вказати теку `postman` цього репозиторію (звідти беруться файли для завантаження).
  Для перевірки коду 413 створити файл більше за 5 МБ:
  ```
  fsutil file createnew postman\too-big.bin 6000000      (Windows)
  head -c 6000000 /dev/zero > postman/too-big.bin         (Linux / macOS)
  ```

## Таблиця API

Ресурс — **річ** (`/inventory/{id}`); **фото** — її підресурс (`/inventory/{id}/photo`).
`{id}` — додатне ціле число, яке призначає сервер.

| Дія | Метод і шлях | Тіло запиту (Content-Type) | Успіх | Помилки |
|---|---|---|---|---|
| Форма реєстрації | `GET /RegisterForm.html` | — | 200 `text/html` | 405 |
| Форма пошуку | `GET /SearchForm.html` | — | 200 `text/html` | 405 |
| Зареєструвати річ | `POST /register` | `multipart/form-data`: `inventory_name` (string, обов'язк., ≤ 100), `description` (string, ≤ 2000), `photo` (файл, необов'язк.) | 201 + `Location: /inventory/{id}`; `application/json` (Item) або `text/html` для браузера | 400, 405, 413, 415 |
| Знайти річ | `GET /search?id={id}&includePhoto=on` | — (рядок запиту: `id` обов'язк., `includePhoto` необов'язк.) | 200 `application/json` (Item; `photoUrl` лише з `includePhoto`) або `text/html` | 400, 404, 405 |
| Усі речі | `GET /inventory` | — | 200 `application/json` (масив Item) | 405 |
| Одна річ | `GET /inventory/{id}` | — | 200 `application/json` (Item) | 404, 405 |
| Змінити назву / опис | `PATCH /inventory/{id}` | `application/json` або `application/x-www-form-urlencoded`: `name` (string), `description` (string) — хоча б одне | 200 `application/json` (Item) | 400, 404, 415 |
| Видалити річ | `DELETE /inventory/{id}` | — | 204, без тіла | 404 |
| Отримати фото | `GET /inventory/{id}/photo` | — | 200 `image/jpeg`, `image/png`, `image/gif` або `image/webp`, `Content-Disposition: inline` | 404, 405 |
| Замінити фото | `PUT /inventory/{id}/photo` | `multipart/form-data`: `photo` (файл, обов'язк.) | 200 `application/json` (Item) | 400, 404, 413, 415 |
| Документація | `GET /docs` | — | 200 `text/html` (Swagger UI) | — |

**Item** (відповідь про річ):

| Поле | Тип | Хто формує |
|---|---|---|
| `id` | integer | сервер |
| `name` | string, ≤ 100 | клієнт (обов'язкове) |
| `description` | string, ≤ 2000 | клієнт (порожній рядок — без опису) |
| `photoUrl` | string або `null` | сервер: `/inventory/{id}/photo`, `null` — фото ще немає |
| `createdAt` | string (date-time) | сервер |

**Помилки** мають однакову структуру для всіх операцій: `{"error": "NOT_FOUND", "message": "…"}`,
де `error` — машинний код, `message` — пояснення для людини. Для `/register` і `/search`
браузер (`Accept: text/html`) отримує ту саму помилку як HTML-сторінку.

| Код | Коли |
|---|---|
| 400 | немає назви; файл не є зображенням; файл не в полі `photo`; зайві чи порожні поля в PATCH; некоректний JSON; `id` у пошуку не ціле число |
| 404 | речі з таким `id` немає; у речі ще немає фото; шлях не існує взагалі |
| 405 | шлях існує, але метод не підтримується; заголовок `Allow` перелічує дозволені методи |
| 413 | фото більше за 5 МБ |
| 415 | тіло не в тому форматі (наприклад, JSON замість `multipart/form-data`) |
| 500 / 503 | непередбачена помилка сервера / база недоступна |

Фото приймаються у форматах JPEG, PNG, GIF і WebP; тип визначається за першими байтами файлу,
а не за розширенням чи `Content-Type` від клієнта. Після заміни або видалення речі старий
файл фото видаляється з диска.

## Структура

```
server.js            аргументи commander, middleware, Swagger UI, обробка помилок, запуск
db.js                підключення до PostgreSQL (pg-promise)
routes/forms.js      форми, POST /register, GET /search
routes/inventory.js  /inventory, /inventory/{id}, /inventory/{id}/photo
lib/items.js         запити до таблиці inventory
lib/photos.js        multer, перевірка зображення, збереження й видалення файлів
lib/validation.js    перевірка ID, назви, опису, тіла PATCH, Content-Type
lib/errors.js        ApiError і відповідь 405 з Allow
lib/html.js          HTML-сторінки результату
public/              RegisterForm.html, SearchForm.html
openapi.yaml         документація для Swagger UI
initdb.sql           створення таблиці inventory
Dockerfile, compose.yaml, .env.sample
collection.json      колекція Postman; postman/ — файли для тестів
```
