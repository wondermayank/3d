/*!
 * Tiny neumorphic toast system (success / info / warning / error).
 * By WonderMayank — https://wondermayank.in
 */
const ICONS = {
  success: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  error: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v6m0 3.6v.1" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  warning: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5l8.5 14.5h-17z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10v4m0 2.6v.1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v5.2m0-8.8v.1" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
};

const DEFAULT_TIME = { success: 4500, info: 5000, warning: 8000, error: 10000 };
const MAX_VISIBLE = 4;

let host = null;
const live = new Map();

function ensureHost() {
  if (host && document.body.contains(host)) return host;
  host = document.getElementById('toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toasts';
    document.body.appendChild(host);
  }
  host.setAttribute('aria-live', 'polite');
  host.setAttribute('aria-relevant', 'additions');
  return host;
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function dismiss(id) {
  const t = live.get(id);
  if (t) t.close();
}

/**
 * toast({ type, title, message, hint, timeout, id, actions:[{label, onClick}] })
 * Returns the toast id.
 */
export function toast(opts) {
  const type = ICONS[opts.type] ? opts.type : 'info';
  const id = opts.id || `${type}:${opts.title || ''}:${opts.message || ''}`;
  if (live.has(id)) live.get(id).close(true);

  const root = ensureHost();
  while (root.children.length >= MAX_VISIBLE) {
    const first = root.firstElementChild;
    const key = first && first.dataset.id;
    if (key && live.has(key)) live.get(key).close(true); else first.remove();
  }

  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.dataset.id = id;
  el.setAttribute('role', type === 'error' || type === 'warning' ? 'alert' : 'status');
  const timeout = opts.timeout === 0 ? 0 : (opts.timeout || (opts.actions && opts.actions.length ? 15000 : DEFAULT_TIME[type]));

  el.innerHTML = `
    <span class="toast-icon">${ICONS[type]}</span>
    <div class="toast-body">
      ${opts.title ? `<strong class="toast-title">${esc(opts.title)}</strong>` : ''}
      ${opts.message ? `<p class="toast-msg">${esc(opts.message)}</p>` : ''}
      ${opts.hint ? `<p class="toast-hint">${esc(opts.hint)}</p>` : ''}
      <div class="toast-actions"></div>
    </div>
    <button class="toast-close" type="button" aria-label="Dismiss notification">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
    </button>
    ${timeout ? '<span class="toast-bar"></span>' : ''}`;

  let timer = 0;
  let remaining = timeout;
  let startedAt = 0;
  let closed = false;
  const bar = el.querySelector('.toast-bar');

  const close = (instant) => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    live.delete(id);
    if (instant) { el.remove(); return; }
    el.classList.add('toast-out');
    setTimeout(() => el.remove(), 260);
  };
  const start = () => {
    if (!timeout) return;
    startedAt = Date.now();
    timer = setTimeout(() => close(), remaining);
    if (bar) bar.style.animationPlayState = 'running';
  };
  const pause = () => {
    if (!timeout) return;
    clearTimeout(timer);
    remaining -= Date.now() - startedAt;
    if (bar) bar.style.animationPlayState = 'paused';
  };

  if (bar) bar.style.animationDuration = timeout + 'ms';
  el.querySelector('.toast-close').addEventListener('click', () => close());
  const actionsHost = el.querySelector('.toast-actions');
  (opts.actions || []).forEach((a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-action';
    b.textContent = a.label;
    b.addEventListener('click', () => { try { a.onClick && a.onClick(); } finally { close(); } });
    actionsHost.appendChild(b);
  });
  if (!actionsHost.children.length) actionsHost.remove();
  el.addEventListener('mouseenter', pause);
  el.addEventListener('mouseleave', start);
  el.addEventListener('focusin', pause);
  el.addEventListener('focusout', start);

  live.set(id, { close });
  root.appendChild(el);
  start();
  return id;
}

export const toastError = (title, message, hint) => toast({ type: 'error', title, message, hint });
export const toastSuccess = (title, message) => toast({ type: 'success', title, message });
export const toastInfo = (title, message) => toast({ type: 'info', title, message });
export const toastWarn = (title, message, hint) => toast({ type: 'warning', title, message, hint });
