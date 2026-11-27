// Tiny JSON-file "database" for the saved circuit records.
// Data is kept in memory and written to disk on every change.
// Writes are atomic (write a temp file, then rename) so a crash cannot corrupt the file.
const fs = require('fs');
const path = require('path');
const { DATA_DIR } = require('./config');

fs.mkdirSync(DATA_DIR, { recursive: true });

class JsonFile {
  constructor(name, fallback) {
    this.file = path.join(DATA_DIR, name);
    this.data = this.load(fallback);
  }

  load(fallback) {
    try {
      const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      return Array.isArray(fallback) === Array.isArray(parsed) ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  save() {
    const tmp = `${this.file}.tmp`;
    const json = JSON.stringify(this.data, null, 2);
    try {
      fs.writeFileSync(tmp, json);
      fs.renameSync(tmp, this.file);
    } catch (e) {
      fs.writeFileSync(this.file, json); // e.g. Windows file lock on rename
    }
  }
}

const records = new JsonFile('records.json', []);

// Earlier versions created demo records (ids start with REC-SEED-). Remove them once, here.
const before = records.data.length;
records.data = records.data.filter((r) => !(r && typeof r.id === 'string' && /^REC-SEED-/.test(r.id)));
if (records.data.length !== before) records.save();

module.exports = { records };
