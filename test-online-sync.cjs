const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const remote = { id: 's1', ma_mon_vay: '6600000000000001', ghi_chu: 'Gốc',
  ngay_bg_kt: '', ke_toan_nhan: false, cbtd_nhan_ngay: '' };
const serverCalls = [];
let success, failure;
const run = {
  withSuccessHandler(fn) { success = fn; return this; },
  withFailureHandler(fn) { failure = fn; return this; },
  htnvRpc(input) {
    serverCalls.push(input);
    if (input.action === 'pull') return success({ status: 'ok', rows: [{ ...remote }] });
    if (input.action === 'patch') {
      if (remote.ghi_chu !== input.expected.ghi_chu) return success({ status: 'error', error: 'CONFLICT_ghi_chu' });
      Object.assign(remote, input.changes);
      return success({ status: 'ok' });
    }
    failure(new Error('invalid action'));
  }
};
const elements = new Map();
const context = {
  appSheets: [{ name: 'Thang 10 2026', rows: [] }], currentSheetIdx: 0,
  google: { script: { run } },
  document: { getElementById(id) { if (!elements.has(id)) elements.set(id, { textContent: '' }); return elements.get(id); },
    addEventListener() {}, visibilityState: 'visible' },
  renderSheetTabs() {}, renderCurrentSheet() {}, showToast() {},
  selectSheet(idx) { this.currentSheetIdx = idx; },
  addEventListener() {},
  setTimeout() {}, clearTimeout() {}, setInterval() {},
  cloudApplyingRemote: false, autoPublishSitesEnabled: false
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(__dirname + '/online-sync.js', 'utf8'), context);
(async () => {
  await context.pullStateFromCloudSync(false);
  assert.equal(context.appSheets[0].rows[0].ghi_chu, 'Gốc');
  context.appSheets[0].rows[0].ghi_chu = 'Mới';
  context.triggerAutoPublishGoogleSites();
  await context.pushStateToCloudSync(false);
  assert.equal(remote.ghi_chu, 'Mới');
  assert.equal(serverCalls.filter(x => x.action === 'patch').length, 1);
  console.log('Online HTML sync mock checks passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
