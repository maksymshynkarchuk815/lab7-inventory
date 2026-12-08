// Запити до таблиці inventory. Значення від клієнта передаються лише як параметри
// ($1, $2 …): pg-promise сам їх екранує, тож SQL-ін'єкція неможлива.
const db = require('../db');
const { photoUrl } = require('./photos');

const COLUMNS = 'id, name, description, photo_filename, photo_mime, created_at';

// Рядок бази → об'єкт відповіді API (службові поля файлу назовні не віддаємо)
function toItem(row, { withPhoto = true } = {}) {
  const item = {
    id: row.id,
    name: row.name,
    description: row.description,
    createdAt: row.created_at,
  };
  if (withPhoto) item.photoUrl = row.photo_filename ? photoUrl(row.id) : null;
  return item;
}

function create(name, description, photo) {
  return db.one(
    `INSERT INTO inventory (name, description, photo_filename, photo_mime)
     VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [name, description, photo?.filename ?? null, photo?.mime ?? null],
  );
}

function list() {
  return db.any(`SELECT ${COLUMNS} FROM inventory ORDER BY id`);
}

function find(id) {
  return db.oneOrNone(`SELECT ${COLUMNS} FROM inventory WHERE id = $1`, [id]);
}

// COALESCE: якщо поле не передали (null), лишається старе значення
function update(id, { name, description }) {
  return db.oneOrNone(
    `UPDATE inventory
        SET name = COALESCE($2, name), description = COALESCE($3, description)
      WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, name ?? null, description ?? null],
  );
}

module.exports = { toItem, create, list, find, update };
