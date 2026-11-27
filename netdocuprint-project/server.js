// NETDOCUPRINT - NODE.JS + EXPRESS SERVER ENTRYPOINT
// RUN: NPM INSTALL (FIRST TIME ONLY) THEN NPM START AND OPEN HTTP://LOCALHOST:3000
const fs = require('fs');
const path = require('path');
const cfg = require('./src/config');
const { createApp } = require('./src/app');

// INITIALIZE THE EXPRESS APPLICATION INSTANCE WITH CONFIGURED MIDDLEWARE AND ROUTES
const app = createApp();

// REGISTER PROCESS-LEVEL LIFECYCLE AND ERROR HANDLERS FOR DIAGNOSTICS AND GRACEFUL SHUTDOWN
process.on('exit', (code) => console.log(`\nNetDocuPrint server stopped (exit code ${code}).`));
process.on('SIGINT', () => { console.log('\nStopped with Ctrl+C.'); process.exit(0); });
process.on('SIGTERM', () => { console.log('\nStopped by the system (SIGTERM).'); process.exit(0); });
process.on('uncaughtException', (err) => { console.error('\nUnexpected error:', err); process.exit(1); });
process.on('unhandledRejection', (err) => { console.error('\nUnhandled promise rejection:', err); });

// START THE HTTP SERVER ON THE CONFIGURED PORT AND LOG STARTUP STATUS AND ASSET CHECKS
const server = app.listen(cfg.PORT, (err) => {
  if (err) return; // EXPRESS 5 PASSES LISTEN ERRORS HERE; THE 'ERROR' HANDLER BELOW PRINTS THEM
  console.log(`NetDocuPrint running at http://localhost:${cfg.PORT}`);
  console.log(`  Landing page:  http://localhost:${cfg.PORT}/`);
  console.log(`  Open the app:  http://localhost:${cfg.PORT}/overview.html`);

  // CHECK FOR OPTIONAL LANDING PAGE VIDEO CLIPS AND PRINT A HELPFUL TIP IF MISSING
  const noVideos = ['clip1.mp4', 'clip2.mp4'].filter((f) => !fs.existsSync(path.join(cfg.PUBLIC_DIR, 'videos', f)));
  if (noVideos.length) console.log(`  Tip: add ${noVideos.join(' and ')} to public/videos to show the landing page videos.`);

  // VERIFY ALL REQUIRED PUBLIC ASSETS EXIST BEFORE SERVING TRAFFIC
  const missing = cfg.REQUIRED_PUBLIC_FILES.filter((f) => !fs.existsSync(path.join(cfg.PUBLIC_DIR, f)));
  if (missing.length) {
    console.warn(`\nWARNING: these files are missing from the public folder: ${missing.join(', ')}`);
    console.warn('Copy them from the project zip, then refresh the browser.\n');
  }
});

// LOG WHEN THE HTTP SERVER CLOSES
server.on('close', () => console.log('HTTP server closed.'));

// HANDLE SERVER BINDING AND RUNTIME ERRORS, SUCH AS PORT CONFLICTS (EADDRINUSE)
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`Port ${cfg.PORT} is already in use. Try another one:  $env:PORT=3001; node server.js`);
  } else {
    console.error(e);
  }
  process.exit(1);
});
