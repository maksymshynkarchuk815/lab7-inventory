// Веб-форми: сторінки форм і реєстрація (POST /register).
// Браузеру відповідаємо HTML-сторінкою, програмам (Postman, Swagger) — JSON.
const path = require('path');
const express = require('express');
const items = require('../lib/items');
const { allow } = require('../lib/errors');
const { validateName, validateDescription, requireContentType } = require('../lib/validation');
const { upload, savePhoto, deletePhoto } = require('../lib/photos');
const { page, itemTable } = require('../lib/html');

const router = express.Router();
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Позначка для обробника помилок: тут помилки браузеру теж показуємо як HTML
function htmlErrors(req, res, next) {
  req.htmlErrors = true;
  next();
}

// Браузер просить text/html, Postman — */* (тоді обираємо JSON)
function wantsHtml(req) {
  return req.accepts(['json', 'html']) === 'html';
}

// ── Сторінки форм ──
router.route('/RegisterForm.html')
  .get((req, res) => res.sendFile(path.join(PUBLIC_DIR, 'RegisterForm.html')))
  .all(allow('GET'));

router.route('/SearchForm.html')
  .get((req, res) => res.sendFile(path.join(PUBLIC_DIR, 'SearchForm.html')))
  .all(allow('GET'));

// ── Реєстрація: multipart/form-data (назва, опис, фото) ──
router.route('/register')
  .post(
    htmlErrors,
    (req, res, next) => { requireContentType(req, 'multipart/form-data'); next(); },
    upload.single('photo'),
    async (req, res) => {
      const name = validateName(req.body?.inventory_name);
      const description = validateDescription(req.body?.description);

      // Фото необов'язкове: браузер для порожнього поля файлу надсилає частину без даних
      const hasFile = req.file && req.file.size > 0;
      const photoDir = req.app.locals.photoDir;
      const photo = hasFile ? await savePhoto(req.file, photoDir) : null;

      let row;
      try {
        row = await items.create(name, description, photo);
      } catch (err) {
        await deletePhoto(photo?.filename, photoDir); // запис не вдався — файл не потрібен
        throw err;
      }

      const item = items.toItem(row);
      res.status(201).location(`/inventory/${item.id}`);
      if (wantsHtml(req)) {
        res.type('html').send(page('Річ зареєстровано', itemTable(item)));
      } else {
        res.json(item);
      }
    },
  )
  .all(htmlErrors, allow('POST'));

module.exports = router;
