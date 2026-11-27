// /api/geocode, /api/reverse-geocode, /api/tiles/...  -  map helpers
const fs = require('fs');
const path = require('path');
const express = require('express');
const cfg = require('../config');
const { wrap } = require('../util');

const router = express.Router();
const TILE_DIR = path.join(cfg.DATA_DIR, 'tiles');

// Nominatim asks every app to send an identifying User-Agent, so lookups go through this server.
async function nominatim(endpoint, params) {
  const url = `https://nominatim.openstreetmap.org/${endpoint}?${new URLSearchParams(params)}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'NetDocuPrint/2.0 (school project)' } });
  if (!r.ok) throw new Error(`Nominatim ${r.status}`);
  return r.json();
}

router.get('/geocode', wrap(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!q || q.length > 200) return res.status(400).json({ error: 'q is required (max 200 characters).' });
  try {
    res.json(await nominatim('search', { format: 'jsonv2', limit: 5, addressdetails: 1, q }));
  } catch (e) { res.status(502).json({ error: e.message }); }
}));

router.get('/reverse-geocode', wrap(async (req, res) => {
  const lat = Number(req.query.lat), lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return res.status(400).json({ error: 'Valid lat and lon are required.' });
  }
  try {
    res.json(await nominatim('reverse', { format: 'jsonv2', lat, lon }));
  } catch (e) { res.status(502).json({ error: e.message }); }
}));

// Map tiles: fetched once, saved in data/tiles, then served from disk.
// If MAP_TILE_URL is set (keyed provider) tiles are not stored, because such providers usually forbid it.
router.get('/tiles/:z/:x/:yfile', wrap(async (req, res) => {
  const { z, x } = req.params;
  const y = String(req.params.yfile || '').replace(/\.png$/, '');
  if (![z, x, y].every((v) => /^\d+$/.test(v)) || Number(z) > 19) return res.status(400).json({ error: 'Bad tile request.' });

  const headers = { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800' };
  const file = path.join(TILE_DIR, z, x, `${y}.png`);

  if (!cfg.MAP_TILE_URL && fs.existsSync(file)) return res.set(headers).send(fs.readFileSync(file));

  try {
    const tileUrl = (cfg.MAP_TILE_URL || cfg.DEFAULT_TILE_URL).replace('{z}', z).replace('{x}', x).replace('{y}', y);
    const r = await fetch(tileUrl, { headers: { 'User-Agent': 'NetDocuPrint/2.0 (school project)' } });
    if (!r.ok) throw new Error(`Tile server ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (!cfg.MAP_TILE_URL) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, buf);
    }
    res.set(headers).send(buf);
  } catch (e) { res.status(502).json({ error: e.message }); }
}));

module.exports = router;
