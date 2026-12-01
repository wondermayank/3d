/* Pixel Avatar Maker - app logic - by wondermayank (wondermayank.in) */
(function () {
'use strict';
var E = window.AvatarEngine, A = window.AvatarAnim;
var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var LS = { cur: 'pam:cur', gal: 'pam:gal', theme: 'pam:theme', tour: 'pam:tour2', opts: 'pam:opts', favs: 'pam:favs', rec: 'pam:rec' };
var GAL_MAX = 24;

/* ---------- storage ---------- */
function sget(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
function sset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function el(tag, cls) { var n = document.createElement(tag); if (cls) n.className = cls; return n; }

/* ---------- toasts ---------- */
var ICONS = {
  success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 6v7M12 17.5v.5"/></svg>',
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.3"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 11v6M12 7v.3"/></svg>'
};
var lastToast = {};
function toast(type, title, msg, ms) {
  var key = type + title + msg, now = Date.now(); if (lastToast[key] && now - lastToast[key] < 1200) return; lastToast[key] = now;
  var box = $('#toasts'), t = el('div', 'toast ' + type); ms = ms || (type === 'error' ? 6500 : 3400);
  t.setAttribute('role', type === 'error' ? 'alert' : 'status');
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
var opts = Object.assign({ outline: true, transparent: false, flip: false, size: 512, locks: {}, animKind: 'idle', animSize: 256, presetSize: 'discord', edge: 'white' }, sget(LS.opts, {}));
if (!opts.locks || typeof opts.locks !== 'object') opts.locks = {};
var favs = (function () { var f = sget(LS.favs, []); return Array.isArray(f) ? f.filter(function (x) { return typeof x === 'string'; }) : []; })();
var recent = (function () { var f = sget(LS.rec, []); return Array.isArray(f) ? f.filter(function (x) { return typeof x === 'string'; }).slice(0, 14) : []; })();
var tab = 'presets', query = '', playing = false, animTimer = null;

var TABS = [
  { id: 'presets', label: 'Presets', kind: 'presets' },
  { id: 'mood', label: 'Mood', kind: 'mood' },
  { id: 'face', label: 'Face', secs: [{ k: 'face', t: 'Face shape', crop: [0, 0, 32, 32] }, { k: 'skin', t: 'Skin tone', pal: 'skin' }, { k: 'mark', t: 'Face marks', crop: [4, 4, 24, 24] }, { k: 'scar', t: 'Scar (left or right)', crop: [4, 4, 24, 24] }] },
  { id: 'hair', label: 'Hair', secs: [{ k: 'hair', t: 'Hair style', crop: [0, 0, 32, 32] }, { k: 'hairC', t: 'Hair colour', pal: 'hairC' }] },
  { id: 'eyes', label: 'Eyes', secs: [{ k: 'eyes', t: 'Eye style', crop: [6, 6, 20, 20] }, { k: 'eyeC', t: 'Eye colour', pal: 'eyeC' }, { k: 'brows', t: 'Eyebrows', crop: [6, 6, 20, 20] }, { k: 'wink', t: 'Wink', crop: [6, 6, 20, 20] }] },
  { id: 'nose', label: 'Nose & Mouth', secs: [{ k: 'nose', t: 'Nose', crop: [8, 8, 16, 16] }, { k: 'mouth', t: 'Mouth', crop: [8, 10, 16, 16] }] },
  { id: 'beard', label: 'Beard', secs: [{ k: 'beard', t: 'Beard style', crop: [4, 8, 24, 24] }, { k: 'beardC', t: 'Beard colour', pal: 'hairC' }] },
  { id: 'glass', label: 'Glasses', secs: [{ k: 'glass', t: 'Glasses', crop: [4, 4, 24, 24] }, { k: 'glassC', t: 'Frame colour', pal: 'glassC' }] },
  { id: 'outfit', label: 'Outfit', secs: [{ k: 'outfit', t: 'Outfit style', crop: [0, 12, 32, 20] }, { k: 'outfitC', t: 'Outfit colour', pal: 'outfitC', pc: [0, 0, 32, 32] }] },
  { id: 'body', label: 'Body', secs: [{ k: 'body', t: 'View' }, { k: 'pose', t: 'Pose', full: true, crop: [0, 8, 32, 32] }, { k: 'pants', t: 'Bottoms', full: true, crop: [0, 34, 32, 22] }, { k: 'pantsC', t: 'Bottom colour', pal: 'pantsC', full: true }, { k: 'shoes', t: 'Shoes', full: true, crop: [0, 42, 32, 14] }, { k: 'shoesC', t: 'Shoe colour', pal: 'shoesC', full: true }] },
  { id: 'hat', label: 'Hats', secs: [{ k: 'hat', t: 'Headwear', crop: [0, 0, 32, 32] }, { k: 'hatC', t: 'Headwear colour', pal: 'hatC' }] },
  { id: 'extra', label: 'Extras', secs: [{ k: 'extra', t: 'Accessories', crop: [0, 0, 32, 32] }, { k: 'earL', t: 'Left ear', crop: [0, 4, 32, 28] }, { k: 'earR', t: 'Right ear', crop: [0, 4, 32, 28] }, { k: 'pet', t: 'Companion', crop: [0, 12, 32, 20] }] },
  { id: 'bg', label: 'Backdrop', secs: [{ k: 'bgC', t: 'Backdrop colour', pal: 'bgC' }, { k: 'bgP', t: 'Pattern', crop: [0, 0, 32, 32] }, { k: 'frame', t: 'Frame', crop: [0, 0, 32, 32] }] },
  { id: 'fav', label: 'Pinned', kind: 'fav' },
  { id: 'rec', label: 'Recent', kind: 'rec' }
];
var SEC = {}; TABS.forEach(function (t) { (t.secs || []).forEach(function (s) { s.tab = t.label; SEC[s.k] = s; }); });
function tabCount(t) { if (t.kind === 'presets') return E.PRESETS.length; if (t.kind === 'mood') return E.EXPR.length; if (t.kind === 'fav') return favs.length; if (t.kind === 'rec') return recent.length; var n = 0; t.secs.forEach(function (s) { n += E.LEN[s.k]; }); return n; }

function sameState(a, b) { return E.KEYS.every(function (k) { return a[k] === b[k]; }); }
function commit(ns) {
  ns = E.clampState(ns); if (sameState(ns, st) && hist.length) return; st = ns;
  hist = hist.slice(0, hi + 1); hist.push(Object.assign({}, st)); if (hist.length > 80) hist.shift(); hi = hist.length - 1; afterChange();
}
function afterChange() { sset(LS.cur, st); redraw(); syncBtns(); }
function withKey(k, v) { var n = Object.assign({}, st); n[k] = v; return n; }
function pick(k, i) { commit(withKey(k, i)); addRecent(k, i); }

/* ---------- drawing ---------- */
function paint(grid, cv, crop) {
  var c = crop || [0, 0, 32, grid.length]; c = [c[0], c[1], c[2], Math.min(c[3], grid.length - c[1])]; var w = c[2], h = c[3];
  if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h;
  var ctx = cv.getContext('2d'), im = ctx.createImageData(w, h), d = im.data;
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    var col = grid[y + c[1]] && grid[y + c[1]][x + c[0]], i = (y * w + x) * 4;
    if (col) { d[i] = parseInt(col.substr(1, 2), 16); d[i + 1] = parseInt(col.substr(3, 2), 16); d[i + 2] = parseInt(col.substr(5, 2), 16); d[i + 3] = 255; }
  }
  ctx.putImageData(im, 0, 0); cv.style.aspectRatio = w + ' / ' + h;
}
function dispOpts(extra) { return Object.assign({ outline: opts.outline, transparent: opts.transparent, flip: opts.flip }, extra || {}); }
function curOf(s, extra) { return E.render(s, dispOpts(extra)); }
function paintMain(s) {
  var g = curOf(s || st); paint(g, $('#view')); paint(g, $('#miniview'));
  paint(E.render(Object.assign({}, st, { body: 0 }), { outline: true }), $('#logo'), [4, 0, 24, 24]);
}
function redraw() { if (playing) animStart(); else paintMain(); refreshPanel(tab === 'rec' || tab === 'fav'); renderTabCounts(); }

/* ---------- colour names (for search) ---------- */
function colorName(h) {
  var r = parseInt(h.substr(1, 2), 16) / 255, g = parseInt(h.substr(3, 2), 16) / 255, b = parseInt(h.substr(5, 2), 16) / 255;
  var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)), hu = 0;
  if (d) { if (mx === r) hu = ((g - b) / d) % 6; else if (mx === g) hu = (b - r) / d + 2; else hu = (r - g) / d + 4; hu *= 60; if (hu < 0) hu += 360; }
  if (l < 0.12) return 'black'; if (l > 0.92) return 'white'; if (s < 0.14) return l < 0.35 ? 'dark gray' : (l > 0.7 ? 'light gray' : 'gray');
  var n = (hu < 15 || hu >= 345) ? 'red' : hu < 42 ? (l < 0.45 ? 'brown' : (l > 0.62 ? 'blonde' : 'orange')) : hu < 68 ? (l > 0.62 ? 'blonde' : 'yellow') : hu < 165 ? 'green' : hu < 200 ? 'teal' : hu < 255 ? 'blue' : hu < 290 ? 'purple' : 'pink';
  if (n !== 'blonde' && n !== 'brown') { if (l > 0.8) n = 'light ' + n; else if (l < 0.25) n = 'dark ' + n; }
  return n;
}

/* ---------- favourites and recent ---------- */
function fkey(k, i) { return k + ':' + i; }
function isFav(k, i) { return favs.indexOf(fkey(k, i)) >= 0; }
function toggleFav(k, i) {
  var key = fkey(k, i), at = favs.indexOf(key), on = at < 0;
  if (on) favs.unshift(key); else favs.splice(at, 1);
  if (favs.length > 60) favs.length = 60;
  if (!sset(LS.favs, favs)) toast('error', 'Could not save pin', 'Browser storage is blocked or full.');
  else toast('info', on ? 'Pinned' : 'Unpinned', on ? 'Find it in the Pinned tab.' : 'Removed from the Pinned tab.', 2200);
  $$('.cell', $('#panel')).forEach(function (c) { if (c._upd) c._upd(); }); renderTabCounts(); if (tab === 'fav') buildPanel();
}
function addRecent(k, i) { var key = fkey(k, i), at = recent.indexOf(key); if (at >= 0) recent.splice(at, 1); recent.unshift(key); if (recent.length > 14) recent.length = 14; sset(LS.rec, recent); }

/* ---------- tiles ---------- */
var pop = null;
function showPop(node, spec) {
  var p = $('#pop'); if (!p) return; var s = spec.sec, o = spec.next(); if (s && s.full) o.body = 1;
  paint(E.render(o, { outline: true }), $('#popcv'), (s && s.pc) || [0, 0, 32, Math.min(32, o.body ? 56 : 32)]);
  $('#poplb').textContent = spec.label; p.hidden = false;
  var r = node.getBoundingClientRect(), pw = p.offsetWidth, x = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left + r.width / 2 - pw / 2)), y = r.top - p.offsetHeight - 10; if (y < 8) y = r.bottom + 10;
  p.style.left = x + 'px'; p.style.top = y + 'px';
}
function hidePop() { var p = $('#pop'); if (p) p.hidden = true; }
function hoverIn(e, spec) { if (e.pointerType && e.pointerType !== 'mouse') return; if (!playing) paintMain(spec.next()); }
function hoverOut() { if (!playing) paintMain(); hidePop(); }

