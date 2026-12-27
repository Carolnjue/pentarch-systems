// Document store: tables of records, in memory, persisted to IndexedDB in the browser.
export function createStore({ key, tables, seed }) {
  let db = null;
  const subs = new Set();
  let ver = 0;
  let persistTimer = null;
  let persistFn = null;
  let txDepth = 0;
  let dirty = false;
  let guardFn = null;      // throws when the signed-in user may not change data in the current context
  let auditFn = null;      // receives an entry for every create, update and delete
  let system = 0;          // >0 while seeding or running housekeeping: no guard, no audit
  const refOf = (r) => (r ? r.name || r.number || r.title || r.subject || r.code || r.desc || (r.id != null ? `#${r.id}` : '') : '');
  const audit = (e) => { if (!auditFn || system || e.table === 'audit') return; try { auditFn(e); } catch (x) { /* never block a change because logging failed */ } };
  const guard = () => { if (guardFn && !system) guardFn(); };
  const prim = (v) => v == null || ['string', 'number', 'boolean'].includes(typeof v);

  const blank = () => { const d = { meta: { seq: {}, nextId: 1, created: new Date().toISOString() }, settings: {} }; tables.forEach((t) => (d[t] = [])); return d; };

  const api = {
    get db() { return db; },
    get version() { return ver; },
    init(data) { db = data || blank(); tables.forEach((t) => { if (!db[t]) db[t] = []; }); if (!data && seed) { system++; try { api.tx(() => seed(api)); } finally { system--; } } return api; },
    reset() { db = blank(); system++; try { if (seed) api.tx(() => seed(api)); } finally { system--; } api.changed(); },
    setGuard(fn) { guardFn = fn; },
    setAuditor(fn) { auditFn = fn; },
    // run housekeeping (UI preferences, read receipts) without permission checks or audit entries
    quiet(fn) { system++; try { return fn(api); } finally { system--; } },
    log(action, detail = {}) { audit({ action, ...detail }); },
    get system() { return system > 0; },
    setPersist(fn) { persistFn = fn; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    changed() {
      if (txDepth > 0) { dirty = true; return; }
      ver++; subs.forEach((f) => f(ver));
      if (persistFn) { clearTimeout(persistTimer); persistTimer = setTimeout(() => persistFn(db), 250); }
    },
    tx(fn) {
      if (txDepth === 0) guard();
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
    insert(t, obj) { if (!txDepth) guard(); const rec = { ...obj, id: obj.id ?? api.id() }; db[t].push(rec); audit({ action: 'create', table: t, recId: rec.id, ref: refOf(rec) }); api.changed(); return rec; },
    update(t, id, patch) {
      if (!txDepth) guard();
      const r = api.get(t, id); if (!r) throw new Error(`${t} ${id} not found`);
      const p = typeof patch === 'function' ? patch(r) : patch;
      const changes = Object.keys(p).filter((k) => prim(p[k]) && prim(r[k]) && r[k] !== p[k] && !(r[k] == null && p[k] === '')).map((k) => ({ field: k, from: r[k] ?? null, to: p[k] ?? null }));
      Object.assign(r, p);
      if (changes.length) audit({ action: 'update', table: t, recId: r.id, ref: refOf(r), changes });
      api.changed(); return r;
    },
    remove(t, id) { if (!txDepth) guard(); id = +id; const i = db[t].findIndex((r) => r.id === id); if (i >= 0) { const r = db[t][i]; db[t].splice(i, 1); audit({ action: 'delete', table: t, recId: id, ref: refOf(r) }); } api.changed(); },
    seq(prefix, pad = 5) { const n = (db.meta.seq[prefix] || 0) + 1; db.meta.seq[prefix] = n; return `${prefix}${String(n).padStart(pad, '0')}`; },
    setting(k, v) { if (v === undefined) return db.settings[k]; if (!txDepth) guard(); const old = db.settings[k]; db.settings[k] = v; if (prim(v) && old !== v) audit({ action: 'update', table: 'settings', ref: k, changes: [{ field: k, from: prim(old) ? old ?? null : '…', to: v }] }); else if (!prim(v)) audit({ action: 'update', table: 'settings', ref: k }); api.changed(); return v; },
  };
  return api;
}

// IndexedDB key-value persistence (browser only)
/* Older saved demo data may hold seeded numbers from before masking: mask them on load. */ const SCRUB_OK = /^(0712936685|0729455912|0709455100|0709811400|0700000\d{3})$/; const scrubPhones = (t) => (t == null ? t : String(t).replace(/(^|[^\w.])(\+?254[\s-]?|0)([17])(\d{2})[\s-]?(\d{3})[\s-]?(\d{3})(?![\w]|[\s-]\d)/g, (m, a, p, d1, d2, d3, d4) => (SCRUB_OK.test('0' + d1 + d2 + d3 + d4) ? m : a + '0' + d1 + '\u2022\u2022 \u2022\u2022\u2022 ' + d4)));
export function idbPersistence(dbName) {
  const open = () => new Promise((res, rej) => { const r = indexedDB.open(dbName, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return {
    async load() { try { const d = await open(); return await new Promise((res) => { const q = d.transaction('kv').objectStore('kv').get('data'); q.onsuccess = () => res(q.result ? JSON.parse(scrubPhones(q.result)) : null); q.onerror = () => res(null); }); } catch { const s = localStorage.getItem(dbName); return s ? JSON.parse(s) : null; } },
    async save(data) { const s = JSON.stringify(data); try { const d = await open(); d.transaction('kv', 'readwrite').objectStore('kv').put(s, 'data'); } catch { try { localStorage.setItem(dbName, s); } catch {} } },
    async clear() { try { const d = await open(); d.transaction('kv', 'readwrite').objectStore('kv').delete('data'); } catch {} localStorage.removeItem(dbName); },
  };
}
