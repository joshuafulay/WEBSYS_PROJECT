// /api/records  -  the saved circuit records of the organization (create, read, update, delete)
const express = require('express');
const store = require('../store');

const router = express.Router();

const ID_RE = /^[A-Za-z0-9._-]{1,120}$/;
const clean = ({ owner, ...rest }) => rest;   // records saved by older versions may carry an "owner" field; it is ignored

// GET /api/records
router.get('/', (req, res) => {
  res.json(store.records.data.map(clean));
});

// POST /api/records  (create or update, matched by id)
router.post('/', (req, res) => {
  const rec = req.body;
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return res.status(400).json({ error: 'A record object is required.' });
  if (typeof rec.id !== 'string' || !ID_RE.test(rec.id)) return res.status(400).json({ error: 'A valid record id is required.' });

  const saved = clean(rec);
  const rows = store.records.data;
  const i = rows.findIndex((r) => r.id === rec.id);
  if (i >= 0) rows[i] = saved; else rows.unshift(saved);
  store.records.save();
  res.json(saved);
});

// DELETE /api/records/:id
router.delete('/:id', (req, res) => {
  const before = store.records.data.length;
  store.records.data = store.records.data.filter((r) => r.id !== req.params.id);
  if (store.records.data.length !== before) store.records.save();
  res.json({ ok: true });
});

// DELETE /api/records  (all records)
router.delete('/', (req, res) => {
  store.records.data = [];
  store.records.save();
  res.json({ ok: true });
});

module.exports = router;