function tile(spec) {
  var cell = el('div', 'cell'), b = el('button'), isPal = spec.type === 'pal';
  b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
  b.setAttribute('aria-label', spec.label); b.title = spec.label;
  if (isPal) { b.className = 'sw'; b.style.setProperty('--c', E.DATA[spec.sec.pal][spec.i]); }
  else { b.className = 'opt'; b.innerHTML = '<canvas width="32" height="32"></canvas><span></span>'; $('span', b).textContent = spec.short || spec.label; }
  b.onclick = function () { spec.apply(); };
  b.addEventListener('pointerenter', function (e) { hoverIn(e, spec); if (isPal && (!e.pointerType || e.pointerType === 'mouse')) showPop(b, spec); });
  b.addEventListener('pointerleave', hoverOut);
  b.addEventListener('focus', function () { if (isPal) showPop(b, spec); });
  b.addEventListener('blur', hidePop);
  cell.appendChild(b);
  var pin = null;
  if (spec.sec && spec.type !== 'preset' && spec.type !== 'mood') {
    if (isPal) { b.addEventListener('contextmenu', function (e) { e.preventDefault(); toggleFav(spec.sec.k, spec.i); }); b.addEventListener('keydown', function (e) { if (e.key.toLowerCase() === 'f') { e.preventDefault(); toggleFav(spec.sec.k, spec.i); } }); }
    else {
      pin = el('button', 'pin'); pin.type = 'button'; pin.setAttribute('aria-label', 'Pin ' + spec.label); pin.title = 'Pin to favourites';
      pin.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/></svg>';
      pin.onclick = function (e) { e.stopPropagation(); toggleFav(spec.sec.k, spec.i); }; cell.appendChild(pin);
      b.addEventListener('keydown', function (e) { if (e.key.toLowerCase() === 'f') { e.preventDefault(); toggleFav(spec.sec.k, spec.i); } });
    }
  }
  cell._upd = function () {
    b.setAttribute('aria-checked', !!spec.check());
    if (pin) { var on = isFav(spec.sec.k, spec.i); pin.setAttribute('aria-pressed', on); pin.firstChild.style.fill = on ? 'currentColor' : 'none'; }
    if (!isPal) { var o = spec.next(); if (!(spec.sec && (spec.sec.k === 'body'))) o.body = (spec.sec && spec.sec.full) ? 1 : 0; paint(E.render(o, { outline: true }), $('canvas', b), spec.crop); }
  };
  cell._upd(); return cell;
}
function styleSpec(sec, i) {
  var names = E.NAMES[sec.k], pal = sec.pal, label = pal ? ((sec.k === 'skin' ? 'skin ' : '') + colorName(E.DATA[pal][i]) + ' ' + (i + 1)) : ((names && names[i]) || (sec.t + ' ' + (i + 1)));
  return { type: pal ? 'pal' : 'style', sec: sec, i: i, label: label, short: (names && names[i]) || label, crop: sec.crop, next: function () { return withKey(sec.k, i); }, check: function () { return st[sec.k] === i; }, apply: function () { pick(sec.k, i); } };
}
function presetSpec(i) { var p = E.PRESETS[i]; return { type: 'preset', i: i, label: p.n + ' preset', short: p.n, crop: [0, 0, 32, 32], next: function () { return Object.assign({}, p.s, { body: st.body }); }, check: function () { return false; }, apply: function () { commit(Object.assign({}, p.s, { body: st.body })); toast('info', p.n + ' applied', 'Tweak any part to make it yours.', 2400); } }; }
function moodSpec(i) {
  var n = E.EXPR[i]; return { type: 'mood', i: i, label: n + ' expression', short: n, crop: [6, 6, 20, 20], next: function () { return E.applyExpression(st, i); },
    check: function () { var o = E.applyExpression(st, i); return o.eyes === st.eyes && o.brows === st.brows && o.mouth === st.mouth && o.wink === st.wink; }, apply: function () { commit(E.applyExpression(st, i)); } };
}

