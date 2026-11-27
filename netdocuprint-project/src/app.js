// Builds the Express application (kept separate from server.js so tests can start it too).
const express = require('express');
const cfg = require('./config');

function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Basic security headers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  app.use(express.json({ limit: '20mb' }));   // records can contain a logo and a signature image

  /* ---------------- API ---------------- */
  app.use('/api/records', require('./routes/records'));
  app.use('/api', require('./routes/geo'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  /* ---------------- Pages: public/index.html is the landing page ---------------- */
  app.use(express.static(cfg.PUBLIC_DIR, {
    setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache')   // always check for the newest file
  }));

  // Friendly message when a page file is missing
  app.use((req, res) => {
    const name = req.path.split('/').pop() || req.path;
    res.status(404).type('html').send(
      `<!DOCTYPE html><meta charset="utf-8"><title>File not found</title>
       <body style="font-family:'Times New Roman',serif;max-width:640px;margin:80px auto;padding:0 20px">
       <h2>File not found: ${name.replace(/[<>&"']/g, '')}</h2>
       <p>This file is missing from the <b>public</b> folder. Copy these files from the project zip into <b>public</b>:
       ${cfg.REQUIRED_PUBLIC_FILES.join(', ')}.</p>
       <p><a href="/">Back to the home page</a></p></body>`
    );
  });

  // Error handler (bad JSON, body too large, unexpected errors)
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
    const message = status === 413 ? 'The data you sent is too large.'
      : status === 400 ? 'The request could not be read.'
      : 'Something went wrong on the server.';
    res.status(status).json({ error: message });
  });

  return app;
}

module.exports = { createApp };
