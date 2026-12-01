/* Planet Generator — app controller (UI, URL state, toasts, guided tour, PWA) */
import { World, STYLES, DEFAULTS, LIMITS, TREES, PLANTS } from './planet.js';
import { Walker } from './walk.js';
import { randomSeedName, clamp } from './util.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const frames = (n) => new Promise((res) => { const f = () => (--n <= 0 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
};

/* ------------------------------------------------------------------ toasts */
const toastBox = $('#toasts');
const TOAST_ICONS = {
  error: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>',
  success: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/></svg>',
};
const X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';

export function toast(message, { type = 'info', title = '', duration } = {}) {
  while (toastBox.children.length >= 3) toastBox.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  const ic = document.createElement('span');
  ic.className = 'toast-ic';
  ic.innerHTML = TOAST_ICONS[type] || TOAST_ICONS.info;
  const body = document.createElement('div');
  body.className = 'toast-body';
  if (title) { const t = document.createElement('strong'); t.textContent = title; body.append(t); }
  const msg = document.createElement('span');
  msg.textContent = message;
  body.append(msg);
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'toast-x';
  x.setAttribute('aria-label', 'Dismiss notification');
  x.innerHTML = X_ICON;
  el.append(ic, body, x);
  toastBox.append(el);
  let timer;
  const close = () => {
    clearTimeout(timer);
    el.classList.add('out');
    setTimeout(() => el.remove(), 220);
  };
  x.addEventListener('click', close);
  el.addEventListener('pointerenter', () => clearTimeout(timer));
  el.addEventListener('pointerleave', () => { timer = setTimeout(close, 2200); });
  timer = setTimeout(close, duration || (type === 'error' ? 7000 : 4200));
  return close;
}

let lastErrAt = 0;
function reportError(msg, title = 'Something went wrong') {
  const now = Date.now();
  if (now - lastErrAt < 2500) return;
  lastErrAt = now;
  toast(String(msg || 'Unknown error').slice(0, 140), { type: 'error', title });
}
window.addEventListener('error', (e) => { if (e.target && e.target !== window) return; console.error(e.error || e.message); reportError(e.message || 'Unexpected error'); });
window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); reportError((e.reason && e.reason.message) || 'A background task failed'); });

/* ------------------------------------------------------------------ state + url */
const ALL = [...TREES, ...PLANTS];
const SLIDERS = ['sea', 'mountains', 'hue', 'atmosphere', 'clouds', 'trees', 'plants', 'speed'];
const FORMAT = {
  sea: (v) => `${v}%`, mountains: (v) => `${v}%`, hue: (v) => `${v > 0 ? '+' : ''}${v}°`,
  atmosphere: (v) => `${v}%`, clouds: (v) => `${v}%`, trees: (v) => `${v}%`, plants: (v) => `${v}%`, speed: (v) => (v === 0 ? 'Off' : `${v}%`),
};
const QUERY_KEYS = { sea: 'sea', mountains: 'mt', hue: 'hue', atmosphere: 'atm', clouds: 'cl', trees: 'tr', plants: 'pl', speed: 'sp', style: 'st', species: 'sx' };

function readUrl() {
  const sp = new URLSearchParams(location.search);
  const s = { ...DEFAULTS };
  const bad = [];
  if (sp.has('seed')) {
    const t = sp.get('seed').trim().slice(0, 40);
    if (t) s.seed = t; else bad.push('seed');
  }
  for (const k of SLIDERS) {
    const q = QUERY_KEYS[k];
    if (!sp.has(q)) continue;
    const v = Number(sp.get(q));
    if (sp.get(q) !== '' && Number.isFinite(v)) s[k] = clamp(Math.round(v), LIMITS[k][0], LIMITS[k][1]); else bad.push(q);
  }
  if (sp.has('st')) { const v = sp.get('st'); if (STYLES[v]) s.style = v; else bad.push('st'); }
  if (sp.has('sx')) { const v = sp.get('sx'); if (v === 'all' || ALL.some((x) => x.id === v)) s.species = v; else bad.push('sx'); }
  return { state: s, bad, hasSeed: sp.has('seed') };
}

function toQuery(state, full) {
  const p = new URLSearchParams();
  p.set('seed', state.seed);
  for (const k of Object.keys(QUERY_KEYS)) if (full || state[k] !== DEFAULTS[k]) p.set(QUERY_KEYS[k], state[k]);
  return p.toString();
}

const initial = readUrl();
const state = { ...initial.state };