/* ---------- panel ---------- */
function buildTabs() {
  var bar = $('#tabs'); bar.innerHTML = '';
  TABS.forEach(function (t, i) {
    var b = el('button', 'tab'); b.type = 'button'; b.id = 'tab-' + t.id; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'panel');
    b.setAttribute('aria-selected', t.id === tab); b.tabIndex = t.id === tab ? 0 : -1; b.innerHTML = '<span></span><small></small>'; $('span', b).textContent = t.label; $('small', b).textContent = tabCount(t);
    b.onclick = function () { setTab(t.id); };
    b.onkeydown = function (e) { var n = null; if (e.key === 'ArrowRight') n = (i + 1) % TABS.length; if (e.key === 'ArrowLeft') n = (i - 1 + TABS.length) % TABS.length; if (n !== null) { e.preventDefault(); setTab(TABS[n].id); $('#tab-' + tab).focus(); } };
    bar.appendChild(b);
  });
}
function renderTabCounts() { TABS.forEach(function (t) { var b = $('#tab-' + t.id); if (b) $('small', b).textContent = tabCount(t); }); }
function setTab(id) { tab = id; if (query) { query = ''; $('#search').value = ''; } buildTabs(); buildPanel(); var a = $('#tab-' + id); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest', inline: 'center' }); }

function lockBtn(k) {
  var b = el('button', 'lock'); b.type = 'button'; b.setAttribute('aria-pressed', !!opts.locks[k]);
  b.title = 'Lock this part so Randomize keeps it'; b.setAttribute('aria-label', 'Lock ' + (SEC[k] ? SEC[k].t : k) + ' during randomize');
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path class="sh" d="M8 11V8a4 4 0 018 0v3"/></svg><span></span>';
  var set = function () { var on = !!opts.locks[k]; b.setAttribute('aria-pressed', on); $('span', b).textContent = on ? 'Locked' : 'Lock'; };
  b.onclick = function () { opts.locks[k] = !opts.locks[k]; if (!opts.locks[k]) delete opts.locks[k]; sset(LS.opts, opts); set(); toast('info', opts.locks[k] ? 'Locked' : 'Unlocked', opts.locks[k] ? 'Randomize will keep this part.' : 'Randomize can change this part again.', 2000); };
  set(); return b;
}
function buildSec(s) {
  var sec = el('div', 'sec'), head = el('div', 'sec-h'), h3 = el('h3'); h3.textContent = s.t + ' (' + E.LEN[s.k] + ')';
  head.appendChild(h3); head.appendChild(lockBtn(s.k)); sec.appendChild(head);
  var g = el('div', s.pal ? 'sw-grid' : 'grid'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', s.t);
  for (var i = 0; i < E.LEN[s.k]; i++) g.appendChild(tile(styleSpec(s, i)));
  g.onkeydown = function (e) { var items = $$('[role=radio]', g), idx = items.indexOf(document.activeElement); if (idx < 0) return; var n = null; if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = Math.min(items.length - 1, idx + 1); if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = Math.max(0, idx - 1); if (n !== null) { e.preventDefault(); items[n].focus(); } };
  sec.appendChild(g);
  if (s.pal) { var hint = el('p', 'hint'); hint.textContent = 'Hover to preview. Right-click or press F on a colour to pin it.'; sec.appendChild(hint); }
  return sec;
}
function gridOf(specs, cls) { var g = el('div', cls || 'grid'); g.setAttribute('role', 'radiogroup'); specs.forEach(function (sp) { g.appendChild(tile(sp)); }); return g; }
function titled(t, node, note) { var sec = el('div', 'sec'), head = el('div', 'sec-h'), h = el('h3'); h.textContent = t; head.appendChild(h); if (note) { var s = el('span'); s.textContent = note; head.appendChild(s); } sec.appendChild(head); sec.appendChild(node); return sec; }
function listFor(keys) {
  var p = $('#panel'), styles = [], pals = [];
  keys.forEach(function (key) { var a = key.split(':'), s = SEC[a[0]], i = +a[1]; if (!s || isNaN(i) || i < 0 || i >= E.LEN[a[0]]) return; var sp = styleSpec(s, i); (sp.type === 'pal' ? pals : styles).push(sp); });
  if (styles.length) { styles.forEach(function (sp) { sp.short = sp.sec.t.split(' ')[0] + ': ' + sp.short; }); p.appendChild(titled('Parts', gridOf(styles))); }
  if (pals.length) p.appendChild(titled('Colours', gridOf(pals, 'sw-grid')));
  return styles.length + pals.length;
}
var INDEX = null;
function searchIndex() {
  if (INDEX) return INDEX; INDEX = [];
  TABS.forEach(function (t) {
    if (t.kind === 'presets') E.PRESETS.forEach(function (p, i) { INDEX.push({ kind: 'preset', i: i, hay: ('preset starter character ' + p.n).toLowerCase() }); });
    if (t.kind === 'mood') E.EXPR.forEach(function (n, i) { INDEX.push({ kind: 'mood', i: i, hay: ('mood expression face ' + n).toLowerCase() }); });
    (t.secs || []).forEach(function (s) { var pal = s.pal ? E.DATA[s.pal] : null, names = E.NAMES[s.k]; for (var i = 0; i < E.LEN[s.k]; i++) { var nm = pal ? colorName(pal[i]) : ((names && names[i]) || ''); INDEX.push({ kind: 'part', s: s, i: i, hay: (t.label + ' ' + s.t + ' ' + nm + (pal ? ' colour color swatch' : '')).toLowerCase() }); } });
  });
  return INDEX;
}
function buildPanel() {
  var p = $('#panel'), t = TABS.filter(function (x) { return x.id === tab; })[0]; p.innerHTML = ''; p.dataset.key = query ? 'q:' + query : tab;
  p.setAttribute('aria-labelledby', 'tab-' + tab);
  if (query) {
    var toks = query.split(/\s+/).filter(Boolean), hits = searchIndex().filter(function (e) { return toks.every(function (k) { return e.hay.indexOf(k) >= 0; }); }), shown = hits.slice(0, 90), st1 = [], pl = [];
    var note = el('p', 'hint'); note.textContent = hits.length ? (hits.length + ' match' + (hits.length > 1 ? 'es' : '') + (hits.length > 90 ? ', showing the first 90. Try a longer search.' : '.')) : 'No parts match "' + query + '". Try a colour, a part name, or words like hat, hair, shoes.'; p.appendChild(note);
    shown.forEach(function (e) { var sp = e.kind === 'preset' ? presetSpec(e.i) : e.kind === 'mood' ? moodSpec(e.i) : styleSpec(e.s, e.i); if (e.kind === 'part') sp.short = e.s.t.split(' ')[0] + ': ' + sp.short; (sp.type === 'pal' ? pl : st1).push(sp); });
    if (st1.length) p.appendChild(gridOf(st1)); if (pl.length) p.appendChild(titled('Colours', gridOf(pl, 'sw-grid')));
    return;
  }
  if (t.kind === 'presets') { p.appendChild(titled('Starter characters', gridOf(E.PRESETS.map(function (_, i) { return presetSpec(i); })), 'Tap one, then tweak it')); }
  else if (t.kind === 'mood') { p.appendChild(titled('Expressions', gridOf(E.EXPR.map(function (_, i) { return moodSpec(i); })), 'Sets eyes, brows and mouth together')); }
  else if (t.kind === 'fav') { if (!favs.length) { var e1 = el('p', 'empty'); e1.textContent = 'Nothing pinned yet. Tap the star on any part, or right-click a colour, to keep it here.'; p.appendChild(e1); } else listFor(favs); }
  else if (t.kind === 'rec') { if (!recent.length) { var e2 = el('p', 'empty'); e2.textContent = 'Parts you pick will show up here so you can jump back to them.'; p.appendChild(e2); } else listFor(recent); }
  else t.secs.forEach(function (s) { p.appendChild(buildSec(s)); });
}
function refreshPanel(rebuild) { if (rebuild) buildPanel(); else $$('.cell', $('#panel')).forEach(function (c) { if (c._upd) c._upd(); }); }

/* ---------- history and basic actions ---------- */
function syncBtns() {
  $$('#btn-undo,#m-undo').forEach(function (b) { b.disabled = hi <= 0; }); $('#btn-redo').disabled = hi >= hist.length - 1;
  $$('[data-opt]').forEach(function (b) { b.setAttribute('aria-checked', !!opts[b.dataset.opt]); });
  $$('[data-size]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.size === opts.size); });
  $$('[data-body]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.body === st.body); });
  var n = Object.keys(opts.locks).length; $('#lockinfo').textContent = n ? n + ' locked' : '';
  ['anim-kind', 'anim-size', 'preset-size', 'print-edge'].forEach(function (id) { var map = { 'anim-kind': 'animKind', 'anim-size': 'animSize', 'preset-size': 'presetSize', 'print-edge': 'edge' }, e = $('#' + id); if (e) e.value = String(opts[map[id]]); });
}
function undo() { if (hi <= 0) { toast('info', 'Nothing to undo', 'You are at the first change.'); return; } hi--; st = Object.assign({}, hist[hi]); afterChange(); }
function redo() { if (hi >= hist.length - 1) { toast('info', 'Nothing to redo', 'You are at the latest change.'); return; } hi++; st = Object.assign({}, hist[hi]); afterChange(); }
function randomize() { commit(E.randomState(st, opts.locks)); }
function reset() { commit(Object.assign({}, E.DEFAULT, { body: st.body })); toast('info', 'Avatar reset', 'Back to the starter character.'); }

/* ---------- animation preview ---------- */
function animStart() {
  animStop(); var fr = E.frames(st, opts.animKind, dispOpts()), i = 0;
  (function tick() { paint(fr.grids[i], $('#view')); paint(fr.grids[i], $('#miniview')); animTimer = setTimeout(tick, fr.delays[i]); i = (i + 1) % fr.grids.length; })();
}
function animStop() { clearTimeout(animTimer); animTimer = null; }
function togglePlay() { playing = !playing; $('#btn-play').setAttribute('aria-pressed', playing); $('#btn-play').textContent = playing ? 'Stop preview' : 'Preview'; if (playing) animStart(); else { animStop(); paintMain(); } }

/* ---------- export helpers ---------- */
function cleanName() {
  var f = $('#name'), raw = f.value.trim(); f.classList.remove('bad');
  if (raw.length > 32) { f.classList.add('bad'); f.focus(); toast('error', 'Name is too long', 'Use 32 characters or fewer.'); return null; }
  return raw;
}
function fileName(raw) { var s = (raw || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, ''); return s || 'pixel-avatar'; }
function toBlob(cv, type) { return new Promise(function (res, rej) { try { cv.toBlob(function (b) { b ? res(b) : rej(new Error('Your browser could not create the image.')); }, type || 'image/png'); } catch (e) { rej(e); } }); }
function u8(blob) { return blob.arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
function save(blob, name) { var a = el('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }
function drawGrid(ctx, grid, ox, oy, s, crop) {
  var c = crop || [0, 0, 32, grid.length]; for (var y = 0; y < c[3]; y++) for (var x = 0; x < c[2]; x++) { var col = grid[y + c[1]] && grid[y + c[1]][x + c[0]]; if (col) { ctx.fillStyle = col; ctx.fillRect(ox + x * s, oy + y * s, s, s); } }
}
function widthCanvas(grid, px) { var s = px / 32, cv = el('canvas'); cv.width = px; cv.height = Math.round(grid.length * s); var x = cv.getContext('2d'); x.imageSmoothingEnabled = false; drawGrid(x, grid, 0, 0, s); return cv; }
function squareCanvas(grid, size, bg, margin, crop) {
  var c = crop || [0, 0, 32, grid.length], cv = el('canvas'); cv.width = cv.height = size; var x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, size, size); }
  var avail = size * (1 - 2 * (margin || 0)), s = Math.max(1, Math.floor(avail / Math.max(c[2], c[3])));
  drawGrid(x, grid, Math.floor((size - c[2] * s) / 2), Math.floor((size - c[3] * s) / 2), s, crop); return cv;
}
function busy(btn, fn) {
  if (btn.disabled) return; var label = btn.textContent; btn.disabled = true; btn.setAttribute('aria-busy', 'true');
  Promise.resolve().then(fn).catch(function (e) { toast('error', 'Export failed', (e && e.message) ? e.message : 'Please try again.'); }).then(function () { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = label; });
}
function bgHex() { return E.DATA.bgC[st.bgC]; }

function dlPNG() { var n = cleanName(); if (n === null) return; var size = opts.size; toBlob(widthCanvas(curOf(st), size)).then(function (b) { save(b, fileName(n) + '-' + size + '.png'); toast('success', 'PNG saved', size + ' px wide. Check your downloads.'); }, function (e) { toast('error', 'Download failed', e.message); }); }
function dlSVG() { var n = cleanName(); if (n === null) return; try { save(new Blob([E.toSVG(curOf(st), 16)], { type: 'image/svg+xml' }), fileName(n) + '.svg'); toast('success', 'SVG saved', 'Scales to any size without blur.'); } catch (e) { toast('error', 'Download failed', 'Your browser blocked the file.'); } }
function copyImg() {
  if (!(navigator.clipboard && window.ClipboardItem)) { toast('error', 'Copy not supported', 'Use the Download PNG button instead.'); return; }
  toBlob(widthCanvas(curOf(st), 512)).then(function (b) { return navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); }).then(function () { toast('success', 'Image copied', 'Paste it into any chat or document.'); }, function () { toast('error', 'Copy blocked', 'Allow clipboard access or download the PNG.'); });
}
function code() { return E.KEYS.map(function (k) { return st[k].toString(36); }).join('.'); }
function parseCode(s) {
  var p = String(s || '').split('.'); if (p.length < 23 || p.length > E.KEYS.length) return null; var o = {};
  for (var i = 0; i < p.length; i++) { if (!/^[0-9a-z]{1,3}$/.test(p[i])) return null; var v = parseInt(p[i], 36); if (isNaN(v) || v >= E.LEN[E.KEYS[i]]) return null; o[E.KEYS[i]] = v; }
  return o;
}
function copyLink() {
  var url = location.origin + location.pathname + '#a=' + code();
  function fb() { var t = el('textarea'); t.value = url; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { } t.remove(); if (ok) toast('success', 'Link copied', 'Anyone with it can open this exact avatar.'); else toast('error', 'Copy failed', 'Copy the address bar manually.'); }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { toast('success', 'Link copied', 'Anyone with it can open this exact avatar.'); }, fb); else fb();
  try { history.replaceState(null, '', '#a=' + code()); } catch (e) { }
}

/* ---------- studio exports ---------- */
var PSIZES = { discord: ['Discord avatar', 512], github: ['GitHub avatar', 500], x: ['X / Twitter', 400], instagram: ['Instagram', 320], youtube: ['YouTube', 800], telegram: ['Telegram sticker', 512], favicon: ['Favicon pack', 0] };
function dlPreset() {
  var n = cleanName(); if (n === null) return; var key = opts.presetSize, P = PSIZES[key], base = fileName(n);
  return busy($('#btn-preset'), function () {
    if (key === 'favicon') {
      var g = E.render(Object.assign({}, st, { body: 0 }), dispOpts()), src = el('canvas'); paint(g, src, [4, 0, 24, 24]); var sizes = [16, 32, 48, 64, 180, 192, 512], files = [];
      return sizes.reduce(function (p, sz) { return p.then(function () { var cv = el('canvas'); cv.width = cv.height = sz; var x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, sz, sz); return toBlob(cv).then(u8).then(function (d) { files.push({ name: 'favicon-' + sz + '.png', data: d }); }); }); }, Promise.resolve())
        .then(function () { save(new Blob([A.zip(files)], { type: 'application/zip' }), base + '-favicons.zip'); toast('success', 'Favicon pack saved', '7 PNG sizes from 16 to 512 px.'); });
    }
    var tg = key === 'telegram', grid = E.render(st, dispOpts(tg ? { transparent: true, sticker: true } : {})), bg = (tg || opts.transparent) ? null : bgHex();
    return toBlob(squareCanvas(grid, P[1], bg, tg ? 0.04 : 0)).then(function (b) { save(b, base + '-' + key + '-' + P[1] + '.png'); toast('success', P[0] + ' saved', P[1] + ' x ' + P[1] + ' px, ready to upload.'); });
  });
}
function deflate(data) { var cs = new CompressionStream('deflate'), w = cs.writable.getWriter(); w.write(data); w.close(); return new Response(cs.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
function dlGIF() { var n = cleanName(); if (n === null) return; busy($('#btn-gif'), function () { var fr = E.frames(st, opts.animKind, dispOpts()); save(new Blob([A.encodeGIF(fr.grids, fr.delays, opts.animSize / 32)], { type: 'image/gif' }), fileName(n) + '-' + opts.animKind + '.gif'); toast('success', 'GIF saved', opts.animSize + ' px, loops forever.'); }); }
function dlAPNG() {
  var n = cleanName(); if (n === null) return; if (typeof CompressionStream === 'undefined') { toast('error', 'APNG not supported', 'This browser cannot compress images. Try the GIF export.'); return; }
  busy($('#btn-apng'), function () { var fr = E.frames(st, opts.animKind, dispOpts()); return A.encodeAPNG(fr.grids, fr.delays, opts.animSize / 32, deflate).then(function (d) { save(new Blob([d], { type: 'image/png' }), fileName(n) + '-' + opts.animKind + '.png'); toast('success', 'APNG saved', 'Animated PNG with full colour and transparency.'); }); });
}
function dlSheet() {
  var n = cleanName(); if (n === null) return; busy($('#btn-sheet'), function () {
    var fr = E.frames(st, 'idle', dispOpts()), s = opts.animSize / 32, fw = opts.animSize, fh = Math.round(fr.grids[0].length * s), cv = el('canvas'); cv.width = fw * fr.grids.length; cv.height = fh; var x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    fr.grids.forEach(function (g, i) { drawGrid(x, g, i * fw, 0, s); });
    var atlas = { name: fileName(n), image: 'sheet.png', frameWidth: fw, frameHeight: fh, frames: fr.grids.length, layout: 'horizontal', delaysMs: fr.delays, animation: 'idle (bounce and blink)', loop: true, transparentBackground: !!opts.transparent };
    return toBlob(cv).then(u8).then(function (d) { var enc = new TextEncoder(); save(new Blob([A.zip([{ name: 'sheet.png', data: d }, { name: 'atlas.json', data: enc.encode(JSON.stringify(atlas, null, 2)) }, { name: 'idle.gif', data: A.encodeGIF(fr.grids, fr.delays, s) }])], { type: 'application/zip' }), fileName(n) + '-spritesheet.zip'); toast('success', 'Sprite sheet saved', fr.grids.length + ' frames, atlas.json and a GIF preview inside.'); });
  });
}
function dlStickers() {
  var n = cleanName(); if (n === null) return; busy($('#btn-stickers'), function () {
    var base = fileName(n), files = [];
    return E.STICKERS.reduce(function (p, name) { return p.then(function () { var s2 = E.applyExpression(st, E.EXPR.indexOf(name)); var g = E.render(s2, dispOpts({ transparent: true, sticker: true })); return toBlob(squareCanvas(g, 512, null, 0.04)).then(u8).then(function (d) { files.push({ name: base + '-' + name.toLowerCase() + '.png', data: d }); }); }); }, Promise.resolve())
      .then(function () { save(new Blob([A.zip(files)], { type: 'application/zip' }), base + '-stickers.zip'); toast('success', 'Sticker pack saved', '6 expressions, 512 px each, with a white border.'); });
  });
}
function dlPrint() {
  var n = cleanName(); if (n === null) return; busy($('#btn-print'), function () {
    var grid = curOf(st), size = 4096, cv = el('canvas'); cv.width = cv.height = size; var x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    if (opts.edge === 'white') { x.fillStyle = '#ffffff'; x.fillRect(0, 0, size, size); }
    var s = Math.floor(size * 0.84 / Math.max(32, grid.length)); drawGrid(x, grid, Math.floor((size - 32 * s) / 2), Math.floor((size - grid.length * s) / 2), s);
    return toBlob(cv).then(u8).then(function (d) { save(new Blob([A.addDPI(d, 300)], { type: 'image/png' }), fileName(n) + '-print-4096.png'); toast('success', 'Print file saved', '4096 px at 300 dpi, about 13.6 inches square.'); });
  });
}

/* ---------- gallery and backup ---------- */
function gallery() { var g = sget(LS.gal, []); return Array.isArray(g) ? g.filter(function (x) { return x && x.s; }) : []; }
function saveToGallery() {
  var n = cleanName(); if (n === null) return; var g = gallery();
  if (g.length >= GAL_MAX) { toast('warn', 'Gallery is full', 'Delete one saved avatar to make room (limit ' + GAL_MAX + ').'); return; }
  g.unshift({ n: n || 'Avatar ' + (g.length + 1), s: st, t: Date.now() });
  if (!sset(LS.gal, g)) { toast('error', 'Could not save', 'Browser storage is blocked or full. Export a backup or download the PNG instead.'); return; }
  toast('success', 'Saved to gallery', 'Stored on this device only.'); drawGallery();
}
function drawGallery() {
  var box = $('#gallery'), g = gallery(); box.innerHTML = '';
  if (!g.length) { box.className = 'empty'; box.textContent = 'Nothing saved yet. Press Save to keep your favourites here.'; return; }
  box.className = 'gal';
  g.forEach(function (it, i) {
    var d = el('div', 'gi'); d.innerHTML = '<canvas width="32" height="32" role="button" tabindex="0"></canvas><p></p><button class="x" type="button" aria-label="Delete saved avatar">x</button>';
    $('p', d).textContent = it.n; var cv = $('canvas', d); cv.setAttribute('aria-label', 'Load ' + it.n); paint(E.render(Object.assign({}, E.clampState(it.s), { body: 0 }), { outline: true }), cv);
    var load = function () { commit(E.clampState(it.s)); toast('info', 'Loaded', it.n); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    cv.onclick = load; cv.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); load(); } };
    $('.x', d).onclick = function () { var a = gallery(); a.splice(i, 1); if (!sset(LS.gal, a)) toast('error', 'Could not delete', 'Browser storage is blocked.'); else { toast('info', 'Removed', it.n); drawGallery(); } };
    box.appendChild(d);
  });
}
function exportBackup() {
  var data = { app: 'pixel-avatar-maker', version: 2, exported: new Date().toISOString(), current: st, gallery: gallery(), pinned: favs, settings: { outline: opts.outline, flip: opts.flip, transparent: opts.transparent, size: opts.size, locks: opts.locks } };
  try { save(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), 'pixel-avatar-backup-' + new Date().toISOString().slice(0, 10) + '.json'); toast('success', 'Backup saved', gallery().length + ' saved avatars, pins and settings inside.'); } catch (e) { toast('error', 'Backup failed', 'Your browser blocked the download.'); }
}
function importBackup(file) {
  if (!file) return; if (file.size > 2 * 1024 * 1024) { toast('error', 'File too large', 'Backups should be under 2 MB.'); return; }
  var r = new FileReader(); r.onerror = function () { toast('error', 'Could not read file', 'Please pick the backup again.'); };
  r.onload = function () {
    var d; try { d = JSON.parse(String(r.result)); } catch (e) { toast('error', 'Not a valid backup', 'That file is not readable JSON.'); return; }
    if (!d || d.app !== 'pixel-avatar-maker' || typeof d.version !== 'number') { toast('error', 'Wrong file', 'This is not a Pixel Avatar Maker backup.'); return; }
    var added = 0, g = gallery(), seen = {}; g.forEach(function (x) { seen[JSON.stringify(E.clampState(x.s)) + x.n] = 1; });
    (Array.isArray(d.gallery) ? d.gallery : []).forEach(function (it) { if (!it || typeof it.s !== 'object' || it.s === null || typeof it.n !== 'string') return; var s = E.clampState(it.s), nm = it.n.replace(/[^\w .-]/g, '').slice(0, 32) || 'Imported', k = JSON.stringify(s) + nm; if (seen[k] || g.length >= GAL_MAX) return; seen[k] = 1; g.push({ n: nm, s: s, t: +it.t || Date.now() }); added++; });
    if (added && !sset(LS.gal, g)) { toast('error', 'Could not store avatars', 'Browser storage is blocked or full.'); return; }
    var pinned = 0; (Array.isArray(d.pinned) ? d.pinned : []).forEach(function (k) { var a = String(k).split(':'); if (SEC[a[0]] && /^\d+$/.test(a[1]) && +a[1] < E.LEN[a[0]] && favs.indexOf(k) < 0 && favs.length < 60) { favs.push(k); pinned++; } }); if (pinned) sset(LS.favs, favs);
    var s2 = d.settings || {}; ['outline', 'flip', 'transparent'].forEach(function (k) { if (typeof s2[k] === 'boolean') opts[k] = s2[k]; }); if ([256, 512, 1024, 2048].indexOf(s2.size) >= 0) opts.size = s2.size;
    if (s2.locks && typeof s2.locks === 'object') { opts.locks = {}; Object.keys(s2.locks).forEach(function (k) { if (E.LEN[k] && s2.locks[k]) opts.locks[k] = true; }); } sset(LS.opts, opts);
    if (d.current && typeof d.current === 'object') commit(E.clampState(d.current)); else afterChange();
    drawGallery(); renderTabCounts(); if (tab === 'fav' || query) buildPanel(); else if (tab) buildPanel();
    toast('success', 'Backup imported', added + ' new avatar' + (added === 1 ? '' : 's') + ', ' + pinned + ' pin' + (pinned === 1 ? '' : 's') + '.');
  };
  r.readAsText(file);
}

/* ---------- theme, tour, PWA ---------- */
function setTheme(t) { document.documentElement.dataset.theme = t; var m = $('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#1f2825' : '#dde8e1'; sset(LS.theme, t); }
function startTour(auto) {
  if (typeof window.introJs !== 'function') { if (!auto) toast('error', 'Guide unavailable', 'The tour could not load. Check your connection and try again.'); return; }
  var steps = [
    { element: '#stage', title: 'Your avatar', intro: 'Your live pixel character. Hover any part on the right to preview it here before you commit. Switch between Bust and Full body under the picture.' },
    { element: '#search', title: 'Search all ' + E.TOTAL + ' parts', intro: 'Type a part or a colour, like "pink hair", "wizard", "boots" or "blue". Matching tiles appear instantly.' },
    { element: '#tabs', title: 'Categories', intro: 'Start with Presets or Mood for one-tap looks, then fine tune Face, Hair, Outfit, Body and more. Pinned and Recent keep your favourite parts close.' },
    { element: '#panel', title: 'Choose parts', intro: 'Tap a tile to use it. Use the star to pin a part. Use the Lock button on a section so Randomize leaves it alone.' },
    { element: '#btn-random', title: 'Randomize', intro: 'Builds a new character but keeps anything you locked. Press R for the same thing.' },
    { element: '#hist', title: 'Undo and redo', intro: 'Step backwards or forwards, or press Ctrl+Z and Ctrl+Y.' },
    { element: '#namebar', title: 'Name and save', intro: 'Name your avatar, then save it to the gallery. It stays on this device.' },
    { element: '#export', title: 'Quick export', intro: 'Download PNG or SVG, copy the image, or copy a link that reopens this exact avatar.' },
    { element: '#studio', title: 'Studio export', intro: 'Profile picture sizes, animated GIF or APNG, sprite sheets, a 6-sticker pack, print-ready 4096 px files and JSON backups.' },
    { element: '#btn-theme', title: 'Light or dark', intro: 'Pick what is comfortable. You can replay this guide any time from the Guide button.' }
  ].filter(function (s) { var n = $(s.element); return n && n.offsetParent !== null; });
  var done = function () { sset(LS.tour, 1); };
  try { var t = window.introJs().setOptions({ steps: steps, tooltipClass: 'neu', nextLabel: 'Next', prevLabel: 'Back', doneLabel: 'Finish', skipLabel: 'Skip', showProgress: false, showBullets: true, exitOnOverlayClick: false, disableInteraction: true, scrollToElement: true, scrollPadding: 60 }); if (t.oncomplete) t.oncomplete(done); if (t.onexit) t.onexit(done); t.start(); }
  catch (e) { toast('error', 'Guide failed to start', 'Please reload the page and try again.'); }
}
var deferred = null;
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; $('#btn-install').hidden = false; });
window.addEventListener('appinstalled', function () { $('#btn-install').hidden = true; toast('success', 'Installed', 'Open Avatar Maker from your home screen or app list.'); });
function install() { if (!deferred) { toast('info', 'Install not available', 'Use your browser menu and choose Install or Add to Home Screen.'); return; } deferred.prompt(); deferred.userChoice.then(function (r) { if (r.outcome !== 'accepted') toast('info', 'Install skipped', 'You can install it later from the browser menu.'); deferred = null; $('#btn-install').hidden = true; }); }
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(function (r) { r.addEventListener('updatefound', function () { var w = r.installing; if (!w) return; w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) toast('info', 'Update ready', 'Reload the page to get the newest version.', 8000); }); }); }).catch(function () { toast('warn', 'Offline mode unavailable', 'The app still works while you are online.'); });
  });
}
function net() { $('#net').classList.toggle('show', !navigator.onLine); }
window.addEventListener('offline', function () { net(); toast('warn', 'You are offline', 'Everything still works. Fonts and the tour may be limited.'); });
window.addEventListener('online', function () { net(); toast('success', 'Back online', 'Connection restored.'); });

