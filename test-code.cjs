const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const rows = [
  ['', '', '', '', '', '', 'Mã món vay', '', '', '', '', 'Ngày BG Kế Toán', 'Kế Toán đã nhận', 'GHI CHÚ', 'CBTD nhận ngày'],
  ['', '', '', '', '', '', '6600000000000001', '', '', '', '', '01/11/2026', '', 'Bản cũ', '']
];
const sheet = {
  getName: () => 'Thang 10 2026',
  getSheetId: () => 706276591,
  isSheetHidden: () => false,
  getLastRow: () => rows.length,
  getRange: (r, c, h = 1, w = 1) => ({
    getDisplayValues: () => Array.from({ length: h }, (_, i) => rows[r + i - 1].slice(c - 1, c + w - 1)),
    getDisplayValue: () => rows[r - 1][c - 1] || '',
    setValue: value => { rows[r - 1][c - 1] = value; }
  })
};
let actor = 'anhtoanvbsp@gmail.com';
const context = {
  ContentService: {
    MimeType: { JSON: 'json' },
    createTextOutput: text => ({ text, getContent() { return this.text; }, setMimeType() { return this; } })
  },
  HtmlService: { createHtmlOutputFromFile: name => ({ name, setTitle() { return this; } }) },
  Session: { getActiveUser: () => ({ getEmail: () => actor }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => '' }) },
  SpreadsheetApp: { openById: () => ({ getSheetByName: name => name === 'Thang 10 2026' ? sheet : null }), flush() {} },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(__dirname + '/Code.gs', 'utf8'), context);
function post(input) { return JSON.parse(context.doPost({ postData: { contents: JSON.stringify(input) } }).text); }
assert.equal(JSON.parse(context.doGet({}).text).authorized, true);
assert.equal(context.doGet({ parameter: { view: 'app' } }).name, 'Index');
actor = '';
assert.equal(JSON.parse(context.doGet({}).text).error, 'ACCESS_DENIED');
actor = 'anhtoanvbsp@gmail.com';
const base = { protocol: 'HTNV_06TD_SYNC_V2', sheetName: 'Thang 10 2026', ma_mon_vay: '6600000000000001' };
assert.equal(post({ ...base, action: 'pull' }).rows.length, 1);
assert.equal(context.htnvRpc({ ...base, action: 'pull' }).rows[0].ma_mon_vay, '6600000000000001');
assert.equal(post({ ...base, action: 'patch', changes: { ghi_chu: 'Bản mới' }, expected: { ghi_chu: 'Sai' } }).error, 'CONFLICT_ghi_chu');
assert.equal(rows[1][13], 'Bản cũ');
assert.equal(post({ ...base, action: 'patch', changes: { ghi_chu: 'Bản mới' }, expected: { ghi_chu: 'Bản cũ' } }).status, 'ok');
assert.equal(rows[1][13], 'Bản mới');
assert.equal(post({ ...base, action: 'patch', changes: { constructor: 'x' }, expected: { constructor: '' } }).error, 'INVALID_FIELD');
console.log('Apps Script mock checks passed');
