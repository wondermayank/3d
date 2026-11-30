/* Pixel Avatar Maker - app logic - by wondermayank (wondermayank.in) */
(function () {
'use strict';
var E = window.AvatarEngine, $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var LS = { cur: 'pam:cur', gal: 'pam:gal', theme: 'pam:theme', tour: 'pam:tour', opts: 'pam:opts' };

/* ---------- safe storage ---------- */
function sget(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
function sset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

/* ---------- toasts ---------- */
var ICONS = {
  success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 6v7M12 17.5v.5"/></svg>',
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.3"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 11v6M12 7v.3"/></svg>'
};
var lastToast = {};
function toast(type, title, msg, ms) {
  var key = type + title + msg, now = Date.now(); if (lastToast[key] && now - lastToast[key] < 1500) return; lastToast[key] = now;
  var box = $('#toasts'), t = document.createElement('div'); ms = ms || (type === 'error' ? 6500 : 3600);
  t.className = 'toast ' + type; t.setAttribute('role', type === 'error' ? 'alert' : 'status');
  t.innerHTML = '<div class="ic">' + (ICONS[type] || ICONS.info) + '</div><div><b></b><span></span></div><button type="button" aria-label="Dismiss">x</button><i class="bar"></i>';
  $('b', t).textContent = title; $('span', t).textContent = msg || ''; $('.bar', t).style.animationDuration = ms + 'ms';
  var gone = false; function close() { if (gone) return; gone = true; t.classList.add('out'); setTimeout(function () { t.remove(); }, 220); }
  $('button', t).onclick = close; box.appendChild(t); while (box.children.length > 4) box.firstChild.remove(); setTimeout(close, ms);
}
var errAt = 0;
window.addEventListener('error', function (e) { if (Date.now() - errAt > 4000) { errAt = Date.now(); toast('error', 'Something went wrong', (e && e.message) ? String(e.message).slice(0, 120) : 'Please try again.'); } });
window.addEventListener('unhandledrejection', function (e) { if (Date.now() - errAt > 4000) { errAt = Date.now(); toast('error', 'Action failed', (e && e.reason && e.reason.message) ? String(e.reason.message).slice(0, 120) : 'Please try again.'); } });

/* ---------- state ---------- */
var st = E.clampState(sget(LS.cur, E.DEFAULT)), hist = [], hi = -1;
var opts = Object.assign({ outline: true, transparent: false, flip: false, size: 512 }, sget(LS.opts, {}));
var tab = 'face';
var TABS = [
  { id: 'face', label: 'Face', secs: [{ k: 'face', t: 'Face shape', crop: [0, 0, 32, 32] }, { k: 'skin', t: 'Skin tone', pal: 'skin' }, { k: 'mark', t: 'Face marks', crop: [4, 4, 24, 24] }] },
  { id: 'hair', label: 'Hair', secs: [{ k: 'hair', t: 'Hair style', crop: [0, 0, 32, 32] }, { k: 'hairC', t: 'Hair colour', pal: 'hairC' }] },
  { id: 'eyes', label: 'Eyes', secs: [{ k: 'eyes', t: 'Eye style', crop: [6, 6, 20, 20] }, { k: 'eyeC', t: 'Eye colour', pal: 'eyeC' }, { k: 'brows', t: 'Eyebrows', crop: [6, 6, 20, 20] }] },
  { id: 'nose', label: 'Nose & Mouth', secs: [{ k: 'nose', t: 'Nose', crop: [8, 8, 16, 16] }, { k: 'mouth', t: 'Mouth', crop: [8, 10, 16, 16] }] },
  { id: 'beard', label: 'Beard', secs: [{ k: 'beard', t: 'Beard style', crop: [4, 8, 24, 24] }, { k: 'beardC', t: 'Beard colour', pal: 'hairC' }] },
  { id: 'glass', label: 'Glasses', secs: [{ k: 'glass', t: 'Glasses', crop: [4, 4, 24, 24] }, { k: 'glassC', t: 'Frame colour', pal: 'glassC' }] },
  { id: 'outfit', label: 'Outfit', secs: [{ k: 'outfit', t: 'Outfit style', crop: [0, 12, 32, 20] }, { k: 'outfitC', t: 'Outfit colour', pal: 'outfitC' }] },
  { id: 'hat', label: 'Hats', secs: [{ k: 'hat', t: 'Headwear', crop: [0, 0, 32, 32] }, { k: 'hatC', t: 'Headwear colour', pal: 'hatC' }] },
  { id: 'extra', label: 'Extras', secs: [{ k: 'extra', t: 'Accessories', crop: [0, 0, 32, 32] }, { k: 'pet', t: 'Companion', crop: [0, 12, 32, 20] }] },
  { id: 'bg', label: 'Backdrop', secs: [{ k: 'bgC', t: 'Backdrop colour', pal: 'bgC' }, { k: 'bgP', t: 'Pattern', crop: [0, 0, 32, 32] }, { k: 'frame', t: 'Frame', crop: [0, 0, 32, 32] }] }
];
function tabCount(t) { var n = 0; t.secs.forEach(function (s) { n += E.LEN[s.k]; }); return n; }
function sameState(a, b) { return E.KEYS.every(function (k) { return a[k] === b[k]; }); }
function commit(ns, silent) {
  ns = E.clampState(ns); if (sameState(ns, st) && hist.length) return; st = ns;
  hist = hist.slice(0, hi + 1); hist.push(Object.assign({}, st)); if (hist.length > 80) hist.shift(); hi = hist.length - 1;
  afterChange(silent);
}
function afterChange() { sset(LS.cur, st); redraw(); syncBtns(); }
function setKey(k, v) { var n = Object.assign({}, st); n[k] = v; if (k === 'hairC' && st.beardC === st.hairC) { /* keep linked beard colour */ } commit(n); }

/* ---------- drawing ---------- */
function paint(grid, cv, crop) {
  var c = crop || [0, 0, 32, 32], w = c[2], h = c[3]; if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h;
  var ctx = cv.getContext('2d'), im = ctx.createImageData(w, h), d = im.data;
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    var col = grid[y + c[1]] && grid[y + c[1]][x + c[0]], i = (y * w + x) * 4;
    if (col) { d[i] = parseInt(col.substr(1, 2), 16); d[i + 1] = parseInt(col.substr(3, 2), 16); d[i + 2] = parseInt(col.substr(5, 2), 16); d[i + 3] = 255; }
  }
  ctx.putImageData(im, 0, 0); cv.style.aspectRatio = w + ' / ' + h;
}
function cur(o) { return E.render(st, Object.assign({}, { outline: opts.outline, transparent: opts.transparent, flip: opts.flip }, o || {})); }
function redraw() {
  var g = cur(); paint(g, $('#view')); paint(E.render(st, { outline: true }), $('#logo'), [4, 0, 24, 24]);
  refreshPanel(false);
}

/* ---------- panel ---------- */
function buildTabs() {
  var bar = $('#tabs'); bar.innerHTML = '';
  TABS.forEach(function (t, i) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'tab'; b.id = 'tab-' + t.id; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'panel');
    b.setAttribute('aria-selected', t.id === tab); b.tabIndex = t.id === tab ? 0 : -1; b.innerHTML = '<span></span><small>' + tabCount(t) + '</small>'; $('span', b).textContent = t.label;
    b.onclick = function () { tab = t.id; buildTabs(); refreshPanel(true); };
    b.onkeydown = function (e) { var n = null; if (e.key === 'ArrowRight') n = (i + 1) % TABS.length; if (e.key === 'ArrowLeft') n = (i - 1 + TABS.length) % TABS.length; if (n !== null) { e.preventDefault(); tab = TABS[n].id; buildTabs(); refreshPanel(true); $('#tab-' + tab).focus(); } };
    bar.appendChild(b);
  });
}
function refreshPanel(rebuild) {
  var p = $('#panel'), t = TABS.filter(function (x) { return x.id === tab; })[0]; p.setAttribute('aria-labelledby', 'tab-' + tab);
  if (rebuild || !p.dataset.tab || p.dataset.tab !== tab) { p.dataset.tab = tab; p.innerHTML = ''; t.secs.forEach(function (s) { p.appendChild(buildSec(s)); }); }
  t.secs.forEach(function (s, si) {
    var sec = p.children[si]; if (!sec) return;
    $$('[role=radio]', sec).forEach(function (b, i) {
      var on = (i === st[s.k]); b.setAttribute('aria-checked', on); if (!s.pal) { var cv = $('canvas', b); var o = Object.assign({}, st); o[s.k] = i; paint(E.render(o, { outline: true }), cv, s.crop); }
    });
    $('.sec-h span', sec).textContent = (s.pal ? '' : (E.NAMES[s.k] ? E.NAMES[s.k][st[s.k]] : '')) || ('#' + (st[s.k] + 1));
  });
}
function buildSec(s) {
  var sec = document.createElement('div'); sec.className = 'sec';
  sec.innerHTML = '<div class="sec-h"><h3></h3><span></span></div>'; $('h3', sec).textContent = s.t + ' (' + E.LEN[s.k] + ')';
  var g = document.createElement('div'); g.className = s.pal ? 'sw-grid' : 'grid'; g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', s.t);
  var pal = s.pal ? E.DATA[s.pal] : null, names = E.NAMES[s.k];
  for (var i = 0; i < E.LEN[s.k]; i++) (function (i) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
    var label = (names && names[i]) ? names[i] : s.t + ' ' + (i + 1); b.title = label; b.setAttribute('aria-label', label);
    if (pal) { b.className = 'sw'; b.style.setProperty('--c', pal[i]); }
    else { b.className = 'opt'; b.innerHTML = '<canvas width="32" height="32"></canvas><span></span>'; $('span', b).textContent = label; }
    b.onclick = function () { setKey(s.k, i); };
    g.appendChild(b);
  })(i);
  g.onkeydown = function (e) { var items = $$('[role=radio]', g), idx = items.indexOf(document.activeElement); if (idx < 0) return; var n = null; if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = Math.min(items.length - 1, idx + 1); if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = Math.max(0, idx - 1); if (n !== null) { e.preventDefault(); items[n].focus(); } };
  sec.appendChild(g); return sec;
}

