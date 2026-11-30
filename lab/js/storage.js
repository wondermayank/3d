// IndexedDB + localStorage persistence for saved experiments, notebook entries, and discoveries

const DB_NAME = 'antigravity_science_lab_v1';
const DB_VERSION = 1;
const STORES = ['experiments', 'notes', 'discoveries', 'layout'];

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch(() => null);
  return dbPromise;
}

async function idbPut(store, item) {
  const db = await openDB();
  if (!db) {
    const arr = JSON.parse(localStorage.getItem(`aglab_${store}`) || '[]').filter(x => x.id !== item.id);
    arr.push(item);
    localStorage.setItem(`aglab_${store}`, JSON.stringify(arr));
    return item;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(item);
    tx.oncomplete = () => resolve(item);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetAll(store) {
  const db = await openDB();
  if (!db) {
    return JSON.parse(localStorage.getItem(`aglab_${store}`) || '[]');
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(store, id) {
  const db = await openDB();
  if (!db) {
    const arr = JSON.parse(localStorage.getItem(`aglab_${store}`) || '[]').filter(x => x.id !== id);
    localStorage.setItem(`aglab_${store}`, JSON.stringify(arr));
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const storage = {
  async saveExperiment(exp) {
    const record = {
      id: exp.id || `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: exp.timestamp || Date.now(),
      ...exp,
    };
    return idbPut('experiments', record);
  },
  async getExperiments() {
    const list = await idbGetAll('experiments');
    return list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  },
  async deleteExperiment(id) {
    return idbDelete('experiments', id);
  },

  async saveNote(note) {
    const record = {
      id: note.id || `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      title: note.title || 'Lab Observation',
      body: note.body || '',
      tag: note.tag || 'General',
    };
    return idbPut('notes', record);
  },
  async getNotes() {
    const list = await idbGetAll('notes');
    return list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  },
  async deleteNote(id) {
    return idbDelete('notes', id);
  },

  async unlockDiscovery(key, label) {
    return idbPut('discoveries', { id: key, label, timestamp: Date.now() });
  },
  async getDiscoveries() {
    return idbGetAll('discoveries');
  },

  async saveLayout(stations) {
    return idbPut('layout', { id: 'custom_layout', stations, timestamp: Date.now() });
  },
  async getLayout() {
    const all = await idbGetAll('layout');
    return all.find(x => x.id === 'custom_layout') || null;
  },

  getPref(key, fallback = null) {
    try {
      const val = localStorage.getItem(`aglab_pref_${key}`);
      return val !== null ? JSON.parse(val) : fallback;
    } catch {
      return fallback;
    }
  },
  setPref(key, val) {
    try {
      localStorage.setItem(`aglab_pref_${key}`, JSON.stringify(val));
    } catch {
      // ignore storage quota errors
    }
  },
};