let urlTimer = 0;
function syncUrl() {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    try { history.replaceState(null, '', `${location.pathname}?${toQuery(state, false)}`); } catch (e) { /* sandboxed frame */ }
  }, 350);
}

/* ------------------------------------------------------------------ elements */
const stage = $('#stage');
const canvas = $('#gl');
const loader = $('#loader');
const seedInput = $('#seed');
const hudHint = $('#hudHint');

/* ------------------------------------------------------------------ theme */
function setTheme(t, persist = true) {
  document.documentElement.dataset.theme = t;
  const bg = t === 'dark' ? '#2b2f3a' : '#e0e5ec';
  const metas = $$('meta[name="theme-color"]');
  metas.forEach((m, i) => { if (i > 0) m.remove(); else { m.removeAttribute('media'); m.content = bg; } });
  $('#btnTheme').setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  if (persist) store.set('pg_theme', t);
}
setTheme(store.get('pg_theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), false);
$('#btnTheme').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));

/* ------------------------------------------------------------------ build controls */
// species select
(function buildSpecies() {
  const sel = $('#species');
  const opt = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; return o; };
  sel.append(opt('all', 'All species, mixed by climate'));
  const g1 = document.createElement('optgroup'); g1.label = 'Trees (30)';
  TREES.forEach((s) => g1.append(opt(s.id, s.name)));
  const g2 = document.createElement('optgroup'); g2.label = 'Plants (20)';
  PLANTS.forEach((s) => g2.append(opt(s.id, s.name)));
  sel.append(g1, g2);
  const list = $('#speciesList');
  const mk = (title, arr) => {
    const h = document.createElement('h3'); h.textContent = title;
    const ul = document.createElement('ul');
    arr.forEach((s) => { const li = document.createElement('li'); li.textContent = s.name; ul.append(li); });
    list.append(h, ul);
  };
  mk('Trees', TREES); mk('Plants', PLANTS);
})();

function paintSlider(id) {
  const el = $('#' + id);
  const min = Number(el.min), max = Number(el.max), v = Number(el.value);
  el.style.setProperty('--p', `${((v - min) / (max - min)) * 100}%`);
  $('#' + id + '-out').textContent = FORMAT[id](v);
}

function paintStyle() {
  $$('#styles .chip').forEach((c) => {
    const on = c.dataset.style === state.style;
    c.setAttribute('aria-checked', on ? 'true' : 'false');
    c.tabIndex = on ? 0 : -1;
  });
}

function paintAll() {
  seedInput.value = state.seed;
  SLIDERS.forEach((k) => { $('#' + k).value = state[k]; paintSlider(k); });
  $('#species').value = state.species;
  paintStyle();
}

/* ------------------------------------------------------------------ world */
let world, walker;
const coarse = window.matchMedia('(pointer: coarse)').matches;
const low = (coarse && Math.min(screen.width, screen.height) < 820) || (navigator.hardwareConcurrency || 8) <= 2;

function updateStats() {
  $('#statSeed').textContent = state.seed;
  const s = world && world.floraStats;
  $('#statSpecies').textContent = s ? `${s.treeSpecies + s.plantSpecies} of 50 species grow here` : 'Growing life…';
}

function fitCanvas() {
  if (!world) return;
  world.resize(canvas.clientWidth, canvas.clientHeight);
}

async function generate(seedRaw) {
  const seed = String(seedRaw).trim().slice(0, 40);
  if (!seed) {
    toast('Seed can\'t be empty. Type a word or number, or press the dice for a random one.', { type: 'error', title: 'Seed needed' });
    seedInput.value = state.seed;
    seedInput.focus();
    return false;
  }
  loader.classList.add('on');
  await frames(2);
  try {
    state.seed = seed;
    seedInput.value = seed;
    world.setSeed(seed);
  } catch (e) {
    console.error(e);
    toast('That seed could not be built, so the default planet was loaded instead.', { type: 'error', title: 'Generation failed' });
    state.seed = DEFAULTS.seed;
    seedInput.value = state.seed;
    try { world.setSeed(state.seed); } catch (e2) { console.error(e2); }
  }
  loader.classList.remove('on');
  updateStats();
  syncUrl();
  return true;
}

function setParam(k, v) {
  state[k] = v;
  world.set({ [k]: v });
  syncUrl();
}

