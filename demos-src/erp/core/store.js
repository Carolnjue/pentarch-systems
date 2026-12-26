// Document store: tables of records, in memory, persisted to IndexedDB in the browser.
export function createStore({ key, tables, seed }) {
  let db = null;
  const subs = new Set();
  let ver = 0;
  let persistTimer = null;
  let persistFn = null;
  let txDepth = 0;
  let dirty = false;

  const blank = () => { const d = { meta: { seq: {}, nextId: 1, created: new Date().toISOString() }, settings: {} }; tables.forEach((t) => (d[t] = [])); return d; };

  const api = {
    get db() { return db; },
    get version() { return ver; },
    init(data) { db = data || blank(); tables.forEach((t) => { if (!db[t]) db[t] = []; }); if (!data && seed) { api.tx(() => seed(api)); } return api; },
    reset() { db = blank(); if (seed) api.tx(() => seed(api)); api.changed(); },
    setPersist(fn) { persistFn = fn; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    changed() {
      if (txDepth > 0) { dirty = true; return; }
      ver++; subs.forEach((f) => f(ver));
      if (persistFn) { clearTimeout(persistTimer); persistTimer = setTimeout(() => persistFn(db), 250); }
    },
    tx(fn) {
      txDepth++;
      let res;
      const snapshot = txDepth === 1 ? JSON.stringify(db) : null;
      try { res = fn(api); } catch (e) { txDepth--; if (snapshot) { db = JSON.parse(snapshot); dirty = false; } throw e; }
      txDepth--;
      if (txDepth === 0) { dirty = false; api.changed(); }
      return res;
    },
    id() { return db.meta.nextId++; },
    all(t) { return db[t]; },
    get(t, id) { if (id == null || id === '') return null; id = +id; return db[t].find((r) => r.id === id) || null; },
    find(t, fn) { return db[t].find(fn) || null; },
    where(t, fn) { return db[t].filter(fn); },
    insert(t, obj) { const rec = { ...obj, id: obj.id ?? api.id() }; db[t].push(rec); api.changed(); return rec; },
    update(t, id, patch) { const r = api.get(t, id); if (!r) throw new Error(`${t} ${id} not found`); Object.assign(r, typeof patch === 'function' ? patch(r) : patch); api.changed(); return r; },
    remove(t, id) { id = +id; const i = db[t].findIndex((r) => r.id === id); if (i >= 0) db[t].splice(i, 1); api.changed(); },
    seq(prefix, pad = 5) { const n = (db.meta.seq[prefix] || 0) + 1; db.meta.seq[prefix] = n; return `${prefix}${String(n).padStart(pad, '0')}`; },
    setting(k, v) { if (v === undefined) return db.settings[k]; db.settings[k] = v; api.changed(); return v; },
  };
  return api;
}

// IndexedDB key-value persistence (browser only)
export function idbPersistence(dbName) {
  const open = () => new Promise((res, rej) => { const r = indexedDB.open(dbName, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return {
    async load() { try { const d = await open(); return await new Promise((res) => { const q = d.transaction('kv').objectStore('kv').get('data'); q.onsuccess = () => res(q.result ? JSON.parse(q.result) : null); q.onerror = () => res(null); }); } catch { const s = localStorage.getItem(dbName); return s ? JSON.parse(s) : null; } },
    async save(data) { const s = JSON.stringify(data); try { const d = await open(); d.transaction('kv', 'readwrite').objectStore('kv').put(s, 'data'); } catch { try { localStorage.setItem(dbName, s); } catch {} } },
    async clear() { try { const d = await open(); d.transaction('kv', 'readwrite').objectStore('kv').delete('data'); } catch {} localStorage.removeItem(dbName); },
  };
}
