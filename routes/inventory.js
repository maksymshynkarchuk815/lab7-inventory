// Ресурс «річ» (/inventory) і його підресурс «фото» (/inventory/:id/photo)
const path = require('path');
const express = require('express');
const items = require('../lib/items');
const { ApiError, allow } = require('../lib/errors');
const { idFromPath, validatePatch, requireContentType } = require('../lib/validation');
const { upload, savePhoto, deletePhoto } = require('../lib/photos');

const router = express.Router();

function notFound(id) {
  return new ApiError(404, 'NOT_FOUND', `Речі з ID ${id} не існує`);
}

// ── /inventory — усі речі ──
router.route('/')
  .get(async (req, res) => {
    const rows = await items.list();
    res.json(rows.map((row) => items.toItem(row)));
  })
  .all(allow('GET'));

// ── /inventory/:id — одна річ ──
router.route('/:id')
  .get(async (req, res) => {
    const id = idFromPath(req.params.id);
    const row = await items.find(id);
    if (!row) throw notFound(id);
    res.json(items.toItem(row));
  })
  // Змінити назву та/або опис: JSON або application/x-www-form-urlencoded
  .patch(async (req, res) => {
    const id = idFromPath(req.params.id);
    requireContentType(req, 'application/json', 'application/x-www-form-urlencoded');
    const changes = validatePatch(req.body);
    const row = await items.update(id, changes);
    if (!row) throw notFound(id);
    res.json(items.toItem(row));
  })
  // Видалити річ разом із файлом фото
  .delete(async (req, res) => {
    const id = idFromPath(req.params.id);
    const row = await items.remove(id);
    if (!row) throw notFound(id);
    await deletePhoto(row.photo_filename, req.app.locals.photoDir);
    res.sendStatus(204);
  })
  .all(allow('GET', 'PATCH', 'DELETE'));

// ── /inventory/:id/photo — фото речі ──
router.route('/:id/photo')
  // Віддає саме зображення з правильним Content-Type, щоб браузер його показав
  .get(async (req, res) => {
    const id = idFromPath(req.params.id);
    const row = await items.find(id);
    if (!row) throw notFound(id);
    if (!row.photo_filename) {
      throw new ApiError(404, 'PHOTO_NOT_FOUND', `У речі з ID ${id} фото ще не завантажене`);
    }
    res.set({
      'Content-Type': row.photo_mime,
      'Content-Disposition': 'inline',   // показати в браузері, а не завантажувати
      'Cache-Control': 'no-cache',       // фото можна замінити, тож браузер має перепитувати
    });
    res.sendFile(path.resolve(req.app.locals.photoDir, row.photo_filename));
  })
  // Замінити (або вперше додати) фото: multipart/form-data з полем photo
  .put(
    (req, res, next) => { requireContentType(req, 'multipart/form-data'); next(); },
    upload.single('photo'),
    async (req, res) => {
      const id = idFromPath(req.params.id);
      if (!(await items.find(id))) throw notFound(id);
      if (!req.file) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Надішліть файл у полі photo');
      }
      const photoDir = req.app.locals.photoDir;
      const photo = await savePhoto(req.file, photoDir);
      const row = await items.setPhoto(id, photo);
      if (!row) {                       // річ видалили, поки ми зберігали файл
        await deletePhoto(photo.filename, photoDir);
        throw notFound(id);
      }
      await deletePhoto(row.old_filename, photoDir); // старе фото більше не потрібне
      res.json(items.toItem(row));
    },
  )
  .all(allow('GET', 'PUT'));

module.exports = router;
