<script>
(function () {
  function report(message) {
    var el = document.getElementById('htnvStartupError');
    if (!el) {
      el = document.createElement('div');
      el.id = 'htnvStartupError';
      el.style.cssText = 'position:fixed;bottom:8px;left:8px;right:8px;z-index:99999;background:#fff1f2;color:#991b1b;padding:12px;border:1px solid #ef4444;white-space:pre-wrap';
      document.body.appendChild(el);
    }
    el.textContent = 'Không khởi động được 06TD: ' + message;
  }
  window.addEventListener('error', function (event) { report(event.message + ' (dòng ' + event.lineno + ')'); });
  document.addEventListener('click', function (event) {
    var button = event.target.closest('[onclick]');
    if (!button) return;
    var match = (button.getAttribute('onclick') || '').match(/^switchMainView\(['"]([^'"]+)['"]\)/);
    if (!match) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var views = {grid:'viewGrid',print06:'viewPrint06',signatures:'viewSignatures',htnv:'viewHtnv',onlinesites:'viewOnlineSites'};
    Object.keys(views).forEach(function (key) {
      var panel = document.getElementById(views[key]);
      if (panel) { panel.classList.toggle('hidden', key !== match[1]); panel.style.display = key === match[1] ? '' : 'none'; }
    });
    try { if (typeof window.switchMainView === 'function') window.switchMainView(match[1]); }
    catch (error) { report(error.message); }
  }, true);
})();
</script>
