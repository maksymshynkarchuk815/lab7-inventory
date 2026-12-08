// Перевірка вхідних даних: ідентифікатор, назва, опис, тіло PATCH.
const { ApiError } = require('./errors');

const MAX_NAME = 100;
const MAX_DESCRIPTION = 2000;
const MAX_ID = 2147483647; // найбільше значення типу INTEGER у PostgreSQL

// Ідентифікатор — додатне ціле число; повертає число або null
function parseId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value)) return null;
  const id = Number(value);
  return id <= MAX_ID ? id : null;
}

// Ідентифікатор у шляху (/inventory/:id): некоректний = такої речі немає → 404
function idFromPath(value) {
  const id = parseId(value);
  if (id === null) throw new ApiError(404, 'NOT_FOUND', `Речі з ID «${value}» не існує`);
  return id;
}

// Назва обов'язкова: рядок, не порожній після обрізання пробілів, до 100 символів
function validateName(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Назва обов\'язкова: без назви річ не реєструється');
  }
  const name = value.trim();
  if (name.length > MAX_NAME) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Назва довша за ${MAX_NAME} символів`);
  }
  return name;
}

// Опис необов'язковий: рядок до 2000 символів (порожній рядок — «без опису»)
function validateDescription(value) {
  if (value === undefined) return '';
  if (typeof value !== 'string') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Опис має бути рядком');
  }
  const description = value.trim();
  if (description.length > MAX_DESCRIPTION) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Опис довший за ${MAX_DESCRIPTION} символів`);
  }
  return description;
}

// Тіло PATCH: лише name і/або description, хоча б одне з них
function validatePatch(body) {
  if (body === undefined || body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Тіло запиту має бути об\'єктом із полями name і/або description');
  }
  const allowed = ['name', 'description'];
  const extra = Object.keys(body).filter((key) => !allowed.includes(key));
  if (extra.length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR',
      `Недозволені поля: ${extra.join(', ')}. Змінювати можна лише name і description`);
  }
  if (body.name === undefined && body.description === undefined) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Передайте name і/або description');
  }
  return {
    name: body.name === undefined ? undefined : validateName(body.name),
    description: body.description === undefined ? undefined : validateDescription(body.description),
  };
}

// Перевірка формату тіла: інакше 415 Unsupported Media Type
function requireContentType(req, ...types) {
  if (!req.is(types)) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE',
      `Очікується тіло у форматі ${types.join(' або ')}, отримано «${req.get('Content-Type') ?? 'без Content-Type'}»`);
  }
}

module.exports = { parseId, idFromPath, validateName, validateDescription, validatePatch, requireContentType };