/* ---------- init ---------- */
function bindSelect(id, key, num) { var e = $('#' + id); e.onchange = function () { opts[key] = num ? +e.value : e.value; sset(LS.opts, opts); if (playing && (key === 'animKind')) animStart(); }; }
function init() {
  if (!E || !A || !$('#view').getContext) { toast('error', 'Canvas not supported', 'Please use a modern browser.'); return; }
  setTheme(sget(LS.theme, matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $('#total').textContent = E.TOTAL; $$('.total-n').forEach(function (n) { n.textContent = E.TOTAL; });
  var h = location.hash.match(/^#a=([^&]+)/);
  if (h) { var o = parseCode(h[1]); if (o) { st = E.clampState(Object.assign({}, E.DEFAULT, o)); setTimeout(function () { toast('info', 'Shared avatar loaded', 'Tweak it or make it your own.'); }, 400); } else setTimeout(function () { toast('error', 'Invalid share link', 'That avatar code is broken, so your last avatar was loaded.'); }, 400); }
  hist = [Object.assign({}, st)]; hi = 0;
  buildTabs(); buildPanel(); paintMain(); drawGallery(); syncBtns(); net();
  var on = function (id, fn) { $('#' + id).onclick = fn; };
  on('btn-random', randomize); on('m-random', randomize); on('btn-undo', undo); on('m-undo', undo); on('btn-redo', redo); on('btn-reset', reset);
  on('btn-save', saveToGallery); on('m-save', saveToGallery); on('btn-png', dlPNG); on('m-png', dlPNG); on('btn-svg', dlSVG); on('btn-copy', copyImg); on('btn-link', copyLink);
  on('btn-theme', function () { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); });
  on('btn-tour', function () { startTour(false); }); on('btn-install', install);
  on('btn-preset', dlPreset); on('btn-play', togglePlay); on('btn-gif', dlGIF); on('btn-apng', dlAPNG); on('btn-sheet', dlSheet); on('btn-stickers', dlStickers); on('btn-print', dlPrint);
  on('btn-backup', exportBackup); on('btn-import', function () { $('#file-import').click(); }); $('#file-import').onchange = function () { importBackup(this.files[0]); this.value = ''; };
  bindSelect('anim-kind', 'animKind'); bindSelect('anim-size', 'animSize', true); bindSelect('preset-size', 'presetSize'); bindSelect('print-edge', 'edge');
  $('#name').addEventListener('input', function () { this.classList.remove('bad'); });
  $('#name').addEventListener('keydown', function (e) { if (e.key === 'Enter') saveToGallery(); });
  var t = null; $('#search').addEventListener('input', function () { clearTimeout(t); var v = this.value; t = setTimeout(function () { query = v.trim().toLowerCase(); buildPanel(); }, 120); });
  $$('[data-size]').forEach(function (b) { b.onclick = function () { opts.size = +b.dataset.size; sset(LS.opts, opts); syncBtns(); }; });
  $$('[data-opt]').forEach(function (b) { b.onclick = function () { opts[b.dataset.opt] = !opts[b.dataset.opt]; sset(LS.opts, opts); syncBtns(); redraw(); }; });
  $$('[data-body]').forEach(function (b) { b.onclick = function () { commit(withKey('body', +b.dataset.body)); }; });
  document.addEventListener('keydown', function (e) {
    var tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return; var k = e.key.toLowerCase(), m = e.ctrlKey || e.metaKey;
    if (m && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (m && k === 'y') { e.preventDefault(); redo(); } else if (m && k === 's') { e.preventDefault(); saveToGallery(); }
    else if (!m && !e.altKey && k === 'r') randomize(); else if (!m && !e.altKey && k === 'd') dlPNG(); else if (!m && (k === '?' || k === 'h')) startTour(false); else if (!m && k === '/') { e.preventDefault(); $('#search').focus(); }
  });
  if ('IntersectionObserver' in window) { new IntersectionObserver(function (en) { $('#mini').classList.toggle('show', !en[0].isIntersecting); }, { threshold: 0.05 }).observe($('#stage')); }
  if (!sget(LS.tour, 0)) setTimeout(function () { startTour(true); }, 1200);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
