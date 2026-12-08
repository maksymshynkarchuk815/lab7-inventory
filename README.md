# Сервіс інвентаризації (ЛР № 7)

Облік речей (ноутбуки, проєктори, меблі): реєстрація через веб-форму з фото, перегляд,
зміна, заміна фото, видалення і пошук. Express.js 5 + PostgreSQL 17 у Docker,
фото зберігаються файлами в томі `photos`.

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