/* ---------- actions ---------- */
function syncBtns() { $('#btn-undo').disabled = hi <= 0; $('#btn-redo').disabled = hi >= hist.length - 1; $$('[data-opt]').forEach(function (b) { b.setAttribute('aria-checked', !!opts[b.dataset.opt]); }); $$('[data-size]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.size === opts.size); }); }
function undo() { if (hi <= 0) { toast('info', 'Nothing to undo', 'You are at the first change.'); return; } hi--; st = Object.assign({}, hist[hi]); afterChange(); }
function redo() { if (hi >= hist.length - 1) { toast('info', 'Nothing to redo', 'You are at the latest change.'); return; } hi++; st = Object.assign({}, hist[hi]); afterChange(); }
function randomize() { commit(E.randomState()); }
function reset() { commit(Object.assign({}, E.DEFAULT)); toast('info', 'Avatar reset', 'Back to the starter character.'); }

function cleanName() {
  var f = $('#name'), raw = f.value.trim(); f.classList.remove('bad');
  if (raw.length > 32) { f.classList.add('bad'); f.focus(); toast('error', 'Name is too long', 'Use 32 characters or fewer.'); return null; }
  return raw;
}
function fileName(raw) { var s = (raw || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, ''); return s || 'pixel-avatar'; }
function pngBlob(size, cb) {
  try {
    var g = cur(), s = size / 32, c = document.createElement('canvas'); c.width = c.height = size; var x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    for (var y = 0; y < 32; y++) for (var i = 0; i < 32; i++) if (g[y][i]) { x.fillStyle = g[y][i]; x.fillRect(i * s, y * s, s, s); }
    c.toBlob(function (b) { cb(b ? null : new Error('Could not create the image.'), b); }, 'image/png');
  } catch (e) { cb(e); }
}
function save(blob, name) {
  var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
}
function dlPNG() {
  var n = cleanName(); if (n === null) return; var size = opts.size;
  pngBlob(size, function (err, b) { if (err) { toast('error', 'Download failed', err.message); return; } save(b, fileName(n) + '-' + size + '.png'); toast('success', 'PNG saved', size + ' x ' + size + ' pixels. Check your downloads.'); });
}
function dlSVG() {
  var n = cleanName(); if (n === null) return;
  try { save(new Blob([E.toSVG(cur(), 16)], { type: 'image/svg+xml' }), fileName(n) + '.svg'); toast('success', 'SVG saved', 'Scales to any size without blur.'); } catch (e) { toast('error', 'Download failed', 'Your browser blocked the file.'); }
}
function copyImg() {
  if (!(navigator.clipboard && window.ClipboardItem)) { toast('error', 'Copy not supported', 'Use the Download PNG button instead.'); return; }
  pngBlob(512, function (err, b) { if (err) { toast('error', 'Copy failed', err.message); return; } navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(function () { toast('success', 'Image copied', 'Paste it into any chat or document.'); }, function () { toast('error', 'Copy blocked', 'Allow clipboard access or download the PNG.'); }); });
}
function code() { return E.KEYS.map(function (k) { return st[k].toString(36); }).join('.'); }
function parseCode(s) {
  var p = String(s || '').split('.'); if (p.length !== E.KEYS.length) return null; var o = {};
  for (var i = 0; i < p.length; i++) { if (!/^[0-9a-z]{1,3}$/.test(p[i])) return null; var v = parseInt(p[i], 36); if (isNaN(v) || v >= E.LEN[E.KEYS[i]]) return null; o[E.KEYS[i]] = v; }
  return o;
}
function copyLink() {
  var url = location.origin + location.pathname + '#a=' + code();
  function fallback() { var t = document.createElement('textarea'); t.value = url; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { } t.remove(); if (ok) toast('success', 'Link copied', 'Anyone with it can open this exact avatar.'); else toast('error', 'Copy failed', 'Select the address bar and copy it manually.'); }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { toast('success', 'Link copied', 'Anyone with it can open this exact avatar.'); }, fallback); else fallback();
  try { history.replaceState(null, '', '#a=' + code()); } catch (e) { }
}

/* gallery */
function gallery() { var g = sget(LS.gal, []); return Array.isArray(g) ? g.filter(function (x) { return x && x.s; }) : []; }
function saveToGallery() {
  var n = cleanName(); if (n === null) return; var g = gallery();
  if (g.length >= 12) { toast('warn', 'Gallery is full', 'Delete one saved avatar to make room (limit 12).'); return; }
  g.unshift({ n: n || 'Avatar ' + (g.length + 1), s: st, t: Date.now() });
  if (!sset(LS.gal, g)) { toast('error', 'Could not save', 'Browser storage is blocked or full. Download the PNG instead.'); return; }
  toast('success', 'Saved to gallery', 'Find it below. Stored on this device only.'); drawGallery();
}
function drawGallery() {
  var box = $('#gallery'), g = gallery(); box.innerHTML = '';
  if (!g.length) { box.className = 'empty'; box.textContent = 'Nothing saved yet. Press Save to keep your favourites here.'; return; }
  box.className = 'gal';
  g.forEach(function (it, i) {
    var d = document.createElement('div'); d.className = 'gi'; d.innerHTML = '<canvas width="32" height="32" role="button" tabindex="0"></canvas><p></p><button class="x" type="button" aria-label="Delete saved avatar">x</button>';
    $('p', d).textContent = it.n; var cv = $('canvas', d); cv.setAttribute('aria-label', 'Load ' + it.n);
    paint(E.render(E.clampState(it.s), { outline: true }), cv);
    var load = function () { commit(E.clampState(it.s)); toast('info', 'Loaded', it.n); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    cv.onclick = load; cv.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); load(); } };
    $('.x', d).onclick = function () { var a = gallery(); a.splice(i, 1); if (!sset(LS.gal, a)) toast('error', 'Could not delete', 'Browser storage is blocked.'); else { toast('info', 'Removed', it.n); drawGallery(); } };
    box.appendChild(d);
  });
}

