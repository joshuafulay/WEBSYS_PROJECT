// Central settings. Everything can be overridden with environment variables.
const path = require('path');

const ROOT = path.join(__dirname, '..');

module.exports = {
  ROOT,
  PORT: process.env.PORT || 3000,
  PUBLIC_DIR: path.join(ROOT, 'public'),
  DATA_DIR: process.env.DATA_DIR || path.join(ROOT, 'data'),

  // Map tiles (optional keyed provider, e.g. MapTiler: https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=YOUR_KEY)
  MAP_TILE_URL: process.env.MAP_TILE_URL || '',
  DEFAULT_TILE_URL: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',

  // Files that must exist in /public (the server warns at start-up if one is missing)
  REQUIRED_PUBLIC_FILES: [
    'index.html', 'landing.css', 'landing.js',
    'overview.html', 'studio.html', 'records.html', 'analytics.html', 'calculators.html', 'verify.html',
    'styles.css', 'js/core.js', 'js/geo-map.js', 'js/studio.js', 'js/records-ui.js', 'js/calculators.js', 'js/app.js'
  ]
};
