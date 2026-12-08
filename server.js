// Сервіс інвентаризації: Express 5 + PostgreSQL + фото на диску
require('dotenv').config({ quiet: true }); // .env → process.env (у Docker змінні дає env_file)

const fs = require('fs');
const path = require('path');
const { Command } = require('commander');
const express = require('express');
const db = require('./db');
const { ApiError } = require('./lib/errors');

// ── 1. Аргументи командного рядка ──
const program = new Command();
program
  .name('inventory')
  .description('Сервіс інвентаризації')
  .helpOption('--help', 'показати довідку')             // -h звільняємо для --host
  .requiredOption('-h, --host <address>', 'адреса сервера')
  .requiredOption('-p, --port <number>', 'порт сервера')
  .requiredOption('-c, --cache <path>', 'директорія для файлів фото');
program.parse();
const options = program.opts();

const port = Number(options.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`Порт має бути цілим числом від 1 до 65535, отримано «${options.port}»`);
  process.exit(1);
}

// Директорію для фото створюємо, якщо її ще немає
const photoDir = path.resolve(options.cache);
fs.mkdirSync(photoDir, { recursive: true });

// ── 2. Застосунок і middleware ──
const app = express();
app.locals.photoDir = photoDir;

// Журнал запитів
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => console.log(req.method, req.originalUrl, res.statusCode, `${Date.now() - start}ms`));
  next();
});

// Розбір тіла: JSON і form-urlencoded
app.use(express.json());
app.use(express.urlencoded());

// ── 3. Маршрути ──

// Шлях не існує взагалі → 404
app.use((req, res) => {
  res.status(404).json({ error: 'NOT_FOUND', message: `Шлях ${req.method} ${req.path} не існує` });
});

// ── 4. Обробник помилок: одна структура для всіх операцій ──
const DB_DOWN_CODES = ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', '57P01', '57P03'];

function toApiError(err) {
  if (err instanceof ApiError) return err;
  if (err.type === 'entity.parse.failed') return new ApiError(400, 'INVALID_JSON', 'Тіло запиту — некоректний JSON');
  if (err.status >= 400 && err.status < 500) return new ApiError(err.status, 'BAD_REQUEST', err.message);
  if (DB_DOWN_CODES.includes(err.code)) return new ApiError(503, 'DB_UNAVAILABLE', 'База даних недоступна');
  return null;
}

app.use((err, req, res, next) => {
  const apiError = toApiError(err);
  if (!apiError) console.error(err);
  const status = apiError?.status ?? 500;
  const body = apiError
    ? { error: apiError.error, message: apiError.message }
    : { error: 'INTERNAL_ERROR', message: 'Внутрішня помилка сервера' };

  if (res.headersSent) return next(err);
  res.status(status).json(body);
});

// ── 5. Запуск: перевіряємо базу, потім слухаємо порт ──
async function start() {
  try {
    const connection = await db.connect();
    const { version } = await connection.one("SELECT current_setting('server_version') AS version");
    connection.done();
    console.log(`Підключено до PostgreSQL ${version} (${process.env.DB_HOST}:${process.env.DB_PORT})`);
  } catch (err) {
    console.error(`Не вдалося підключитися до бази: ${err.message}`);
    process.exit(1);
  }

  app.listen(port, options.host, (err) => {
    if (err) {
      console.error(`Не вдалося запустити сервер: ${err.message}`);
      process.exit(1);
    }
    console.log(`Сервер працює на http://${options.host}:${port}, фото: ${photoDir}`);
  });
}

start();