/* theme */
function setTheme(t) { document.documentElement.dataset.theme = t; var m = $('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#1f2825' : '#dde8e1'; sset(LS.theme, t); }

/* ---------- guided tour (intro.js) ---------- */
function startTour(auto) {
  if (typeof window.introJs !== 'function') { if (!auto) toast('error', 'Guide unavailable', 'The tour could not load. Check your connection and try again.'); return; }
  var steps = [
    { element: '#stage', title: 'Your avatar', intro: 'This is your live pixel character. Every change you make shows up here instantly.' },
    { element: '#tabs', title: 'Pick a category', intro: 'Face, hair, eyes, outfit, hats and more. ' + E.TOTAL + ' parts in total. Use the arrow keys to move between tabs.' },
    { element: '#panel', title: 'Choose parts', intro: 'Tap any tile to try it. Round dots are colours. The selected part has a pink outline.' },
    { element: '#btn-random', title: 'Feeling lucky?', intro: 'Randomize builds a whole new character. Press R on your keyboard for the same thing.' },
    { element: '#hist', title: 'Undo and redo', intro: 'Went too far? Step backwards or forwards with these, or press Ctrl+Z and Ctrl+Y.' },
    { element: '#namebar', title: 'Name and save', intro: 'Give your avatar a name, then save it to your gallery. It is stored on this device only.' },
    { element: '#export', title: 'Export', intro: 'Download a crisp PNG in four sizes, a scalable SVG, copy the image, or share a link that reopens this exact avatar.' },
    { element: '#display', title: 'Display options', intro: 'Switch outlines, flip the character, or export with a transparent background.' },
    { element: '#btn-theme', title: 'Light or dark', intro: 'Pick the look that is easiest on your eyes. You can replay this tour from the guide button anytime.' }
  ];
  var done = function () { sset(LS.tour, 1); };
  try {
    var t = window.introJs().setOptions({ steps: steps, tooltipClass: 'neu', nextLabel: 'Next', prevLabel: 'Back', doneLabel: 'Finish', skipLabel: 'Skip', showProgress: false, showBullets: true, exitOnOverlayClick: false, disableInteraction: true, scrollToElement: true, scrollPadding: 60 });
    if (t.oncomplete) t.oncomplete(done); if (t.onexit) t.onexit(done); t.start();
  } catch (e) { toast('error', 'Guide failed to start', 'Please reload the page and try again.'); }
}

/* ---------- PWA ---------- */
var deferred = null;
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; $('#btn-install').hidden = false; });
window.addEventListener('appinstalled', function () { $('#btn-install').hidden = true; toast('success', 'Installed', 'Open Avatar Maker from your home screen or app list.'); });
function install() { if (!deferred) { toast('info', 'Install not available', 'Use your browser menu and choose Install or Add to Home Screen.'); return; } deferred.prompt(); deferred.userChoice.then(function (r) { if (r.outcome !== 'accepted') toast('info', 'Install skipped', 'You can install it later from the browser menu.'); deferred = null; $('#btn-install').hidden = true; }); }
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(function (r) {
      r.addEventListener('updatefound', function () { var w = r.installing; if (!w) return; w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) toast('info', 'Update ready', 'Reload the page to get the newest version.', 8000); }); });
    }).catch(function () { toast('warn', 'Offline mode unavailable', 'The app still works while you are online.'); });
  });
}
function net() { var off = !navigator.onLine; $('#net').classList.toggle('show', off); }
window.addEventListener('offline', function () { net(); toast('warn', 'You are offline', 'Everything still works. Fonts and the tour may be limited.'); });
window.addEventListener('online', function () { net(); toast('success', 'Back online', 'Connection restored.'); });