/* ------------------------------------------------------------------ walk */
function enterWalk() {
  if (!world || walker.active) return;
  document.body.classList.add('walking');
  fitCanvas();
  const ok = walker.enter();
  if (!ok) {
    document.body.classList.remove('walking');
    fitCanvas();
    toast('There is no dry land to stand on. Lower the sea level or raise the land, then try again.', { type: 'error', title: 'Nowhere to land' });
    return;
  }
  $('#btnExitWalk').hidden = false;
  $('#joystick').hidden = !(coarse || window.innerWidth < 900);
  hudHint.textContent = coarse ? 'Left stick to move. Drag to look around.' : 'W A S D to move, Shift to run, drag to look, Esc to exit.';
  $('#btnExitWalk').focus({ preventScroll: true });
  canvas.focus({ preventScroll: true });
}

function exitWalk() {
  if (!walker.active) return;
  walker.exit();
  document.body.classList.remove('walking');
  $('#btnExitWalk').hidden = true;
  $('#joystick').hidden = true;
  hudHint.textContent = 'Drag to spin. Scroll or pinch to zoom.';
  fitCanvas();
  syncUrl();
}

/* ------------------------------------------------------------------ share + save */
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-100px;opacity:0';
    document.body.append(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

async function shareLink() {
  const url = `${location.origin}${location.pathname}?${toQuery(state, true)}`;
  const data = { title: `Planet "${state.seed}"`, text: `Look at this planet I made: ${state.seed}`, url };
  if (navigator.share && coarse) {
    try { await navigator.share(data); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  if (await copyText(url)) toast('Anyone who opens it sees this exact planet.', { type: 'success', title: 'Link copied' });
  else toast('Copy the address from your browser bar instead. It already holds this planet.', { type: 'error', title: 'Couldn\'t copy the link' });
}

function saveImage() {
  try {
    world.renderNow();
    canvas.toBlob((blob) => {
      if (!blob) { toast('The browser refused to export the picture. Try again in a moment.', { type: 'error', title: 'Couldn\'t save image' }); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `planet-${state.seed.replace(/[^\w-]+/g, '_')}.png`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('Your planet picture is in your downloads.', { type: 'success', title: 'Image saved' });
    }, 'image/png');
  } catch (e) {
    console.error(e);
    toast('Something blocked the export. Try again.', { type: 'error', title: 'Couldn\'t save image' });
  }
}

/* ------------------------------------------------------------------ guided tour */
function startTour(auto = false) {
  if (walker && walker.active) return;
  if (!window.introJs || !window.introJs.tour) { toast('The guided tour could not load. Reload the page to try again.', { type: 'error', title: 'Tour unavailable' }); return; }
  const narrow = window.innerWidth < 980;
  const pos = (p) => (narrow ? 'auto' : p);
  const defs = [
    { element: '#stage', position: pos('right'), title: 'Your planet', intro: 'Drag to spin it, scroll or pinch to zoom. Every change you make updates it live.' },
    { element: '#cardSeed', position: pos('left'), title: 'Type a seed', intro: 'Any word or number builds a planet, and the same seed always builds the same one. Press Enter to generate.' },
    { element: '#btnDice', position: pos('left'), title: 'Feeling lucky?', intro: 'The dice picks a random seed. You can also press R.' },
    { element: '#cardTerrain', position: pos('left'), title: 'Shape the land', intro: 'Raise the sea level to flood continents, push mountains higher, and slide the colour shift to repaint the world.' },
    { element: '#styles', position: pos('left'), title: 'Pick a style', intro: 'Sakura gives you pink skies with extra cherry blossom and love trees. Alien grows crystal and glowing species.' },
    { element: '#cardSky', position: pos('left'), title: 'Light up the sky', intro: 'Turn up the atmosphere glow, add clouds, or slow the spin to zero.' },
    { element: '#cardLife', position: pos('left'), title: '30 trees and 20 plants', intro: 'Each species grows where its climate fits. Choose one in the list to cover the whole planet with it, like the Cherry Blossom or the Love Tree.' },
    { element: '#btnWalk', position: pos('left'), title: 'Walk on it', intro: 'Land on the surface and explore. Use W A S D or the on-screen stick, and drag to look around.' },
    { element: '#btnShare', position: pos('left'), title: 'Share it', intro: 'Copies a link to this exact planet, sliders included. Open it anywhere to see the same world.' },
    { element: '#btnTheme', position: pos('bottom'), title: 'Light or dark', intro: 'Switch the soft-shadow theme to suit your room. You can restart this tour with the ? button.' },
  ].filter((s) => { const el = $(s.element); return el && el.getClientRects().length; });
  const tour = window.introJs.tour();
  tour.setOptions({
    steps: defs, showProgress: true, showBullets: false, nextLabel: 'Next', prevLabel: 'Back', doneLabel: 'Done', skipLabel: '×',
    hidePrev: true, exitOnOverlayClick: true, tooltipClass: 'neu-tour', scrollToElement: true, scrollPadding: 90, overlayOpacity: 0.5, disableInteraction: true,
  });
  const mark = () => store.set('pg_tour', '1');
  tour.onComplete(mark);
  tour.onExit(mark);
  tour.start();
}

/* ------------------------------------------------------------------ install + offline */
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e;
  $('#btnInstall').hidden = false;
});
$('#btnInstall').addEventListener('click', async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  try { await deferredInstall.userChoice; } catch (e) { /* ignore */ }
  deferredInstall = null;
  $('#btnInstall').hidden = true;
});
window.addEventListener('appinstalled', () => toast('Planet Generator now opens from your home screen or app list.', { type: 'success', title: 'App installed' }));
window.addEventListener('offline', () => toast('Planets still generate without a connection.', { type: 'info', title: 'You\'re offline' }));
window.addEventListener('online', () => toast('Back online.', { type: 'success', duration: 2500 }));

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker not registered:', e));
  });
}

