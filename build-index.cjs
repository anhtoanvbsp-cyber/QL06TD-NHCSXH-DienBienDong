const fs = require('fs');
const path = require('path');
const root = __dirname;
const source = path.join(root, '..', 'HTNV.Desktop', 'Data', 'Form06TD', 'QuanLy06TD.html');
const target = path.join(root, 'Index.html');
const html = fs.readFileSync(source, 'utf8');
const sync = fs.readFileSync(path.join(root, 'online-sync.js'), 'utf8');
const end = html.lastIndexOf('</script>');
if (end < 0 || !html.includes('INITIAL_SHEETS_DATA')) throw new Error('Cannot locate 06TD app script');
// These handlers must exist before the main app script runs. Apps Script can
// evaluate the main script in a wrapper, while inline onclick attributes look
// on window; the prelude keeps the toolbar usable even if the app is delayed.
const prelude = `<script>
(function () {
  window.__HTNV_06TD_PRELUDE__ = true;
  window.toggleCollapseTopRedBox = window.toggleCollapseTopRedBox || function () {
    var collapsed = document.body.classList.toggle('top-panel-collapsed');
    var button = document.querySelector('[onclick*="toggleCollapseTopRedBox"]');
    if (button) button.textContent = collapsed ? '🔽 Mở rộng khung trên' : '🔼 Thu gọn khung trên';
  };
  window.switchMainView = window.switchMainView || function (key) {
    var views = { grid: 'viewGrid', print06: 'viewPrint06', signatures: 'viewSignatures', htnv: 'viewHtnv', onlinesites: 'viewOnlineSites' };
    Object.keys(views).forEach(function (name) {
      var panel = document.getElementById(views[name]);
      if (panel) { panel.classList.toggle('hidden', name !== key); panel.style.display = name === key ? '' : 'none'; }
    });
  };
  window.openAdminAuthModal = window.openAdminAuthModal || function () {
    var modal = document.getElementById('modalAdminAuth');
    if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
  };
  window.closeAdminAuthModal = window.closeAdminAuthModal || function () {
    var modal = document.getElementById('modalAdminAuth');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
  };
}());
</script>`;
const body = html.slice(0, end) + '\n' + sync + '\n  ' + html.slice(end);
const output = body.replace(/<body\b[^>]*>/i, match => `${match}\n${prelude}`);
fs.writeFileSync(target, output, 'utf8');
console.log(`Created ${target} (${fs.statSync(target).size} bytes)`);

