// Фото: прийом файлу (multer), перевірка, що це справді зображення, збереження на диск.
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { ApiError } = require('./errors');

const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 МБ

// multer розбирає multipart/form-data. Файл тримаємо в пам'яті (memoryStorage), щоб
// спершу перевірити його вміст і лише потім записати на диск — сміття на диску не лишається
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_SIZE, files: 1 },
});

// Тип визначаємо за першими байтами файлу («магічними числами»),
// а не за розширенням чи Content-Type від клієнта — їм довіряти не можна
const SIGNATURES = [
  { mime: 'image/jpeg', ext: 'jpg', test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', ext: 'png', test: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/gif', ext: 'gif', test: (b) => b.length > 6 && ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString('ascii')) },
  { mime: 'image/webp', ext: 'webp', test: (b) => b.length > 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
];

function detectImage(buffer) {
  return SIGNATURES.find((s) => s.test(buffer)) ?? null;
}

// Перевіряє файл і записує його в директорію фото під новим випадковим ім'ям.
// Повертає { filename, mime } для запису в базу
async function savePhoto(file, photoDir) {
  const type = detectImage(file.buffer);
  if (!type) {
    throw new ApiError(400, 'NOT_AN_IMAGE',
      `Файл «${file.originalname}» не є зображенням. Дозволено: JPEG, PNG, GIF, WebP`);
  }
  // Ім'я файлу формує сервер: клієнтське ім'я може містити «../» чи збігатися з чужим
  const filename = `${crypto.randomUUID()}.${type.ext}`;
  await fs.writeFile(path.join(photoDir, filename), file.buffer);
  return { filename, mime: type.mime };
}

// Видаляє файл фото; якщо його вже немає — не помилка
async function deletePhoto(filename, photoDir) {
  if (!filename) return;
  try {
    await fs.unlink(path.join(photoDir, filename));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
}

// Посилання на фото речі (відносне: не залежить від адреси, на якій працює сервер)
function photoUrl(id) {
  return `/inventory/${id}/photo`;
}

module.exports = { upload, savePhoto, deletePhoto, photoUrl, MAX_PHOTO_SIZE };
