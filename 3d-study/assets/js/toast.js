/* Error / status toast system */
(function () {
  var ICON = { error: 'i-alert', success: 'i-check', info: 'i-info', warn: 'i-alert' };
  var TITLE = { error: 'Something went wrong', success: 'Done', info: 'Heads up', warn: 'Please note' };
  var recent = {};

  function show(type, msg, opts) {
    opts = opts || {};
    var box = document.getElementById('toasts');
    if (!box) return;
    var key = type + msg;
    var now = Date.now();
    if (recent[key] && now - recent[key] < 1500) return; // de-duplicate bursts
    recent[key] = now;
    while (box.children.length >= 4) box.firstChild.remove();

    var t = document.createElement('div');
    t.className = 'toast ' + type;
    t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    t.innerHTML = '<svg class="ic"><use href="#' + ICON[type] + '"/></svg>' +
      '<div class="tmsg"><strong></strong><span></span></div>' +
      '<button class="tclose" aria-label="Dismiss"><svg class="ic"><use href="#i-x"/></svg></button>';
    t.querySelector('strong').textContent = opts.title || TITLE[type];
    t.querySelector('span').textContent = msg;

    var timer;
    function close() {
      clearTimeout(timer);
      t.classList.add('out');
      setTimeout(function () { t.remove(); }, 260);
    }
    t.querySelector('.tclose').addEventListener('click', close);
    box.appendChild(t);
    var ms = opts.ms || (type === 'error' ? 6500 : 3800);
    timer = setTimeout(close, ms);
  }

  window.Toast = {
    show: show,
    error: function (m, o) { show('error', m, o); },
    success: function (m, o) { show('success', m, o); },
    info: function (m, o) { show('info', m, o); },
    warn: function (m, o) { show('warn', m, o); }
  };

  // Global safety nets
  window.addEventListener('error', function (e) {
    var tgt = e.target;
    if (tgt && (tgt.tagName === 'SCRIPT' || tgt.tagName === 'LINK')) {
      Toast.error('A resource failed to load: ' + (tgt.src || tgt.href || '').split('/').pop());
      return;
    }
    if (e.message && !/ResizeObserver/i.test(e.message)) Toast.error(e.message);
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var m = e.reason && e.reason.message ? e.reason.message : 'An unexpected error occurred.';
    Toast.error(m);
  });
  window.addEventListener('offline', function () { Toast.warn('You are offline. Cached content still works.'); });
  window.addEventListener('online', function () { Toast.success('Back online.'); });
})();
