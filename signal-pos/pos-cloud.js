/* Signal POS — cloud sync with Supabase.
   Each device keeps a full local copy (works offline) and syncs record-by-record:
   changed records are pushed (debounced), other tills' changes are pulled every 15 s.
   Devices pair with a secret shop code; the database only accepts calls that carry it.
   Stock levels are rebuilt from the append-only movement ledger, so two tills selling
   at the same time never overwrite each other's stock. Receipt / PO / repair numbers come
   from blocks reserved on the server, so tills never issue the same number. */
(() => {
  'use strict';
  const API = 'https://obotclzyijhvpjzyserk.supabase.co/rest/v1/rpc/';
  const KEY = 'sb_publishable_7xGvOnc_KZaeVOhzweNK8g_H2JXS3rM'; // publishable key: safe in the browser; every function checks the shop code
  const KINDS = ['users', 'products', 'units', 'sales', 'held', 'customers', 'suppliers', 'pos', 'moves', 'repairs', 'shifts', 'audit'];
  const NUMS = ['sale', 'po', 'repair', 'refund'];
  const CLOUD_NS = 'signal-pos-cloud';
  const CFG = Kit.store('signal-pos-cloud-cfg'), HASH = Kit.store('signal-pos-cloud-hash');
  const ERR = {
    unauthorized: 'That shop code was not recognised.', rate_limited: 'Too many cloud shops were created from this network today. Try again tomorrow.',
    invalid_name: 'Enter a shop name (1–80 characters).', invalid_row: 'Some data could not be uploaded.', bad_batch: 'Upload batch rejected.'
  };

  let cfg = CFG.get('cfg', null);
  let hashes = HASH.get('h', {});
  const status = { mode: cfg ? 'cloud' : 'local', state: cfg ? 'idle' : 'local', pending: 0, lastSync: cfg?.lastSync || null, error: '' };
  const subs = new Set(), appliedSubs = new Set();
  const emit = () => subs.forEach((f) => { try { f(status); } catch { /* ignore */ } });
  const saveCfg = () => CFG.set('cfg', cfg);
  const saveHashes = () => HASH.set('h', hashes);

  async function rpc(fn, args) {
    let r;
    try { r = await fetch(API + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) }); }
    catch { const e = new Error("Can't reach the cloud — check the internet connection."); e.code = 'network'; throw e; }
    if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch { /* ignore */ } const e = new Error(m === 'shop_full' ? 'This cloud shop has reached its record limit.' : `Cloud error (${r.status}).`); e.code = m || r.status; throw e; }
    const j = await r.json();
    if (j && j.ok === false) { const e = new Error(ERR[j.error] || j.error); e.code = j.error; throw e; }
    return j;
  }
  const auth = () => ({ p_shop: cfg.shopId, p_key: cfg.key });
  const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + '.' + s.length.toString(36); };
  const deviceId = () => `d-${Kit.uid()}`;

  /* ---------- record mapping ---------- */
  function entities(db) {
    const m = new Map();
    m.set('meta|settings', { k: 'meta', i: 'settings', d: db.settings });
    for (const k of KINDS) for (const x of db[k] || []) {
      let d = x; if (k === 'products') { const { stock, ...rest } = x; d = rest; } // stock is derived from moves
      m.set(`${k}|${x.id}`, { k, i: x.id, d });
    }
    return m;
  }
  function apply(db, r) {
    if (r.k === 'meta') { if (r.i === 'settings' && !r.x && r.d) db.settings = r.d; return; }
    const arr = db[r.k]; if (!arr) return;
    const idx = arr.findIndex((x) => x.id === r.i);
    if (r.x) { if (idx >= 0) arr.splice(idx, 1); return; }
    const d = r.k === 'products' ? { stock: 0, ...r.d } : r.d;
    if (idx >= 0) arr[idx] = d; else arr.push(d);
  }
  function skeleton() {
    const now = Date.now();
    return { v: POS.VERSION, created: now, updated: now, settings: {}, users: [], products: [], units: [], sales: [], held: [], customers: [], suppliers: [], pos: [], moves: [], repairs: [], shifts: [], audit: [], seq: { sale: 10000, po: 100, repair: 500, refund: 0 } };
  }
  function fixSeq(db) {
    const max = (arr, f) => arr.reduce((a, x) => Math.max(a, f(x) || 0), 0);
    db.seq.sale = Math.max(db.seq.sale || 0, max(db.sales, (s) => s.no));
    db.seq.po = Math.max(db.seq.po || 0, max(db.pos, (o) => o.no));
    db.seq.repair = Math.max(db.seq.repair || 0, max(db.repairs, (r) => r.no));
    db.seq.refund = Math.max(db.seq.refund || 0, max(db.sales.flatMap((s) => s.refunds), (r) => r.no));
  }

  /* ---------- push / pull ---------- */
  let pushing = false, again = false, pushTimer = null;
  function schedulePush(ms = 900) { if (!cfg) return; clearTimeout(pushTimer); pushTimer = setTimeout(push, ms); }
  async function push() {
    if (!cfg) return; if (pushing) { again = true; return; }
    pushing = true;
    try {
      const m = entities(POS.db); const rows = []; const next = {};
      for (const [key, e] of m) { const h = fnv(JSON.stringify(e.d)); if (hashes[key] !== h) { rows.push(e); next[key] = h; } }
      for (const key of Object.keys(hashes)) if (!m.has(key)) { const cut = key.indexOf('|'); rows.push({ k: key.slice(0, cut), i: key.slice(cut + 1), x: true }); next[key] = null; }
      status.pending = rows.length; if (rows.length) { status.state = 'syncing'; emit(); }
      for (let i = 0; i < rows.length; i += 400) {
        const batch = rows.slice(i, i + 400);
        await rpc('pos_push', { ...auth(), p_device: cfg.device, p_rows: batch });
        batch.forEach((r) => { const key = `${r.k}|${r.i}`; if (next[key] === null) delete hashes[key]; else hashes[key] = next[key]; });
        saveHashes(); status.pending = rows.length - i - batch.length; emit();
      }
      status.state = 'synced'; status.error = ''; status.lastSync = cfg.lastSync = Date.now(); saveCfg();
    } catch (e) { fail(e); }
    finally { pushing = false; emit(); if (again) { again = false; schedulePush(200); } }
  }
  async function pull(full = false) {
    if (!cfg) return 0;
    let applied = 0, more = true, local = null;
    while (more) {
      const j = await rpc('pos_pull', { ...auth(), p_since: cfg.lastRev || 0 });
      const db = POS.db;
      for (const r of j.rows) {
        cfg.lastRev = Math.max(cfg.lastRev || 0, r.r);
        if (!full && r.v === cfg.device) continue;
        const key = `${r.k}|${r.i}`;
        if (!full) { // an unsynced local edit of the same record wins; it is pushed next
          local = local || entities(db); const le = local.get(key);
          if (le && hashes[key] !== fnv(JSON.stringify(le.d))) continue;
        }
        apply(db, r);
        if (r.x) delete hashes[key]; else hashes[key] = fnv(JSON.stringify(r.k === 'products' ? stripStock(r.d) : r.d));
        applied++;
      }
      more = j.more;
    }
    saveCfg(); saveHashes();
    if (applied) { POS.recomputeStock(); fixSeq(POS.db); POS.save({ fromCloud: true }); appliedSubs.forEach((f) => f(applied)); }
    return applied;
  }
  const stripStock = (d) => { const { stock, ...rest } = d || {}; return rest; };
  function fail(e) { status.state = e.code === 'network' || navigator.onLine === false ? 'offline' : 'error'; status.error = e.message; emit(); }
  async function syncNow() {
    if (!cfg) return;
    try { status.state = 'syncing'; emit(); await pull(); await push(); refillAll(); } catch (e) { fail(e); }
  }

  /* ---------- server-reserved document numbers ---------- */
  const refilling = {};
  async function refill(kind, min) {
    if (!cfg || refilling[kind]) return; refilling[kind] = true;
    try {
      const j = await rpc('pos_reserve', { ...auth(), p_kind: kind, p_n: 25, p_min: min || 0 });
      const b = (cfg.blocks = cfg.blocks || {})[kind] || (cfg.blocks[kind] = { next: 1, end: 0, q: [] });
      if (b.next > b.end) { b.next = j.start; b.end = j.end; } else b.q.push({ start: j.start, end: j.end });
      saveCfg();
    } catch { /* retried on next use */ } finally { refilling[kind] = false; }
  }
  function refillAll() { if (!cfg) return; NUMS.forEach((k) => { const b = cfg.blocks?.[k]; if (!b || b.end - b.next < 5) refill(k, POS.db.seq[k] || 0); }); }
  POS.setNumberHook((kind, cur) => {
    if (!cfg) return null;
    const b = cfg.blocks?.[kind];
    if (b && b.next > b.end && b.q?.length) { const n = b.q.shift(); b.next = n.start; b.end = n.end; }
    if (!b || b.next > b.end) { refill(kind, cur); return null; } // offline fallback: next local number
    const n = b.next++; saveCfg();
    if (b.end - b.next < 5 && !b.q?.length) refill(kind, Math.max(cur, n));
    return n;
  });

  /* ---------- lifecycle ---------- */
  let timer = null;
  function start() {
    stop();
    timer = setInterval(() => { if (cfg && document.visibilityState === 'visible') syncNow(); }, 15000);
    syncNow();
  }
  function stop() { clearInterval(timer); timer = null; }
  POS.onChange((o) => { if (cfg && !o.fromCloud) schedulePush(); });
  window.addEventListener('online', () => syncNow());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });

  function switchToCloud(data, keepSession) {
    POS.setStore(CLOUD_NS); POS.adopt(data); saveCfg(); saveHashes();
    if (!keepSession) try { sessionStorage.removeItem('signal-pos:user'); } catch { /* ignore */ }
    status.mode = 'cloud'; status.state = 'idle'; emit();
  }
  async function createShop(name, data) {
    const j = await rpc('pos_create_shop', { p_name: name });
    const copy = JSON.parse(JSON.stringify(data || POS.db));
    copy.settings.shopName = name;
    cfg = { shopId: j.shop_id, key: j.key, name, device: deviceId(), lastRev: 0, blocks: {}, created: Date.now(), lastSync: null };
    hashes = {};
    switchToCloud(copy, !data);
    await Promise.all(NUMS.map((k) => refill(k, copy.seq[k] || 0)));
    await push();
    if (status.state !== 'synced') throw new Error(`Shop created but the upload did not finish (${status.error}). It will retry automatically.`);
    POS.log('cloud', `Created cloud shop “${name}”`); POS.save();
    start(); return code();
  }
  function parseCode(text) {
    const m = String(text || '').trim().match(/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(SPOS-[0-9A-F]{32})$/i);
    if (!m) throw new Error('That is not a shop code. It looks like “xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.SPOS-…” — paste the whole code.');
    return { shopId: m[1].toLowerCase(), key: `SPOS-${m[2].slice(5).toUpperCase()}` };
  }
  async function joinShop(text) {
    const { shopId, key } = parseCode(text);
    const prev = cfg; cfg = { shopId, key, name: '', device: deviceId(), lastRev: 0, blocks: {}, created: Date.now(), lastSync: null };
    try {
      const info = await rpc('pos_shop_info', auth());
      if (!info.records) throw new Error('This shop has no data yet. If it was created a moment ago, wait a few seconds and try again.');
      cfg.name = info.name; hashes = {};
      switchToCloud(skeleton());
      await pull(true);
      if (!POS.db.users.length) throw new Error('This shop is still uploading — try again in a few seconds.');
      fixSeq(POS.db); POS.recomputeStock(); POS.save({ fromCloud: true });
      start(); refillAll(); return cfg.name;
    } catch (e) { if (status.mode === 'cloud') await disconnect(true); else cfg = prev; throw e; }
  }
  async function disconnect(silent) {
    stop(); clearTimeout(pushTimer);
    cfg = null; hashes = {}; CFG.clear(); HASH.clear(); Kit.store(CLOUD_NS).clear();
    try { sessionStorage.removeItem('signal-pos:user'); } catch { /* ignore */ }
    POS.setStore('signal-pos'); POS.load();
    status.mode = 'local'; status.state = 'local'; status.pending = 0; status.error = ''; if (!silent) emit();
  }
  async function deleteShop() { await rpc('pos_delete_shop', auth()); await disconnect(); }
  const code = () => (cfg ? `${cfg.shopId}.${cfg.key}` : '');
  const info = () => (cfg ? rpc('pos_shop_info', auth()) : Promise.resolve(null));

  // boot: pick the cloud copy before the app loads data
  if (cfg) {
    POS.setStore(CLOUD_NS);
    if (!POS.hasStored()) { cfg = null; CFG.clear(); HASH.clear(); POS.setStore('signal-pos'); status.mode = 'local'; status.state = 'local'; }
    else document.addEventListener('DOMContentLoaded', start);
  }

  window.Cloud = {
    status, isCloud: () => !!cfg, name: () => cfg?.name || '', device: () => cfg?.device || '', code, info,
    onStatus: (f) => subs.add(f), onApplied: (f) => appliedSubs.add(f),
    createShop, joinShop, disconnect, deleteShop, syncNow, parseCode
  };
})();
