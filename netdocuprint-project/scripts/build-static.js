// Copies public/ into docs/ so the site can be hosted on GitHub Pages (Settings > Pages > main branch /docs).
// Run:  npm run build:static
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', 'public');
const out = path.join(__dirname, '..', 'docs');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('Static site written to docs/  (publish this folder with GitHub Pages)');
