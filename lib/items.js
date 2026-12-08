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

// Записує нове фото і повертає ім'я старого файлу, щоб його видалити.
// Підзапит читає старе значення до оновлення рядка
function setPhoto(id, photo) {
  return db.oneOrNone(
    `UPDATE inventory AS i
        SET photo_filename = $2, photo_mime = $3
       FROM (SELECT id, photo_filename AS old_filename FROM inventory WHERE id = $1) AS old
      WHERE i.id = old.id
      RETURNING i.id, i.name, i.description, i.photo_filename, i.photo_mime, i.created_at, old.old_filename`,
    [id, photo.filename, photo.mime],
  );
}

function remove(id) {
  return db.oneOrNone('DELETE FROM inventory WHERE id = $1 RETURNING photo_filename', [id]);
}

module.exports = { toItem, create, list, find, update, setPhoto, remove };
