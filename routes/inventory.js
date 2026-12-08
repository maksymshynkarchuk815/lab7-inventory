// Ресурс «річ» (/inventory)
const express = require('express');
const items = require('../lib/items');
const { ApiError, allow } = require('../lib/errors');
const { idFromPath } = require('../lib/validation');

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
  .all(allow('GET'));

module.exports = router;