/* ---------- init ---------- */
function init() {
  if (!E || !$('#view').getContext) { toast('error', 'Canvas not supported', 'Please use a modern browser.'); return; }
  setTheme(sget(LS.theme, matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $('#total').textContent = E.TOTAL;
  var h = location.hash.match(/^#a=([^&]+)/); if (h) { var o = parseCode(h[1]); if (o) { st = E.clampState(o); setTimeout(function () { toast('info', 'Shared avatar loaded', 'Tweak it or make it your own.'); }, 400); } else setTimeout(function () { toast('error', 'Invalid share link', 'That avatar code is broken, so a starter avatar was loaded.'); }, 400); }
  hist = [Object.assign({}, st)]; hi = 0;
  buildTabs(); refreshPanel(true); redraw(); drawGallery(); syncBtns(); net();
  $('#btn-random').onclick = randomize; $('#btn-undo').onclick = undo; $('#btn-redo').onclick = redo; $('#btn-reset').onclick = reset;
  $('#btn-save').onclick = saveToGallery; $('#btn-png').onclick = dlPNG; $('#btn-svg').onclick = dlSVG; $('#btn-copy').onclick = copyImg; $('#btn-link').onclick = copyLink;
  $('#btn-theme').onclick = function () { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); };
  $('#btn-tour').onclick = function () { startTour(false); }; $('#btn-install').onclick = install;
  $('#name').addEventListener('input', function () { this.classList.remove('bad'); });
  $('#name').addEventListener('keydown', function (e) { if (e.key === 'Enter') saveToGallery(); });
  $$('[data-size]').forEach(function (b) { b.onclick = function () { opts.size = +b.dataset.size; sset(LS.opts, opts); syncBtns(); }; });
  $$('[data-opt]').forEach(function (b) { b.onclick = function () { opts[b.dataset.opt] = !opts[b.dataset.opt]; sset(LS.opts, opts); syncBtns(); redraw(); }; });
  document.addEventListener('keydown', function (e) {
    var tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return; var k = e.key.toLowerCase(), m = e.ctrlKey || e.metaKey;
    if (m && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (m && k === 'y') { e.preventDefault(); redo(); } else if (m && k === 's') { e.preventDefault(); saveToGallery(); }
    else if (!m && !e.altKey && k === 'r') randomize(); else if (!m && !e.altKey && k === 'd') dlPNG(); else if (!m && (k === '?' || k === 'h')) startTour(false);
  });
  if (!sget(LS.tour, 0)) setTimeout(function () { startTour(true); }, 1200);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
