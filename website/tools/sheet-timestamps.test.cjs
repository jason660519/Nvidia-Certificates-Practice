const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');

class Range {
  constructor(sheet, r, c, h = 1, w = 1) { Object.assign(this, { sheet, r, c, h, w }); }
  getSheet() { return this.sheet; }
  getRow() { return this.r; }
  getLastRow() { return this.r + this.h - 1; }
  getValues() { return Array.from({ length: this.h }, (_, y) => Array.from({ length: this.w }, (_, x) => this.sheet.rows[this.r + y - 1]?.[this.c + x - 1] ?? '')); }
  setValue(value) { return this.setValues([[value]]); }
  setValues(values) { values.forEach((row, y) => row.forEach((value, x) => { this.sheet.rows[this.r + y - 1] ??= []; this.sheet.rows[this.r + y - 1][this.c + x - 1] = value; })); return this; }
  setNote() { return this; }
  setNumberFormat() { return this; }
}
class Sheet {
  constructor(name, id, rows) { Object.assign(this, { name, id, rows, maxRows: 1000, maxCols: 30 }); }
  getName() { return this.name; }
  getSheetId() { return this.id; }
  getLastColumn() { return Math.max(...this.rows.map(r => r.length)); }
  getLastRow() { return this.rows.length; }
  getMaxRows() { return this.maxRows; }
  getMaxColumns() { return this.maxCols; }
  getRange(...args) { return new Range(this, ...args); }
  insertRowsAfter(_, n) { this.maxRows += n; }
  insertColumnsAfter(_, n) { this.maxCols += n; }
  setColumnWidth() {}
  hideSheet() {}
}
const glossary = new Sheet('Terminology', 1, [['ID', 'Term', 'EN meaning', 'Status', 'CreatedAt', 'UpdatedAt'], ['X-001', 'GPU', 'parallel processor', '已核對', '', '']]);
const questions = new Sheet('New subject', 2, [['題目編號 (Question No.)', '題目內容', '正確答案', 'CreatedAt', 'UpdatedAt'], ['test1_001', 'Question', 'A', '', '']]);
const sheets = [glossary, questions], properties = new Map();
const ss = { getSheets: () => sheets, getSheetByName: name => sheets.find(s => s.name === name), insertSheet: name => { const s = new Sheet(name, 99, []); sheets.push(s); return s; } };
const context = vm.createContext({ Date, console: { log() {} }, SpreadsheetApp: { openById: () => ss, flush() {} }, LockService: { getDocumentLock: () => ({ waitLock() {}, releaseLock() {} }) }, PropertiesService: { getDocumentProperties: () => ({ getProperty: k => properties.get(k), setProperty: (k, v) => properties.set(k, v) }) }, Utilities: { DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (_, text) => crypto.createHash('sha256').update(text).digest(), base64EncodeWebSafe: b => Buffer.from(b).toString('base64url') } });
vm.runInContext(fs.readFileSync(`${__dirname}/sheet-timestamps.gs`, 'utf8'), context);
context.ncpTimestampScan_(true);
assert.equal(glossary.rows[1][4], '', 'baseline must preserve unknown creation date');
assert.equal(questions.rows[1][4], '', 'baseline must not invent update date');
const snapshot = sheets.find(s => s.name === '_NCP_Timestamps');
assert.equal(snapshot.rows.length, 3);

glossary.rows.push(['X-002', 'NCCL', 'communications', '', '', ''], ['X-003', 'CUDA', 'toolkit', '', '', '']);
context.ncpTimestampScan_(false, glossary.getRange(3, 1, 2, 3));
assert.ok(glossary.rows[2][4] instanceof Date, 'multi-row paste must stamp creation');
assert.equal(glossary.rows[2][4], glossary.rows[2][5]);
assert.ok(glossary.rows[3][4] instanceof Date);
const created = glossary.rows[2][4];
glossary.rows[2][2] = 'updated via API';
context.syncNcpTimestamps();
assert.equal(glossary.rows[2][4], created, 'updates must preserve creation');
assert.ok(glossary.rows[2][5] instanceof Date);

const before = JSON.stringify(snapshot.rows);
glossary.rows = [glossary.rows[0], ...glossary.rows.slice(1).reverse()];
context.syncNcpTimestamps();
assert.equal(JSON.stringify(snapshot.rows), before, 'sorting must not change times');
context.ncpTimestampOnEdit({ source: { getId: () => context.NCP_TIMESTAMPS.spreadsheetId }, range: glossary.getRange(2, 2) });
assert.equal(JSON.stringify(snapshot.rows), before, 'same-value edits must not change times');

const old = glossary.rows.find(r => r[0] === 'X-001');
old[2] = 'corrected definition';
context.syncNcpTimestamps();
assert.equal(old[3], '待核對', 'reviewed content must return to pending after correction');
assert.equal(old[4], '', 'editing legacy rows must not invent creation date');
assert.ok(old[5] instanceof Date);

questions.rows.push(['test1_002', 'New API question', 'B', '', '']);
context.syncNcpTimestamps();
assert.ok(questions.rows[2][3] instanceof Date, 'API-created questions must be detected');
const originalCreated = questions.rows[2][3];
questions.rows[2][3] = '';
context.syncNcpTimestamps();
assert.equal(questions.rows[2][3], originalCreated, 'accidental timestamp clearing must be repaired');
questions.rows.push(['test1_002', 'duplicate ID', 'C', '', '']);
assert.throws(() => context.syncNcpTimestamps(), /ID 重複/);
questions.rows.pop();
const legacy = snapshot.rows.find(r => r[0] === 'term:X-001');
legacy[0] = '1:X-001';
legacy[3] = new Date('2026-11-18T00:00:00Z');
assert.throws(() => context.syncNcpTimestamps(), /migrateNcpTimestampBaseline/);
context.migrateNcpTimestampBaseline();
assert.equal(old[4], '', 'migration must preserve unknown creation dates, not stale snapshot dates');
assert.ok(snapshot.rows.some(r => r[0] === 'term:X-001' && r[3] === ''));
const archived = new Sheet('Glossary_Archive', 5, [['ID', 'Term', 'CreatedAt', 'UpdatedAt'], ['X-001', 'archived', '', '']]);
sheets.push(archived);
context.syncNcpTimestamps();
assert.equal(archived.rows[1][2], '', 'archived source sheets must not be stamped');
console.log('Passed: baseline, bulk paste, API create/update, immutable creation, sorting, no-op edits, review reset, timestamp repair, duplicate IDs.');
