// Підключення до PostgreSQL через pg-promise.
// Параметри з'єднання беремо лише зі змінних оточення (файл .env), а не з коду.
const pgp = require('pg-promise')();

const db = pgp({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  connectionTimeoutMillis: 3000, // якщо бази немає — не чекаємо вічно
});

module.exports = db;