/* ------------------------------------------------------------------ boot */
function bindControls() {
  SLIDERS.forEach((k) => {
    $('#' + k).addEventListener('input', (e) => {
      const v = Number(e.target.value);
      paintSlider(k);
      setParam(k, v);
    });
  });

  $('#styles').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    setParam('style', b.dataset.style);
    paintStyle();
  });
  $('#styles').addEventListener('keydown', (e) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const chips = $$('#styles .chip');
    const i = chips.findIndex((c) => c.dataset.style === state.style);
    const n = chips[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : chips.length - 1)) % chips.length];
    setParam('style', n.dataset.style);
    paintStyle();
    n.focus();
  });

  $('#species').addEventListener('change', (e) => {
    setParam('species', e.target.value);
    const sp = ALL.find((s) => s.id === e.target.value);
    if (sp) toast(`Planting the whole world with ${sp.name}. Pick "All species" to mix them again.`, { type: 'info', duration: 3800 });
  });

  $('#btnGenerate').addEventListener('click', () => generate(seedInput.value));
  seedInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); generate(seedInput.value); seedInput.blur(); } });
  seedInput.addEventListener('change', () => { if (seedInput.value.trim() !== state.seed) generate(seedInput.value); });
  $('#btnDice').addEventListener('click', () => generate(randomSeedName()));
  $('#btnWalk').addEventListener('click', enterWalk);
  $('#btnExitWalk').addEventListener('click', exitWalk);
  $('#btnShare').addEventListener('click', shareLink);
  $('#btnSave').addEventListener('click', saveImage);
  $('#btnTour').addEventListener('click', () => startTour(false));

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' && t.type === 'text' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    if (typing || walker.active) return;
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); generate(randomSeedName()); }
  });
}

async function boot() {
  paintAll();
  bindControls();

  try {
    world = new World(canvas, { low });
  } catch (e) {
    console.error(e);
    loader.classList.remove('on');
    $('#noGL').hidden = false;
    $$('#controls button, #controls input, #controls select').forEach((el) => { el.disabled = true; });
    toast('Your browser could not start WebGL, so planets can\'t be drawn here.', { type: 'error', title: '3D unavailable', duration: 9000 });
    return;
  }
  world.onContextLost = () => toast('The graphics driver paused the 3D view. It will resume on its own.', { type: 'error', title: 'Graphics reset' });
  world.onContextRestored = () => { toast('3D view is back.', { type: 'success', duration: 2500 }); world.setSeed(state.seed); };
  world.onRefresh = updateStats;

  walker = new Walker(world, stage, $('#joystick'));
  walker.onExit = exitWalk;

  new ResizeObserver(fitCanvas).observe(canvas);
  fitCanvas();
  world.set({ ...state });
  world.start();

  if (initial.bad.length) toast(`Some link settings weren't valid (${initial.bad.join(', ')}), so defaults were used for them.`, { type: 'info', title: 'Link adjusted', duration: 6000 });

  await generate(state.seed);
  window.__planet = { world, state, toast, walker };
  document.documentElement.classList.add('ready');

  if (!store.get('pg_tour') && !initial.hasSeed && !navigator.webdriver) setTimeout(() => startTour(true), 900);
}

boot().catch((e) => { console.error(e); loader.classList.remove('on'); reportError(e.message, 'Couldn\'t start'); });
