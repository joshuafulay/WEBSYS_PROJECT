// Quick self-test of the backend: pages, records API (create / read / update / delete) and input checks.
// Run with:  npm test     (uses a temporary data folder, your real data is not touched)
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'netdocuprint-test-'));
// records written by older versions: one carries an "owner" field (ignored), one is a demo record (removed at start-up)
fs.writeFileSync(path.join(process.env.DATA_DIR, 'records.json'), JSON.stringify([
  { id: 'OLD-1', owner: 'u_x', common: { woNumber: 'WO-OLD' } },
  { id: 'REC-SEED-841', common: { woNumber: 'WO-DEMO' } }     // demo record from an earlier version
]));

const { createApp } = require('../src/app');

let passed = 0, failed = 0;
function check(name, condition, detail) {
  if (condition) { passed++; console.log(`  PASS  ${name}`); }
  else { failed++; console.log(`  FAIL  ${name}${detail !== undefined ? '  -> ' + JSON.stringify(detail) : ''}`); }
}

const server = createApp().listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, url, body, rawBody) => {
    const res = await fetch(base + url, {
      method,
      headers: body !== undefined || rawBody !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: rawBody !== undefined ? rawBody : (body !== undefined ? JSON.stringify(body) : undefined)
    });
    let json = null, text = '';
    try { text = await res.text(); json = JSON.parse(text); } catch (e) {}
    return { status: res.status, json, text, headers: res.headers };
  };

  try {
    console.log('\nPages');
    let r = await call('GET', '/');
    check('landing page is served at /', r.status === 200 && r.text.includes('Handover certificates for fiber circuits'), r.status);
    for (const page of ['overview.html', 'studio.html', 'records.html', 'analytics.html', 'calculators.html', 'landing.css', 'landing.js', 'styles.css', 'js/core.js', 'js/studio.js', 'js/geo-map.js', 'js/app.js']) {
      check(`${page} is served`, (await call('GET', '/' + page)).status === 200);
    }
    check('no login is needed for the app pages', (await call('GET', '/studio.html')).status === 200);
    const coreJs = await call('GET', '/js/core.js');
    check('shared HTML escaping helper is available to Studio', coreJs.status === 200 && /function escapeHtml\s*\(/.test(coreJs.text));
    check('Studio uses the matching v10 core script', (await call('GET', '/studio.html')).text.includes('js/core.js?v=final-v10'));
    check('static files are sent with no-cache', /no-cache/.test((await call('GET', '/js/core.js')).headers.get('cache-control') || ''));
    r = await call('GET', '/missing-page.html');
    check('missing file gives a friendly 404 page', r.status === 404 && /File not found/.test(r.text), r.status);

    console.log('\nRecords API');
    r = await call('GET', '/api/records');
    check('list starts with the stored record', r.status === 200 && Array.isArray(r.json) && r.json.length === 1 && r.json[0].id === 'OLD-1', r.json);
    check('legacy "owner" field is not exposed', !('owner' in r.json[0]), r.json[0]);
    check('old demo records are removed at start-up', !r.json.some((x) => /^REC-SEED-/.test(x.id)) && !fs.readFileSync(path.join(process.env.DATA_DIR, 'records.json'), 'utf8').includes('REC-SEED'), r.json);

    r = await call('POST', '/api/records', { id: 'REC-1', template: 'handover', common: { woNumber: 'WO-1', clientName: 'Acme' } });
    check('create a record', r.status === 200 && r.json.id === 'REC-1', r);
    r = await call('GET', '/api/records');
    check('created record is listed (newest first)', r.json.length === 2 && r.json[0].id === 'REC-1', r.json);

    await call('POST', '/api/records', { id: 'REC-1', template: 'handover', common: { woNumber: 'WO-1', clientName: 'Acme Updated' } });
    r = await call('GET', '/api/records');
    check('same id updates instead of duplicating', r.json.length === 2 && r.json[0].common.clientName === 'Acme Updated', r.json);

    check('record data is written to disk', fs.readFileSync(path.join(process.env.DATA_DIR, 'records.json'), 'utf8').includes('Acme Updated'));

    check('record without an id is rejected (400)', (await call('POST', '/api/records', { common: {} })).status === 400);
    check('record id with bad characters is rejected (400)', (await call('POST', '/api/records', { id: '../etc/passwd' })).status === 400);
    check('non-object body is rejected (400)', (await call('POST', '/api/records', [1, 2])).status === 400);
    check('broken JSON is rejected (400)', (await call('POST', '/api/records', undefined, '{ not json')).status === 400);

    await call('DELETE', '/api/records/REC-1');
    r = await call('GET', '/api/records');
    check('delete one record', r.json.length === 1 && r.json[0].id === 'OLD-1', r.json);
    check('deleting an unknown id is harmless', (await call('DELETE', '/api/records/NOPE')).status === 200);

    await call('POST', '/api/records', { id: 'REC-2', common: {} });
    await call('DELETE', '/api/records');
    check('delete all records', (await call('GET', '/api/records')).json.length === 0);

    console.log('\nMap helpers');
    check('geocode needs a query (400)', (await call('GET', '/api/geocode')).status === 400);
    check('reverse-geocode needs valid coordinates (400)', (await call('GET', '/api/reverse-geocode?lat=abc&lon=1')).status === 400);
    check('tile request with bad numbers is rejected (400)', (await call('GET', '/api/tiles/abc/1/1.png')).status === 400);
    check('tile zoom above 19 is rejected (400)', (await call('GET', '/api/tiles/25/1/1.png')).status === 400);
    check('unknown API route returns JSON 404', (await call('GET', '/api/nope')).status === 404);
  } catch (err) {
    failed++;
    console.log('  ERROR', err);
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  server.close(() => process.exit(failed ? 1 : 0));
});
