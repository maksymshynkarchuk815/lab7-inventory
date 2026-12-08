// Помилки API і відповідь 405 для непідтримуваних методів.

// Помилка з кодом стану: обробник помилок у server.js перетворює її на відповідь
class ApiError extends Error {
  constructor(status, error, message) {
    super(message);
    this.status = status; // код стану HTTP: 400, 404, 405, 413, 415
    this.error = error;   // короткий машинний код: VALIDATION_ERROR, NOT_FOUND...
  }
}

// Обробник для .all(): шлях існує, але метод не підтримується → 405 і заголовок Allow
function allow(...methods) {
  return (req, res) => {
    res.set('Allow', methods.join(', '));
    const fullPath = (req.baseUrl + req.path).replace(/(.)\/$/, '$1'); // шлях від кореня сайту
    throw new ApiError(405, 'METHOD_NOT_ALLOWED',
      `Метод ${req.method} не підтримується для ${fullPath}. Дозволено: ${methods.join(', ')}`);
  };
}

module.exports = { ApiError, allow };
