// HTML-сторінки результату для браузера (після надсилання форм).

// Екранування: назву й опис вводить користувач, тож без цього в сторінку
// можна було б вставити чужий HTML чи <script> (XSS)
function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function page(title, body) {
  return `<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
${body}
  <p><a href="/RegisterForm.html">Зареєструвати річ</a> · <a href="/SearchForm.html">Знайти річ</a></p>
</body>
</html>`;
}

// Таблиця з даними речі; рядок «Фото» — лише якщо item.photoUrl є в об'єкті
function itemTable(item) {
  const rows = [
    ['ID', item.id],
    ['Назва', item.name],
    ['Опис', item.description || '—'],
    ['Зареєстровано', new Date(item.createdAt).toLocaleString('uk-UA')],
  ].map(([k, v]) => `    <tr><th align="left">${k}</th><td>${escapeHtml(v)}</td></tr>`);

  let photo = '';
  if ('photoUrl' in item) {
    photo = item.photoUrl
      ? `  <p>Фото: <a href="${item.photoUrl}">${item.photoUrl}</a></p>\n  <p><img src="${item.photoUrl}" alt="Фото" width="300"></p>`
      : '  <p>Фото: ще не завантажене</p>';
  }
  return `  <table>\n${rows.join('\n')}\n  </table>\n${photo}`;
}

function errorPage(status, message) {
  return page(`Помилка ${status}`, `  <p>${escapeHtml(message)}</p>`);
}

module.exports = { page, itemTable, errorPage };
