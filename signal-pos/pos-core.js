/* Signal POS — data model, demo data and business rules. Data lives in this browser (localStorage) and can sync to Supabase via pos-cloud.js. */
(() => {
  'use strict';
  const VERSION = 1;
  let S = Kit.store('signal-pos');
  const DAY = 864e5;
  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
  const day0 = (d = Date.now()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const uid = Kit.uid;

  /* ---------- constants ---------- */
  const DEFAULT_SETTINGS = { shopName: 'Signal Mobile', branch: 'Wasfi Al-Tal St. (Gardens), Amman', phone: '06 555 0123', taxNo: 'Sales tax no. 012345678', currency: 'JD', taxRate: 16, pricesIncludeTax: true, receiptFooter: 'Thank you for shopping with us! Devices can be exchanged within 7 days with the receipt and original box.', earnRate: 1, pointValue: 0.01, cashierDiscount: 10, leadDays: 7, coverDays: 21, defaultFloat: 100, autoLock: 0 };
  const CATS = [
    { id: 'phones', label: 'Phones' }, { id: 'tablets', label: 'Tablets' }, { id: 'wearables', label: 'Wearables' },
    { id: 'audio', label: 'Audio' }, { id: 'accessories', label: 'Accessories' }, { id: 'parts', label: 'Repair parts' },
    { id: 'sim', label: 'SIM & top-up' }, { id: 'services', label: 'Services' }
  ];
  const CAT = Object.fromEntries(CATS.map((c) => [c.id, c.label]));
  const PAY = { cash: 'Cash', card: 'Card', cliq: 'CliQ', credit: 'Store credit', points: 'Loyalty points', tradein: 'Trade-in', deposit: 'Repair deposit' };
  const ROLES = { owner: 'Owner', manager: 'Manager', cashier: 'Cashier' };
  const PERMS = {
    owner: '*',
    manager: ['sell', 'discount', 'price', 'refund', 'cost', 'inventory', 'purchasing', 'reports', 'customers', 'credit', 'repairs', 'shift', 'buyin', 'backup'],
    cashier: ['sell', 'customers', 'repairs', 'shift']
  };
  const PERM_LABEL = {
    discount: 'Give a discount above the cashier limit', price: 'Override a selling price', refund: 'Process a refund or return',
    cost: 'View cost and profit', inventory: 'Change inventory', purchasing: 'Manage purchasing', reports: 'Open reports',
    credit: 'Adjust store credit', buyin: 'Buy a used device', backup: 'Back up or restore data', settings: 'Change settings', staff: 'Manage staff'
  };
  const REPAIR = [
    { id: 'received', label: 'Received' }, { id: 'diagnosing', label: 'Diagnosing' }, { id: 'waiting', label: 'Waiting for parts' },
    { id: 'repairing', label: 'In repair' }, { id: 'ready', label: 'Ready for pickup' }, { id: 'collected', label: 'Collected' }, { id: 'cancelled', label: 'Cancelled' }
  ];
  const UNIT_STATUS = { in_stock: 'In stock', sold: 'Sold', defective: 'Defective', missing: 'Missing', returned_supplier: 'Returned to supplier' };
  const MOVE = { opening: 'Opening stock', sale: 'Sale', refund: 'Customer return', receive: 'PO received', adjust: 'Adjustment', count: 'Stock count', 'trade-in': 'Trade-in', 'buy-in': 'Bought from customer', repair: 'Used in repair', 'repair-return': 'Returned from repair', status: 'Unit status change' };

  /* ---------- small helpers ---------- */
  function sha256(ascii) { // compact synchronous SHA-256 (PINs are hashed, never stored in plain text)
    const rot = (v, a) => (v >>> a) | (v << (32 - a));
    const pow = Math.pow, max = pow(2, 32); let i, j, out = '';
    const words = [], bitLen = ascii.length * 8; let hash = [], k = [], pc = 0; const comp = {};
    for (let c = 2; pc < 64; c++) if (!comp[c]) { for (i = 0; i < 313; i += c) comp[i] = c; hash[pc] = (pow(c, 0.5) * max) | 0; k[pc++] = (pow(c, 1 / 3) * max) | 0; }
    hash = hash.slice(0, 8);
    ascii += '\x80'; while (ascii.length % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii.length; i++) { j = ascii.charCodeAt(i); if (j >> 8) return ''; words[i >> 2] |= j << ((3 - i) % 4) * 8; }
    words[words.length] = (bitLen / max) | 0; words[words.length] = bitLen;
    for (j = 0; j < words.length;) {
      const w = words.slice(j, j += 16); const old = hash; hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
        const t1 = hash[7] + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + k[i] +
          (w[i] = i < 16 ? (w[i] | 0) : (w[i - 16] + (rot(w15, 7) ^ rot(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rot(w2, 17) ^ rot(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(t1 + t2) | 0].concat(hash); hash[4] = (hash[4] + t1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
    }
    for (i = 0; i < 8; i++) for (j = 3; j + 1; j--) { const b = (hash[i] >> (j * 8)) & 255; out += (b < 16 ? '0' : '') + b.toString(16); }
    return out;
  }
  const pinHash = (userId, pin) => sha256(`signal-pos|${userId}|${pin}`);
  function luhnOk(num) {
    if (!/^\d{15}$/.test(num)) return false;
    let s = 0; for (let i = 0; i < 15; i++) { let d = +num[14 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } s += d; } return s % 10 === 0;
  }
  function luhnDigit(body) { let s = 0; for (let i = 0; i < body.length; i++) { let d = +body[body.length - 1 - i]; if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; } s += d; } return String((10 - (s % 10)) % 10); }
  function eanDigit(body12) { let s = 0; for (let i = 0; i < 12; i++) s += +body12[i] * (i % 2 ? 3 : 1); return String((10 - (s % 10)) % 10); }
  function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- state ---------- */
  let db = null;
  const listeners = new Set();
  const ss = { get(k) { try { return sessionStorage.getItem(`signal-pos:${k}`); } catch { return null; } }, set(k, v) { try { v == null ? sessionStorage.removeItem(`signal-pos:${k}`) : sessionStorage.setItem(`signal-pos:${k}`, v); } catch { /* ignore */ } } };

  function save(opts) { db.updated = Date.now(); S.set('db', db); listeners.forEach((fn) => fn(opts || {})); }
  function setStore(ns) { S = Kit.store(ns); }
  const hasStored = () => { const d = S.get('db', null); return !!(d && d.v === VERSION); };
  function adopt(data) { db = data; S.set('db', db); }
  // stock is derived from the append-only movement ledger, so concurrent tills never lose an update
  function recomputeStock() { const by = {}; db.moves.forEach((m) => { by[m.productId] = (by[m.productId] || 0) + m.qty; }); db.products.forEach((p) => { if (!p.serialized && !p.service) p.stock = by[p.id] || 0; }); }
  let numberHook = null;
  function emptyShop({ shopName, ownerName, pin }) {
    const now = Date.now(); const id = uid();
    return { v: VERSION, created: now, updated: now, settings: { ...DEFAULT_SETTINGS, shopName, branch: '', phone: '', taxNo: '' },
      users: [{ id, name: ownerName, role: 'owner', color: '#4f46e5', active: true, created: now, pinHash: pinHash(id, pin) }],
      products: [], units: [], sales: [], held: [], customers: [], suppliers: [], pos: [], moves: [], repairs: [], shifts: [], audit: [{ id: uid(), at: now, userId: id, action: 'settings', detail: 'Shop created' }],
      seq: { sale: 10000, po: 100, repair: 500, refund: 0 } };
  }
  function load() { const d = S.get('db', null); db = d && d.v === VERSION ? d : seed(); if (!d || d.v !== VERSION) S.set('db', db); return db; }
  function reset() { S.clear(); ss.set('user', null); db = seed(); S.set('db', db); listeners.forEach((fn) => fn()); }
  function replace(data) {
    if (!data || data.v !== VERSION || !Array.isArray(data.products) || !Array.isArray(data.sales) || !Array.isArray(data.users)) throw new Error('This file is not a Signal POS backup.');
    db = data; save();
  }

  const find = (list, id) => db[list].find((x) => x.id === id);
  const product = (id) => find('products', id);
  const customer = (id) => (id ? find('customers', id) : null);
  const user = (id) => find('users', id);
  const supplier = (id) => (id ? find('suppliers', id) : null);
  const unit = (id) => find('units', id);
  const unitByImei = (imei) => db.units.find((u) => u.imei === imei || u.imei2 === imei);
  const unitsOf = (pid, status = 'in_stock') => db.units.filter((u) => u.productId === pid && (!status || u.status === status));
  const stockOf = (p) => (p.service ? Infinity : p.serialized ? unitsOf(p.id).length : p.stock);
  const nextNo = (kind) => { const h = numberHook && numberHook(kind, db.seq[kind] || 0); db.seq[kind] = h || (db.seq[kind] || 0) + 1; return db.seq[kind]; };
  const saleNo = (n) => `S-${n}`; const poNo = (n) => `PO-${n}`; const repNo = (n) => `R-${n}`;

  /* ---------- session & permissions ---------- */
  function currentUser() { const id = ss.get('user'); const u = id && user(id); return u && u.active ? u : null; }
  function login(userId, pin) { const u = user(userId); if (!u || !u.active || u.pinHash !== pinHash(u.id, pin)) return null; ss.set('user', u.id); log('login', `${u.name} signed in`, u.id); save(); return u; }
  function logout() { const u = currentUser(); if (u) { log('lock', `${u.name} locked the register`, u.id); save(); } ss.set('user', null); }
  function can(perm, u = currentUser()) { if (!u) return false; const p = PERMS[u.role]; return p === '*' || p.includes(perm); }
  function checkPin(pin, perm) { return db.users.find((u) => u.active && u.pinHash === pinHash(u.id, pin) && can(perm, u)) || null; }

  function log(action, detail, by) { db.audit.push({ id: uid(), at: Date.now(), userId: by || currentUser()?.id || null, action, detail }); if (db.audit.length > 1500) db.audit.splice(0, db.audit.length - 1500); }
  function move(m) { db.moves.push({ id: uid(), at: m.at || Date.now(), productId: m.productId, qty: m.qty, type: m.type, ref: m.ref || '', note: m.note || '', unitId: m.unitId || null, userId: m.userId || currentUser()?.id || null }); }

  /* ---------- cart maths ---------- */
  function cartTotals(cart) {
    const set = db.settings, rate = set.taxRate / 100, incl = set.pricesIncludeTax;
    const lines = cart.lines.map((l) => ({ ...l, gross: r2(l.price * l.qty - (l.disc || 0)) }));
    const gross = r2(sum(lines, (l) => l.gross));
    let cd = 0;
    if (cart.disc && cart.disc.value > 0) cd = cart.disc.type === 'pct' ? r2(gross * Math.min(100, cart.disc.value) / 100) : Math.min(r2(cart.disc.value), gross);
    let left = cd;
    lines.forEach((l, i) => {
      const share = i === lines.length - 1 ? left : r2(gross ? cd * l.gross / gross : 0);
      left = r2(left - share); l.cartDisc = share;
      const net = r2(l.gross - share), lr = l.taxable === false ? 0 : rate;
      if (incl) { l.total = net; l.tax = r2(net - net / (1 + lr)); } else { l.tax = r2(net * lr); l.total = r2(net + l.tax); }
    });
    const total = r2(sum(lines, (l) => l.total)), tax = r2(sum(lines, (l) => l.tax));
    const lineDisc = r2(sum(cart.lines, (l) => l.disc || 0));
    return { lines, list: r2(sum(cart.lines, (l) => l.price * l.qty)), lineDisc, cartDisc: cd, discount: r2(lineDisc + cd), tax, subtotal: r2(total - tax), total, items: sum(cart.lines, (l) => l.qty) };
  }
  const emptyCart = () => ({ lines: [], customerId: null, disc: null, tradeIns: [], note: '' });

  /* ---------- sales ---------- */
  function completeSale(cart, payments, opts = {}) {
    const by = opts.userId || currentUser()?.id; const at = opts.at || Date.now();
    if (!cart.lines.length) throw new Error('The cart is empty.');
    const t = cartTotals(cart); const cust = customer(cart.customerId);
    if (!opts.seed) {
      for (const l of cart.lines) {
        if (l.kind !== 'product') continue;
        const p = product(l.productId); if (!p) throw new Error('A product in the cart no longer exists.');
        if (p.serialized) {
          if ((l.unitIds || []).length !== l.qty) throw new Error(`Select ${l.qty} IMEI/serial number(s) for ${p.name}.`);
          for (const id of l.unitIds) if (unit(id)?.status !== 'in_stock') throw new Error(`Unit ${unit(id)?.imei || ''} of ${p.name} is no longer in stock.`);
        } else if (!p.service && p.stock < l.qty) throw new Error(`Only ${p.stock} × ${p.name} in stock.`);
      }
      const paid = r2(sum(payments, (p) => p.amount));
      if (paid + 0.001 < t.total) throw new Error('The sale is not fully paid.');
      const credit = sum(payments.filter((p) => p.method === 'credit'), (p) => p.amount);
      const pts = sum(payments.filter((p) => p.method === 'points'), (p) => p.points || 0);
      if ((credit || pts) && !cust) throw new Error('Attach a customer to use store credit or points.');
      if (credit > (cust?.credit || 0) + 0.001) throw new Error('Not enough store credit.');
      if (pts > (cust?.points || 0)) throw new Error('Not enough loyalty points.');
    }
    const id = uid(), no = nextNo('sale');
    const lines = t.lines.map((l) => {
      const out = { kind: l.kind, productId: l.productId || null, repairId: l.repairId || null, name: l.name, sku: l.sku || '', brand: l.brand || '', category: l.category || 'services', qty: l.qty, price: l.price, disc: r2((l.disc || 0) + l.cartDisc), total: l.total, tax: l.tax, cost: 0, taxable: l.taxable !== false, unitIds: [], imeis: [], warrantyMonths: l.warrantyMonths || 0, returned: 0 };
      if (l.kind === 'product') {
        const p = product(l.productId);
        if (p.serialized) {
          l.unitIds.forEach((uidd) => { const u = unit(uidd); u.status = 'sold'; u.saleId = id; u.soldAt = at; u.customerId = cust?.id || null; out.imeis.push(u.imei); out.cost += u.cost; move({ at, productId: p.id, qty: -1, type: 'sale', ref: saleNo(no), unitId: u.id, userId: by }); });
          out.unitIds = [...l.unitIds];
        } else if (!p.service) { p.stock -= l.qty; out.cost = r2(p.cost * l.qty); move({ at, productId: p.id, qty: -l.qty, type: 'sale', ref: saleNo(no), userId: by }); }
        else out.cost = r2((p.cost || 0) * l.qty);
      } else { out.cost = r2(l.cost || 0); if (l.repairId) { const rp = find('repairs', l.repairId); if (rp) { rp.status = 'collected'; rp.saleId = id; rp.history.push({ at, status: 'collected', userId: by, note: `Paid on ${saleNo(no)}` }); } } }
      out.cost = r2(out.cost); return out;
    });
    // trade-ins become stock
    const tradeIns = (cart.tradeIns || []).map((ti) => {
      const u = { id: uid(), productId: ti.productId, imei: ti.imei, imei2: '', status: 'in_stock', cost: r2(ti.value), receivedAt: at, source: 'trade-in', sourceRef: saleNo(no), grade: ti.grade || '', note: ti.note || '', customerFromId: cust?.id || null };
      db.units.push(u); move({ at, productId: ti.productId, qty: 1, type: 'trade-in', ref: saleNo(no), unitId: u.id, userId: by, note: ti.grade ? `Grade ${ti.grade}` : '' });
      return { unitId: u.id, productId: ti.productId, imei: ti.imei, value: r2(ti.value), name: product(ti.productId)?.name || 'Device' };
    });
    let pointsUsed = 0, creditUsed = 0;
    payments.forEach((p) => { if (p.method === 'points') pointsUsed += p.points || 0; if (p.method === 'credit') creditUsed += p.amount; });
    const earnBase = t.total - sum(payments.filter((p) => ['points', 'credit', 'tradein', 'deposit'].includes(p.method)), (p) => p.amount);
    const earned = cust ? Math.max(0, Math.floor(earnBase * db.settings.earnRate)) : 0;
    if (cust) { cust.points = cust.points - pointsUsed + earned; cust.credit = r2(cust.credit - creditUsed); cust.lastVisit = at; }
    const shift = opts.shiftId || currentShift()?.id || null;
    const sale = {
      id, no, at, userId: by, customerId: cust?.id || null, lines, tradeIns, subtotal: t.subtotal, tax: t.tax, total: t.total, discount: t.discount,
      payments: payments.map((p) => ({ method: p.method, amount: r2(p.amount), tendered: p.tendered != null ? r2(p.tendered) : undefined, points: p.points, ref: p.ref })),
      change: r2(sum(payments, (p) => (p.tendered != null ? p.tendered - p.amount : 0))), pointsEarned: earned, pointsUsed, status: 'completed', refunds: [], note: cart.note || '', shiftId: shift
    };
    db.sales.push(sale);
    if (!opts.seed) { log('sale', `${saleNo(no)} · ${money(t.total)}${cust ? ` · ${cust.name}` : ''}`, by); save(); }
    return sale;
  }

  function refundSale(saleId, items, opts) {
    const s = find('sales', saleId); if (!s) throw new Error('Sale not found.');
    const by = opts.userId || currentUser()?.id; const at = opts.at || Date.now();
    let amount = 0, net = 0, cost = 0; const rl = [];
    items.forEach((it) => {
      const l = s.lines[it.line]; const qty = Math.min(it.qty, l.qty - l.returned); if (qty <= 0) return;
      const share = qty / l.qty; amount += l.total * share; net += (l.total - l.tax) * share;
      let lineCost = l.cost * share;
      if (l.unitIds.length) {
        const ids = (it.unitIds || []).slice(0, qty);
        if (ids.length !== qty) throw new Error(`Select which ${l.name} unit(s) are being returned.`);
        lineCost = 0;
        ids.forEach((id) => {
          const u = unit(id); lineCost += u.cost;
          u.status = opts.restock ? 'in_stock' : 'defective'; u.saleId = null; u.soldAt = null; u.customerId = null; u.returnedAt = at;
          move({ at, productId: l.productId, qty: opts.restock ? 1 : 0, type: 'refund', ref: saleNo(s.no), unitId: id, userId: by, note: opts.restock ? '' : 'Returned as defective' });
        });
      } else if (l.productId) {
        const p = product(l.productId);
        if (p && !p.service) { if (opts.restock) p.stock += qty; move({ at, productId: p.id, qty: opts.restock ? qty : 0, type: 'refund', ref: saleNo(s.no), userId: by, note: opts.restock ? '' : `${qty} written off` }); }
      }
      l.returned += qty; cost += lineCost; rl.push({ line: it.line, qty, unitIds: it.unitIds || [] });
    });
    if (!rl.length) throw new Error('Choose at least one item to return.');
    amount = r2(amount);
    const cust = customer(s.customerId);
    if (opts.method === 'credit') { if (!cust) throw new Error('Store credit needs a customer on the sale.'); cust.credit = r2(cust.credit + amount); }
    if (cust && s.pointsEarned) cust.points = Math.max(0, cust.points - Math.floor(s.pointsEarned * amount / s.total));
    const r = { id: uid(), no: nextNo('refund'), at, userId: by, approvedBy: opts.approvedBy || by, lines: rl, amount, net: r2(net), tax: r2(amount - net), cost: r2(cost), method: opts.method, restock: !!opts.restock, reason: opts.reason || '', shiftId: opts.shiftId || currentShift()?.id || null };
    s.refunds.push(r);
    s.status = s.lines.every((l) => l.returned >= l.qty) ? 'refunded' : 'partial';
    if (!opts.seed) { log('refund', `${saleNo(s.no)} · refunded ${money(amount)} by ${PAY[opts.method]}${opts.reason ? ` · ${opts.reason}` : ''}`, by); save(); }
    return r;
  }

  /* ---------- held carts ---------- */
  function holdCart(cart, label) { db.held.push({ id: uid(), at: Date.now(), userId: currentUser()?.id, label: label || '', cart: JSON.parse(JSON.stringify(cart)) }); log('hold', `Parked a sale${label ? ` (${label})` : ''}`); save(); }
  function takeHeld(id) { const i = db.held.findIndex((h) => h.id === id); if (i < 0) return null; const [h] = db.held.splice(i, 1); save(); return h.cart; }

  /* ---------- inventory ---------- */
  function saveProduct(data) {
    const dup = db.products.find((p) => p.id !== data.id && ((data.sku && p.sku.toLowerCase() === data.sku.toLowerCase()) || (data.barcode && p.barcode === data.barcode)));
    if (dup) throw new Error(`SKU or barcode already used by ${dup.name}.`);
    let p = data.id && product(data.id);
    if (p) { const before = p.price; Object.assign(p, data); if (before !== p.price) log('price', `${p.name}: ${money(before)} → ${money(p.price)}`); else log('product', `Edited ${p.name}`); }
    else { p = { id: uid(), stock: 0, active: true, created: Date.now(), ...data }; db.products.push(p); log('product', `Added ${p.name}`); }
    save(); return p;
  }
  function adjustStock(pid, delta, reason, type = 'adjust') {
    const p = product(pid); if (!p || p.serialized || p.service) throw new Error('Use unit status for serialized items.');
    if (!delta) return; if (p.stock + delta < 0) throw new Error('Stock cannot go below zero.');
    p.stock += delta; move({ productId: pid, qty: delta, type, note: reason }); log('stock', `${p.name}: ${delta > 0 ? '+' : ''}${delta} (${reason || type})`); save();
  }
  function applyCount(counts, note) { // counts: {productId: countedQty}
    let changed = 0;
    Object.entries(counts).forEach(([pid, c]) => { const p = product(pid); if (!p || p.serialized) return; const d = c - p.stock; if (d) { p.stock = c; move({ productId: pid, qty: d, type: 'count', note }); changed++; } });
    log('count', `Stock count applied · ${changed} item(s) corrected${note ? ` · ${note}` : ''}`); save(); return changed;
  }
  function setUnitStatus(id, status, note) {
    const u = unit(id); if (!u || u.status === 'sold') throw new Error('Sold units change status through a refund.');
    const was = u.status; if (was === status) return; u.status = status;
    move({ productId: u.productId, qty: status === 'in_stock' ? 1 : was === 'in_stock' ? -1 : 0, type: 'status', unitId: id, note: `${UNIT_STATUS[was]} → ${UNIT_STATUS[status]}${note ? ` · ${note}` : ''}` });
    log('unit', `${u.imei}: ${UNIT_STATUS[was]} → ${UNIT_STATUS[status]}`); save();
  }
  function addUnits(pid, imeis, cost, source, ref, at = Date.now()) {
    const out = [];
    imeis.forEach((imei) => {
      if (unitByImei(imei)) throw new Error(`IMEI/serial ${imei} is already in the system.`);
      const u = { id: uid(), productId: pid, imei, imei2: '', status: 'in_stock', cost: r2(cost), receivedAt: at, source, sourceRef: ref || '', grade: '', note: '' };
      db.units.push(u); out.push(u);
    });
    return out;
  }
  function buyIn({ productId, imei, cost, grade, customerId, payout, note }) {
    const p = product(productId); if (!p?.serialized) throw new Error('Choose a serialized (IMEI) product.');
    if (payout === 'cash') { const sh = currentShift(); if (!sh) throw new Error('Open a shift first — the payout comes from the drawer.'); sh.cash.push({ id: uid(), at: Date.now(), type: 'out', amount: r2(cost), reason: `Bought ${p.name} (${imei})`, userId: currentUser()?.id }); }
    if (payout === 'credit') { const c = customer(customerId); if (!c) throw new Error('Choose the customer to receive store credit.'); c.credit = r2(c.credit + cost); }
    const [u] = addUnits(productId, [imei], cost, 'buy-in', '', Date.now()); u.grade = grade || ''; u.note = note || ''; u.customerFromId = customerId || null;
    move({ productId, qty: 1, type: 'buy-in', unitId: u.id, note: `${grade ? `Grade ${grade} · ` : ''}paid by ${payout}` });
    log('buy-in', `Bought ${p.name} ${imei} for ${money(cost)} (${payout})`); save(); return u;
  }

  /* ---------- purchasing ---------- */
  function savePO(po) {
    let o = po.id && find('pos', po.id);
    if (o) Object.assign(o, po); else { o = { id: uid(), no: nextNo('po'), at: Date.now(), status: 'draft', note: '', expected: null, userId: currentUser()?.id, ...po }; db.pos.push(o); log('po', `Created ${poNo(o.no)}`); }
    save(); return o;
  }
  function setPOStatus(id, status) { const o = find('pos', id); o.status = status; if (status === 'ordered') o.orderedAt = Date.now(); log('po', `${poNo(o.no)} → ${status}`); save(); }
  function receivePO(id, receipts, at = Date.now(), quiet) { // receipts: [{line, qty, imeis}]
    const o = find('pos', id); if (!o) throw new Error('Purchase order not found.');
    receipts.forEach((r) => {
      const l = o.lines[r.line]; const p = product(l.productId); const qty = Math.min(r.qty, l.qty - l.received); if (qty <= 0) return;
      if (p.serialized) {
        const imeis = (r.imeis || []).slice(0, qty); if (imeis.length !== qty) throw new Error(`Enter ${qty} IMEI/serial number(s) for ${p.name}.`);
        addUnits(p.id, imeis, l.cost, 'po', poNo(o.no), at).forEach((u) => move({ at, productId: p.id, qty: 1, type: 'receive', ref: poNo(o.no), unitId: u.id }));
        p.cost = r2(l.cost);
      } else {
        const total = p.stock + qty; p.cost = total > 0 ? r2((Math.max(0, p.stock) * p.cost + qty * l.cost) / total) : l.cost;
        p.stock += qty; move({ at, productId: p.id, qty, type: 'receive', ref: poNo(o.no) });
      }
      l.received += qty;
    });
    o.status = o.lines.every((l) => l.received >= l.qty) ? 'received' : 'partial'; o.receivedAt = at;
    if (!quiet) { log('po', `Received stock on ${poNo(o.no)}`); save(); }
  }
  const onOrder = (pid) => sum(db.pos.filter((o) => o.status === 'ordered' || o.status === 'partial').flatMap((o) => o.lines).filter((l) => l.productId === pid), (l) => l.qty - l.received);

  /* ---------- customers & suppliers ---------- */
  function saveCustomer(c) {
    const phone = (c.phone || '').replace(/\s/g, '');
    if (phone && db.customers.some((x) => x.id !== c.id && x.phone === phone)) throw new Error('A customer with this phone number already exists.');
    let o = c.id && customer(c.id);
    if (o) Object.assign(o, c, { phone }); else { o = { id: uid(), points: 0, credit: 0, created: Date.now(), lastVisit: null, notes: '', email: '', ...c, phone }; db.customers.push(o); log('customer', `Added customer ${o.name}`); }
    save(); return o;
  }
  function adjustCredit(cid, delta, reason) { const c = customer(cid); if (c.credit + delta < -0.001) throw new Error('Credit cannot go below zero.'); c.credit = r2(c.credit + delta); log('credit', `${c.name}: ${delta > 0 ? '+' : ''}${money(delta)} store credit (${reason})`); save(); }
  function saveSupplier(s) { let o = s.id && supplier(s.id); if (o) Object.assign(o, s); else { o = { id: uid(), ...s }; db.suppliers.push(o); log('supplier', `Added supplier ${o.name}`); } save(); return o; }

  /* ---------- repairs ---------- */
  function createRepair(r) {
    const at = Date.now(), by = currentUser()?.id;
    const o = { id: uid(), no: nextNo('repair'), at, userId: by, techId: r.techId || by, status: 'received', parts: [], labor: r2(r.labor || 0), estimate: r2(r.estimate || 0), deposit: r2(r.deposit || 0), saleId: null, history: [{ at, status: 'received', userId: by, note: 'Device checked in' }], ...r };
    if (o.deposit > 0) { const sh = currentShift(); if (!sh) throw new Error('Open a shift to take a cash deposit.'); sh.cash.push({ id: uid(), at, type: 'in', amount: o.deposit, reason: `Deposit ${repNo(o.no)}`, userId: by }); }
    db.repairs.push(o); log('repair', `${repNo(o.no)} checked in · ${o.device}`); save(); return o;
  }
  function setRepairStatus(id, status, note) { const r = find('repairs', id); r.status = status; r.history.push({ at: Date.now(), status, userId: currentUser()?.id, note: note || '' }); log('repair', `${repNo(r.no)} → ${REPAIR.find((x) => x.id === status).label}`); save(); }
  function repairPart(id, pid, qty) {
    const r = find('repairs', id), p = product(pid);
    if (p.serialized || p.service) throw new Error('Only stocked parts can be used.');
    if (qty > 0 && p.stock < qty) throw new Error(`Only ${p.stock} × ${p.name} in stock.`);
    const ex = r.parts.find((x) => x.productId === pid);
    if (qty < 0 && (!ex || ex.qty < -qty)) return;
    p.stock -= qty; move({ productId: pid, qty: -qty, type: qty > 0 ? 'repair' : 'repair-return', ref: repNo(r.no) });
    if (ex) { ex.qty += qty; if (!ex.qty) r.parts = r.parts.filter((x) => x !== ex); } else r.parts.push({ productId: pid, name: p.name, qty, price: p.price, cost: p.cost });
    save();
  }
  const repairTotal = (r) => r2(r.labor + sum(r.parts, (p) => p.price * p.qty));
  const repairCost = (r) => r2(sum(r.parts, (p) => p.cost * p.qty));

  /* ---------- shifts / cash drawer ---------- */
  const currentShift = () => db.shifts.find((s) => s.status === 'open') || null;
  function openShift(float) { if (currentShift()) throw new Error('A shift is already open.'); const s = { id: uid(), userId: currentUser()?.id, openedAt: Date.now(), float: r2(float), cash: [], status: 'open' }; db.shifts.push(s); log('shift', `Opened shift with ${money(float)} float`); save(); return s; }
  function cashMove(type, amount, reason) { const s = currentShift(); if (!s) throw new Error('No open shift.'); s.cash.push({ id: uid(), at: Date.now(), type, amount: r2(amount), reason, userId: currentUser()?.id }); log('cash', `Cash ${type} ${money(amount)} · ${reason}`); save(); }
  function shiftSummary(s) {
    const sales = db.sales.filter((x) => x.shiftId === s.id);
    const refunds = db.sales.flatMap((x) => x.refunds).filter((r) => r.shiftId === s.id);
    const by = {}; sales.forEach((x) => x.payments.forEach((p) => { by[p.method] = r2((by[p.method] || 0) + p.amount); }));
    const cashSales = by.cash || 0, cashRefunds = r2(sum(refunds.filter((r) => r.method === 'cash'), (r) => r.amount));
    const cin = r2(sum(s.cash.filter((c) => c.type === 'in'), (c) => c.amount)), cout = r2(sum(s.cash.filter((c) => c.type === 'out'), (c) => c.amount));
    const expected = r2(s.float + cashSales - cashRefunds + cin - cout);
    return { sales, refunds, by, count: sales.length, gross: r2(sum(sales, (x) => x.total)), refunded: r2(sum(refunds, (r) => r.amount)), cashSales, cashRefunds, cin, cout, expected, tax: r2(sum(sales, (x) => x.tax)), discount: r2(sum(sales, (x) => x.discount)) };
  }
  function closeShift(counted, note, denoms) { const s = currentShift(); const sum0 = shiftSummary(s); Object.assign(s, { status: 'closed', closedAt: Date.now(), closedBy: currentUser()?.id, counted: r2(counted), expected: sum0.expected, variance: r2(counted - sum0.expected), note: note || '', denoms: denoms || null }); log('shift', `Closed shift · counted ${money(counted)} · variance ${money(s.variance)}`); save(); return s; }

  /* ---------- staff & settings ---------- */
  function saveUser(u, pin) {
    const ex = u.id && user(u.id); const id = ex ? ex.id : uid();
    if (pin) { if (!/^\d{4,6}$/.test(pin)) throw new Error('PIN must be 4–6 digits.'); if (db.users.some((x) => x.id !== id && x.pinHash === pinHash(x.id, pin))) throw new Error('Choose a PIN no one else uses.'); }
    if (!ex && !pin) throw new Error('Set a PIN for the new staff member.');
    const next = { ...(ex || { id, created: Date.now() }), ...u, id, pinHash: pin ? pinHash(id, pin) : ex.pinHash };
    const after = ex ? db.users.map((x) => (x.id === id ? next : x)) : [...db.users, next];
    if (!after.some((x) => x.active && x.role === 'owner')) throw new Error('At least one active owner is required.');
    if (ex) Object.assign(ex, next); else db.users.push(next);
    log('staff', `Saved staff member ${next.name} (${ROLES[next.role]})`); save(); return next;
  }
  function saveSettings(patch) { Object.assign(db.settings, patch); log('settings', 'Updated settings'); save(); }

  /* ---------- analytics ---------- */
  function money(n, withCur = true) {
    const v = Number(n) || 0; const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const cur = db?.settings?.currency || 'JD';
    if (window.I18N?.isAr && withCur) return `${v < 0 ? '−' : ''}${s} ${cur === 'JD' ? 'د.أ' : cur}`;
    return `${v < 0 ? '−' : ''}${withCur ? `${cur} ` : ''}${s}`;
  }
  function soldUnits(pid, days, now = Date.now()) {
    const from = now - days * DAY; let n = 0;
    db.sales.forEach((s) => { if (s.at < from) return; s.lines.forEach((l) => { if (l.productId === pid) n += l.qty - l.returned; }); });
    return n;
  }
  function velocityMap(days = 30) {
    const from = Date.now() - days * DAY, m = {};
    db.sales.forEach((s) => { if (s.at < from) return; s.lines.forEach((l) => { if (l.productId) m[l.productId] = (m[l.productId] || 0) + l.qty - l.returned; }); });
    return m;
  }
  function reorderSuggestions() {
    const vm = velocityMap(30), lead = db.settings.leadDays, cover = db.settings.coverDays;
    return db.products.filter((p) => p.active && !p.service && p.supplierId).map((p) => {
      const v = (vm[p.id] || 0) / 30, stock = stockOf(p), oo = onOrder(p.id);
      const days = v > 0 ? (stock + oo) / v : Infinity;
      const target = Math.max(p.reorder + 1, Math.ceil(v * (lead + cover)));
      const qty = Math.max(0, target - stock - oo);
      const urgent = stock <= p.reorder || days < lead;
      return { p, v, stock, onOrder: oo, days, qty, urgent };
    }).filter((x) => x.urgent && x.qty > 0).sort((a, b) => a.days - b.days || b.v - a.v);
  }
  function warranty(u) {
    if (!u || !u.soldAt) return null; const p = product(u.productId); const months = p?.warrantyMonths || 0; if (!months) return { months: 0, active: false, until: u.soldAt };
    const until = new Date(u.soldAt); until.setMonth(until.getMonth() + months); return { months, until: until.getTime(), active: until.getTime() > Date.now() };
  }
  function customerStats(cid) {
    const sales = db.sales.filter((s) => s.customerId === cid);
    const spent = r2(sum(sales, (s) => s.total) - sum(sales.flatMap((s) => s.refunds), (r) => r.amount));
    return { sales, visits: sales.length, spent, last: sales.length ? Math.max(...sales.map((s) => s.at)) : null };
  }

  /* ---------- demo data ---------- */
  function seed() {
    const rnd = mulberry32(20261113);
    const R = (a, b) => a + rnd() * (b - a), RI = (a, b) => Math.floor(R(a, b + 1)), pick = (a) => a[Math.floor(rnd() * a.length)];
    const poisson = (l) => { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; };
    const now = Date.now(), t0 = day0(now);
    const d = db = {
      v: VERSION, created: now, updated: now,
      settings: { ...DEFAULT_SETTINGS },
      users: [], products: [], units: [], sales: [], held: [], customers: [], suppliers: [], pos: [], moves: [], repairs: [], shifts: [], audit: [],
      seq: { sale: 10400, po: 100, repair: 500, refund: 0 }
    };
    const U = [['u-owner', 'Eyad', 'owner', '1111', '#4f46e5'], ['u-mgr', 'Rami', 'manager', '2222', '#0e7490'], ['u-cash', 'Lina', 'cashier', '3333', '#be185d'], ['u-cash2', 'Omar', 'cashier', '4444', '#b45309']];
    U.forEach(([id, name, role, pin, color]) => d.users.push({ id, name, role, color, active: true, created: now - 90 * DAY, pinHash: pinHash(id, pin) }));
    const SUP = [['s-levant', 'Levant Mobile Distribution', 'Hani Saleh', '06 500 1001', 'orders@levant-mobile.example', 'Net 30'],
      ['s-gulf', 'Gulf Tech Wholesale', 'Nadia Karim', '06 500 2002', 'sales@gulftech.example', 'Net 15'],
      ['s-acc', 'Amman Accessories Co.', 'Samer Odeh', '06 500 3003', 'hello@amman-acc.example', 'Cash on delivery'],
      ['s-parts', 'Prime Parts Supply', 'Yazan Ali', '06 500 4004', 'parts@primeparts.example', 'Net 7'],
      ['s-tel', 'Telecom Cards Jordan', 'Mais Hadid', '06 500 5005', 'cards@telcards.example', 'Prepaid']];
    SUP.forEach(([id, name, contact, phone, email, terms]) => d.suppliers.push({ id, name, contact, phone, email, terms }));
    // [sku, name, brand, cat, cost, price, serialized, condition, warrantyMonths, reorder, remaining, weight, supplier, taxable]
    const P = [
      ['IP17P-256', 'iPhone 17 Pro 256GB Cosmic Orange', 'Apple', 'phones', 1005, 1149, 1, 'new', 12, 2, 4, 0.8, 's-levant'],
      ['IP17-256', 'iPhone 17 256GB Lavender', 'Apple', 'phones', 690, 799, 1, 'new', 12, 3, 6, 1.0, 's-levant'],
      ['IP16-128', 'iPhone 16 128GB Black', 'Apple', 'phones', 560, 649, 1, 'new', 12, 3, 2, 0.9, 's-levant'],
      ['IPAIR-256', 'iPhone Air 256GB Sky Blue', 'Apple', 'phones', 840, 959, 1, 'new', 12, 1, 3, 0.4, 's-levant'],
      ['S25U-256', 'Galaxy S25 Ultra 256GB Titanium Gray', 'Samsung', 'phones', 790, 899, 1, 'new', 12, 2, 5, 0.7, 's-gulf'],
      ['S25-256', 'Galaxy S25 256GB Navy', 'Samsung', 'phones', 540, 629, 1, 'new', 12, 2, 4, 0.6, 's-gulf'],
      ['A56-256', 'Galaxy A56 5G 256GB Awesome Graphite', 'Samsung', 'phones', 255, 299, 1, 'new', 12, 4, 8, 1.4, 's-gulf'],
      ['A26-128', 'Galaxy A26 5G 128GB Black', 'Samsung', 'phones', 150, 179, 1, 'new', 12, 4, 1, 1.3, 's-gulf'],
      ['ZF7-256', 'Galaxy Z Flip7 256GB Blue Shadow', 'Samsung', 'phones', 720, 829, 1, 'new', 12, 1, 2, 0.3, 's-gulf'],
      ['PX10-128', 'Pixel 10 128GB Obsidian', 'Google', 'phones', 520, 599, 1, 'new', 12, 1, 3, 0.3, 's-levant'],
      ['X15-256', 'Xiaomi 15 256GB White', 'Xiaomi', 'phones', 520, 599, 1, 'new', 12, 1, 2, 0.3, 's-gulf'],
      ['RN14P-256', 'Redmi Note 14 Pro 5G 256GB', 'Xiaomi', 'phones', 185, 219, 1, 'new', 12, 4, 7, 1.2, 's-gulf'],
      ['RN14-128', 'Redmi Note 14 128GB Midnight Black', 'Xiaomi', 'phones', 120, 145, 1, 'new', 12, 4, 0, 1.1, 's-gulf'],
      ['HX9C-256', 'Honor X9c 256GB Titanium Black', 'Honor', 'phones', 210, 249, 1, 'new', 12, 2, 5, 0.6, 's-gulf'],
      ['RENO14F', 'Oppo Reno14 F 5G 256GB', 'Oppo', 'phones', 235, 279, 1, 'new', 12, 2, 3, 0.4, 's-gulf'],
      ['U-IP14P', 'iPhone 14 Pro 128GB — Used (A)', 'Apple', 'phones', 390, 469, 1, 'used', 3, 0, 2, 0.4, null],
      ['U-IP13', 'iPhone 13 128GB — Used (B)', 'Apple', 'phones', 250, 309, 1, 'used', 3, 0, 3, 0.5, null],
      ['R-S23', 'Galaxy S23 256GB — Refurbished', 'Samsung', 'phones', 290, 355, 1, 'refurb', 6, 0, 1, 0.3, null],
      ['IPADA-M3', 'iPad Air 11" M3 128GB Wi-Fi', 'Apple', 'tablets', 520, 599, 1, 'new', 12, 1, 3, 0.3, 's-levant'],
      ['IPAD-A16', 'iPad 11" (A16) 128GB Wi-Fi', 'Apple', 'tablets', 290, 339, 1, 'new', 12, 2, 4, 0.4, 's-levant'],
      ['TABS10FE', 'Galaxy Tab S10 FE 128GB', 'Samsung', 'tablets', 340, 399, 1, 'new', 12, 1, 2, 0.2, 's-gulf'],
      ['TABA9P', 'Galaxy Tab A9+ 64GB', 'Samsung', 'tablets', 140, 169, 1, 'new', 12, 2, 5, 0.4, 's-gulf'],
      ['AWS11-45', 'Apple Watch Series 11 45mm', 'Apple', 'wearables', 330, 389, 1, 'new', 12, 1, 3, 0.3, 's-levant'],
      ['GW8-44', 'Galaxy Watch8 44mm', 'Samsung', 'wearables', 230, 279, 1, 'new', 12, 1, 2, 0.2, 's-gulf'],
      ['MIBAND10', 'Xiaomi Smart Band 10', 'Xiaomi', 'wearables', 32, 45, 0, 'new', 6, 4, 9, 0.8, 's-gulf'],
      ['APP3', 'AirPods Pro 3', 'Apple', 'audio', 195, 239, 1, 'new', 12, 2, 4, 0.6, 's-levant'],
      ['AP4', 'AirPods 4', 'Apple', 'audio', 105, 129, 1, 'new', 12, 2, 6, 0.7, 's-levant'],
      ['BUDS3P', 'Galaxy Buds3 Pro', 'Samsung', 'audio', 150, 185, 0, 'new', 12, 2, 3, 0.3, 's-gulf'],
      ['RBUDS6A', 'Redmi Buds 6 Active', 'Xiaomi', 'audio', 12, 19, 0, 'new', 6, 8, 25, 1.5, 's-gulf'],
      ['JBLGO4', 'JBL Go 4 Bluetooth Speaker', 'JBL', 'audio', 27, 39, 0, 'new', 6, 3, 8, 0.5, 's-acc'],
      ['CASE-17P', 'iPhone 17 Pro Silicone Case', 'Apple', 'accessories', 18, 39, 0, 'new', 0, 5, 14, 1.5, 's-acc'],
      ['CASE-CLR', 'Clear MagSafe Case (iPhone 17 series)', 'Spigen', 'accessories', 7, 15, 0, 'new', 0, 10, 30, 2.5, 's-acc'],
      ['CASE-S25U', 'Rugged Armor Case — Galaxy S25 Ultra', 'Spigen', 'accessories', 9, 19, 0, 'new', 0, 5, 12, 1.2, 's-acc'],
      ['GLASS-IP', 'Tempered Glass — iPhone (all models)', 'Generic', 'accessories', 0.8, 5, 0, 'new', 0, 30, 120, 6, 's-acc'],
      ['GLASS-SAM', 'Tempered Glass — Samsung (all models)', 'Generic', 'accessories', 0.8, 5, 0, 'new', 0, 30, 90, 4.5, 's-acc'],
      ['CHG-20W', 'Apple 20W USB-C Power Adapter', 'Apple', 'accessories', 11, 19, 0, 'new', 12, 6, 18, 2, 's-levant'],
      ['CHG-45W', 'Samsung 45W Super Fast Charger', 'Samsung', 'accessories', 17, 29, 0, 'new', 12, 6, 3, 1.2, 's-gulf'],
      ['CBL-CC', 'USB-C to USB-C Cable 1m (braided)', 'Anker', 'accessories', 3, 8, 0, 'new', 6, 15, 45, 3, 's-acc'],
      ['CBL-CL', 'USB-C to Lightning Cable 1m', 'Anker', 'accessories', 4, 10, 0, 'new', 6, 10, 4, 1.5, 's-acc'],
      ['PB-10K', 'Anker Power Bank 10,000 mAh', 'Anker', 'accessories', 14, 25, 0, 'new', 12, 4, 10, 0.8, 's-acc'],
      ['PB-MAG', 'MagSafe Power Bank 5,000 mAh', 'Anker', 'accessories', 18, 32, 0, 'new', 12, 3, 6, 0.5, 's-acc'],
      ['CAR-MAG', 'Magnetic Car Mount', 'Baseus', 'accessories', 6, 14, 0, 'new', 3, 4, 15, 0.7, 's-acc'],
      ['SD-128', 'SanDisk microSD 128GB', 'SanDisk', 'accessories', 8, 15, 0, 'new', 12, 5, 20, 0.6, 's-acc'],
      ['P-SCR-IP13', 'Screen (OLED) — iPhone 13', 'Generic', 'parts', 45, 85, 0, 'new', 3, 2, 4, 0, 's-parts'],
      ['P-SCR-IP14P', 'Screen (OLED) — iPhone 14 Pro', 'Generic', 'parts', 75, 135, 0, 'new', 3, 1, 2, 0, 's-parts'],
      ['P-BAT-IP', 'Battery — iPhone 11–14 series', 'Generic', 'parts', 12, 35, 0, 'new', 3, 4, 10, 0, 's-parts'],
      ['P-SCR-A5X', 'Screen — Galaxy A54 / A55', 'Generic', 'parts', 30, 60, 0, 'new', 3, 2, 3, 0, 's-parts'],
      ['P-PORT-C', 'USB-C Charging Port Flex', 'Generic', 'parts', 4, 20, 0, 'new', 3, 4, 8, 0, 's-parts'],
      ['SIM-ZAIN', 'Zain Prepaid SIM', 'Zain', 'sim', 1, 3, 0, 'new', 0, 15, 40, 1.2, 's-tel'],
      ['SIM-ORG', 'Orange Prepaid SIM', 'Orange', 'sim', 1, 3, 0, 'new', 0, 15, 35, 1.0, 's-tel'],
      ['SIM-UMN', 'Umniah Prepaid SIM', 'Umniah', 'sim', 1, 3, 0, 'new', 0, 15, 30, 0.9, 's-tel'],
      ['TOP-5', 'Recharge Card 5 JD', 'Multi', 'sim', 4.8, 5, 0, 'new', 0, 40, 200, 3, 's-tel', false],
      ['TOP-10', 'Recharge Card 10 JD', 'Multi', 'sim', 9.6, 10, 0, 'new', 0, 30, 150, 2, 's-tel', false],
      ['SVC-SETUP', 'Phone setup & data transfer', 'Service', 'services', 0, 10, 0, 'new', 0, 0, 0, 0.6, null],
      ['SVC-FIT', 'Screen protector fitting', 'Service', 'services', 0, 2, 0, 'new', 0, 0, 0, 0.5, null]
    ];
    const plan = {};
    P.forEach(([sku, name, brand, cat, cost, price, ser, cond, wm, reorder, remain, w, sup, taxable], i) => {
      const id = `p-${sku.toLowerCase()}`;
      const body = `625${String(1000 + i).padStart(4, '0')}${String(RI(10000, 99999))}`;
      d.products.push({ id, sku, barcode: body + eanDigit(body), name, brand, category: cat, cost, price, serialized: !!ser, condition: cond, warrantyMonths: wm, reorder, stock: 0, supplierId: sup, taxable: taxable !== false, service: cat === 'services', active: true, created: now - 61 * DAY, color: '' });
      plan[id] = { remain, w, sold: 0 };
    });
    const prods = d.products;
    const byBrand = (b, cat) => prods.filter((p) => p.brand === b && p.category === cat);
    // customers
    const NAMES = ['Ahmad Al-Masri', 'Lina Haddad', 'Omar Khalil', 'Sara Nasser', 'Yousef Odeh', 'Rania Saleh', 'Khaled Abu Zaid', 'Dana Qasem', 'Mohammad Shami', 'Noor Hamdan', 'Tariq Jaber', 'Hiba Mansour', 'Fadi Azzam', 'Maya Khoury', 'Zaid Rawashdeh', 'Leen Obeidat', 'Hamza Smadi', 'Reem Tawalbeh', 'Basel Najjar', 'Aya Fakhoury', 'Majd Hijazi', 'Salma Daoud', 'Kareem Ayoub', 'Tala Zoubi', 'Ali Bataineh', 'Jana Kurdi'];
    NAMES.forEach((name, i) => d.customers.push({ id: `c-${i + 1}`, name, phone: `07${pick(['7', '8', '9'])}${String(RI(1000000, 9999999))}`, email: i % 3 ? '' : `${name.split(' ')[0].toLowerCase()}@example.com`, points: 0, credit: i === 4 ? 15 : i === 11 ? 40 : 0, notes: i === 2 ? 'Prefers WhatsApp messages.' : i === 7 ? 'Business account — 3 company phones.' : '', created: now - RI(20, 400) * DAY, lastVisit: null }));
    // simulate demand
    const days = [];
    const nowH = new Date(now).getHours() + new Date(now).getMinutes() / 60;
    for (let back = 59; back >= 0; back--) {
      const base = t0 - back * DAY, dow = new Date(base).getDay();
      const endH = back === 0 ? Math.min(22, nowH) : 22; if (endH <= 10.2) continue;
      const f = (dow === 4 ? 1.25 : dow === 5 ? 1.35 : dow === 0 ? 0.85 : 1) * R(0.75, 1.25) * ((endH - 10) / 12);
      const items = [];
      prods.forEach((p) => { const q = poisson(plan[p.id].w * (p.serialized ? 0.2 : 0.55) * f); for (let k = 0; k < q; k++) items.push(p); });
      days.push({ base, endH, items });
    }
    // group into baskets
    const drafts = [];
    days.forEach(({ base, endH, items }) => {
      for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
      const anchors = items.filter((p) => p.serialized), rest = items.filter((p) => !p.serialized);
      const baskets = anchors.map((a) => [a]);
      baskets.forEach((b) => { const a = b[0]; if (a.category !== 'phones') return; const pref = a.brand === 'Apple' ? ['p-glass-ip', 'p-case-clr', 'p-chg-20w'] : a.brand === 'Samsung' ? ['p-glass-sam', 'p-case-s25u', 'p-chg-45w'] : ['p-glass-sam', 'p-svc-setup'];
        pref.forEach((pid) => { const k = rest.findIndex((p) => p.id === pid); if (k >= 0 && rnd() < 0.6) b.push(rest.splice(k, 1)[0]); }); });
      while (rest.length) baskets.push(rest.splice(0, RI(1, 3)));
      const hour = () => (rnd() < 0.5 && endH > 17 ? R(16.5, Math.min(endH, 21.7)) : rnd() < 0.3 && endH > 13 ? R(12.5, Math.min(endH, 14.5)) : R(10, endH));
      const times = baskets.map(() => base + hour() * 3600e3).sort((a, b) => a - b);
      baskets.forEach((b, i) => drafts.push({ at: times[i], items: b }));
    });
    drafts.sort((a, b) => a.at - b.at);
    drafts.forEach((dr) => dr.items.forEach((p) => { plan[p.id].sold++; }));
    // stock: opening + purchase orders
    const openAt = t0 - 61 * DAY;
    const imeiOf = (p) => { const tac = p.brand === 'Apple' ? '35' : p.brand === 'Samsung' ? '35' : '86'; const b = tac + String(RI(100000, 999999)) + String(RI(100000, 999999)); return b + luhnDigit(b); };
    const POS = [
      { sup: 's-gulf', back: 40, status: 'received', items: ['p-a56-256', 'p-rn14p-256', 'p-a26-128', 'p-rn14-128'] },
      { sup: 's-acc', back: 18, status: 'received', items: ['p-glass-ip', 'p-case-clr', 'p-cbl-cc', 'p-glass-sam'] },
      { sup: 's-levant', back: 9, status: 'received', items: ['p-ip17-256', 'p-ap4', 'p-chg-20w'] }
    ];
    const poQty = {};
    POS.forEach((o) => o.items.forEach((pid) => { const t = plan[pid].sold + plan[pid].remain; poQty[pid] = Math.max(1, Math.floor(t * 0.3)); }));
    prods.forEach((p) => {
      if (p.service) return;
      const total = plan[p.id].sold + plan[p.id].remain, open = total - (poQty[p.id] || 0);
      if (p.serialized) {
        const src = p.condition === 'new' ? 'opening' : 'trade-in';
        for (let k = 0; k < open; k++) {
          const at = src === 'opening' ? openAt : openAt + RI(0, 50) * DAY;
          const u = { id: uid(), productId: p.id, imei: imeiOf(p), imei2: '', status: 'in_stock', cost: r2(p.cost + (src === 'opening' ? 0 : RI(-30, 10))), receivedAt: at, source: src, sourceRef: '', grade: p.condition === 'used' ? (p.name.includes('(A)') ? 'A' : 'B') : '', note: '', customerFromId: src === 'trade-in' ? pick(d.customers).id : null };
          d.units.push(u); d.moves.push({ id: uid(), at, productId: p.id, qty: 1, type: src, ref: '', note: '', unitId: u.id, userId: 'u-owner' });
        }
      } else { p.stock = open; d.moves.push({ id: uid(), at: openAt, productId: p.id, qty: open, type: 'opening', ref: '', note: '', unitId: null, userId: 'u-owner' }); }
    });
    POS.forEach((o) => {
      const at = t0 - o.back * DAY + 11 * 3600e3;
      const po = { id: uid(), no: nextNo('po'), at: at - 3 * DAY, orderedAt: at - 3 * DAY, status: 'ordered', supplierId: o.sup, note: '', expected: at, userId: 'u-mgr', lines: o.items.map((pid) => ({ productId: pid, qty: poQty[pid], cost: product(pid).cost, received: 0 })) };
      d.pos.push(po);
      receivePO(po.id, po.lines.map((l, i) => ({ line: i, qty: l.qty, imeis: product(l.productId).serialized ? Array.from({ length: l.qty }, () => imeiOf(product(l.productId))) : [] })), at, true);
      d.moves.slice(-po.lines.length * 3).forEach((m) => { if (!m.userId) m.userId = 'u-mgr'; });
    });
    d.moves.forEach((m) => { if (!m.userId) m.userId = 'u-mgr'; });
    // shifts per day
    const staffFor = (at) => { const h = new Date(at).getHours(); const dd = new Date(at).getDate(); return h < 16 ? (dd % 2 ? 'u-cash' : 'u-cash2') : pick(['u-mgr', 'u-cash', 'u-owner', 'u-cash2']); };
    const shifts = {};
    const shiftFor = (at) => {
      const k = day0(at); if (shifts[k]) return shifts[k];
      const s = { id: uid(), userId: new Date(k).getDate() % 2 ? 'u-cash' : 'u-cash2', openedAt: k + 9.75 * 3600e3, float: 100, cash: [], status: 'open' };
      d.shifts.push(s); shifts[k] = s; return s;
    };
    // replay sales
    drafts.forEach((dr) => {
      const grouped = {}; dr.items.forEach((p) => { grouped[p.id] = (grouped[p.id] || 0) + 1; });
      const lines = Object.entries(grouped).map(([pid, qty]) => {
        const p = product(pid);
        const l = { kind: 'product', productId: pid, name: p.name, sku: p.sku, brand: p.brand, category: p.category, qty, price: p.price, disc: 0, taxable: p.taxable, warrantyMonths: p.warrantyMonths, unitIds: [] };
        if (p.serialized) l.unitIds = unitsOf(pid).filter((u) => u.receivedAt <= dr.at).sort((a, b) => a.receivedAt - b.receivedAt).slice(0, qty).map((u) => u.id);
        if (p.serialized && l.unitIds.length < qty) l.unitIds = unitsOf(pid).slice(0, qty).map((u) => u.id);
        return l;
      }).filter((l) => !product(l.productId).serialized || l.unitIds.length === l.qty);
      if (!lines.length) return;
      const hasPhone = lines.some((l) => l.category === 'phones');
      const cart = { lines, customerId: rnd() < (hasPhone ? 0.8 : 0.3) ? pick(d.customers).id : null, disc: null, tradeIns: [], note: '' };
      if (hasPhone && rnd() < 0.22) cart.disc = { type: 'amt', value: pick([5, 10, 10, 15, 20, 25]) };
      else if (!hasPhone && rnd() < 0.08) cart.disc = { type: 'pct', value: 10 };
      const t = cartTotals(cart);
      const m = rnd(), method = hasPhone ? (m < 0.35 ? 'cash' : m < 0.8 ? 'card' : 'cliq') : (m < 0.6 ? 'cash' : m < 0.88 ? 'card' : 'cliq');
      let pays;
      if (method === 'cash') { const step = t.total > 100 ? 50 : t.total > 20 ? 10 : 5; const tendered = rnd() < 0.3 ? t.total : Math.ceil(t.total / step) * step; pays = [{ method, amount: t.total, tendered }]; }
      else pays = [{ method, amount: t.total }];
      if (hasPhone && method !== 'cash' && rnd() < 0.15) { const c = r2(Math.floor(t.total * 0.3)); pays = [{ method: 'cash', amount: c, tendered: c }, { method, amount: r2(t.total - c) }]; }
      const sh = shiftFor(dr.at);
      completeSale(cart, pays, { seed: true, at: dr.at, userId: staffFor(dr.at), shiftId: sh.id });
    });
    // a few historical refunds
    const candidates = d.sales.filter((s) => s.at < now - 2 * DAY && s.at > now - 40 * DAY && s.lines.some((l) => (l.category === 'accessories' || l.category === 'audio') && !l.unitIds.length));
    for (let k = 0; k < 6 && candidates.length; k++) {
      const s = candidates.splice(RI(0, candidates.length - 1), 1)[0]; const li = s.lines.findIndex((l) => (l.category === 'accessories' || l.category === 'audio') && !l.unitIds.length);
      const at = s.at + RI(1, 3) * 3600e3; const sh = shiftFor(at);
      refundSale(s.id, [{ line: li, qty: 1 }], { method: s.payments[0].method === 'cash' ? 'cash' : s.payments[0].method, restock: k % 3 !== 2, reason: pick(['Wrong model', 'Changed mind', 'Faulty out of box']), seed: true, at, userId: 'u-mgr', shiftId: sh.id });
    }
    // one phone return to show IMEI flow
    const ph = d.sales.filter((s) => s.at < now - 5 * DAY && s.at > now - 20 * DAY && s.customerId && s.lines.some((l) => l.category === 'phones'))[3];
    if (ph) { const li = ph.lines.findIndex((l) => l.category === 'phones'); const at = ph.at + 26 * 3600e3; refundSale(ph.id, [{ line: li, qty: 1, unitIds: [ph.lines[li].unitIds[0]] }], { method: 'credit', restock: true, reason: 'Exchanged within 7 days', seed: true, at, userId: 'u-mgr', shiftId: shiftFor(at).id }); }
    // close past shifts
    d.shifts.forEach((s) => {
      if (day0(s.openedAt) === t0) return;
      if (rnd() < 0.25) s.cash.push({ id: uid(), at: s.openedAt + 5 * 3600e3, type: 'out', amount: pick([3, 5, 7.5]), reason: pick(['Cleaning supplies', 'Courier', 'Coffee & water']), userId: s.userId });
      const sm = shiftSummary(s); const variance = pick([0, 0, 0, 0, -0.5, 0.25, -1, 1, -2]);
      Object.assign(s, { status: 'closed', closedAt: day0(s.openedAt) + 22.2 * 3600e3, closedBy: 'u-mgr', expected: sm.expected, counted: r2(sm.expected + variance), variance, note: variance ? 'Counted twice' : '' });
    });
    if (nowH > 9.75 && !d.shifts.some((s) => s.status === 'open')) shiftFor(now);
    // open purchase orders
    const po4 = { id: uid(), no: nextNo('po'), at: now - 3 * DAY, orderedAt: now - 3 * DAY, status: 'ordered', supplierId: 's-gulf', note: 'Ask about Ramadan bundle pricing.', expected: t0 + 2 * DAY, userId: 'u-mgr', lines: [{ productId: 'p-rn14-128', qty: 10, cost: 120, received: 0 }, { productId: 'p-a26-128', qty: 8, cost: 150, received: 0 }] };
    const po5 = { id: uid(), no: nextNo('po'), at: now - DAY, status: 'draft', supplierId: 's-acc', note: '', expected: null, userId: 'u-mgr', lines: [{ productId: 'p-cbl-cl', qty: 20, cost: 4, received: 0 }] };
    d.pos.push(po4, po5);
    // repairs
    const RP = [
      ['c-3', 'iPhone 13', 'Cracked screen, touch works', 'repairing', 2, 25, 10, 'u-mgr', ['p-p-scr-ip13']],
      ['c-9', 'Galaxy A54', 'Screen black after a drop', 'waiting', 3, 20, 0, 'u-mgr', []],
      ['c-14', 'iPhone 12', 'Battery drains fast (health 71%)', 'ready', 1, 15, 0, 'u-mgr', ['p-p-bat-ip']],
      ['c-6', 'Redmi Note 12', 'Not charging — port loose', 'diagnosing', 0, 10, 0, 'u-mgr', []],
      ['c-20', 'iPhone 14 Pro', 'Face ID not working after screen change elsewhere', 'received', 0, 0, 0, null, []],
      ['c-11', 'Galaxy S22', 'Back glass broken', 'diagnosing', 1, 0, 0, 'u-mgr', []],
      ['c-1', 'iPhone 11', 'Speaker crackling', 'collected', 8, 20, 0, 'u-mgr', []],
      ['c-17', 'Honor X8', 'Water damage — no power', 'cancelled', 12, 0, 0, 'u-mgr', []]
    ];
    RP.forEach(([cid, device, issue, status, back, labor, deposit, tech, parts], i) => {
      const at = now - (back + 1) * DAY - RI(1, 6) * 3600e3;
      const r = { id: uid(), no: nextNo('repair'), at, userId: 'u-cash', techId: tech, customerId: cid, device, imei: i % 2 ? '' : imeiOf({ brand: device.startsWith('iPhone') ? 'Apple' : 'Samsung' }), issue, condition: pick(['Scratches on frame', 'No case, light wear', 'Good overall', 'Dent on corner']), accessories: pick(['None', 'Case', 'Charger']), estimate: r2(labor + parts.reduce((a, pid) => a + product(pid).price, 0)), deposit, labor, parts: [], due: at + (3 + i % 3) * DAY, status: 'received', saleId: null, history: [{ at, status: 'received', userId: 'u-cash', note: 'Device checked in' }] };
      parts.forEach((pid) => { const p = product(pid); p.stock -= 1; r.parts.push({ productId: pid, name: p.name, qty: 1, price: p.price, cost: p.cost }); d.moves.push({ id: uid(), at: at + 3600e3, productId: pid, qty: -1, type: 'repair', ref: repNo(r.no), note: '', unitId: null, userId: 'u-mgr' }); });
      const flow = ['received', 'diagnosing', 'waiting', 'repairing', 'ready', 'collected']; const stop = status === 'cancelled' ? 1 : flow.indexOf(status);
      for (let s = 1; s <= stop; s++) { if (flow[s] === 'waiting' && status !== 'waiting') continue; r.history.push({ at: at + s * 5 * 3600e3, status: flow[s], userId: tech || 'u-mgr', note: flow[s] === 'diagnosing' ? 'Opened device for inspection' : '' }); }
      if (status === 'cancelled') r.history.push({ at: at + 2 * DAY, status: 'cancelled', userId: 'u-mgr', note: 'Board damaged — customer declined the quote' });
      r.status = status; d.repairs.push(r);
    });
    // held sale
    d.held.push({ id: uid(), at: now - 40 * 60e3, userId: 'u-cash', label: 'Customer getting cash from ATM', cart: { lines: [{ kind: 'product', productId: 'p-glass-sam', name: product('p-glass-sam').name, sku: 'GLASS-SAM', brand: 'Generic', category: 'accessories', qty: 2, price: 5, disc: 0, taxable: true, warrantyMonths: 0, unitIds: [] }, { kind: 'product', productId: 'p-pb-10k', name: product('p-pb-10k').name, sku: 'PB-10K', brand: 'Anker', category: 'accessories', qty: 1, price: 25, disc: 0, taxable: true, warrantyMonths: 12, unitIds: [] }], customerId: 'c-8', disc: null, tradeIns: [], note: '' } });
    d.audit.push({ id: uid(), at: now - DAY, userId: 'u-owner', action: 'settings', detail: 'Demo data generated' });
    return d;
  }

  window.POS = {
    CATS, CAT, PAY, ROLES, PERMS, PERM_LABEL, REPAIR, UNIT_STATUS, MOVE, DAY, r2, sum, day0,
    get db() { return db; }, load, save, reset, replace, onChange: (fn) => listeners.add(fn), setStore, hasStored, adopt, recomputeStock, emptyShop, VERSION, setNumberHook: (fn) => { numberHook = fn; },
    product, customer, user, supplier, unit, unitByImei, unitsOf, stockOf, saleNo, poNo, repNo, luhnOk, sha256,
    currentUser, login, logout, can, checkPin, log, cartTotals, emptyCart, completeSale, refundSale, holdCart, takeHeld,
    saveProduct, adjustStock, applyCount, setUnitStatus, addUnits, buyIn, savePO, setPOStatus, receivePO, onOrder,
    saveCustomer, adjustCredit, saveSupplier, createRepair, setRepairStatus, repairPart, repairTotal, repairCost,
    currentShift, openShift, cashMove, shiftSummary, closeShift, saveUser, saveSettings,
    money, soldUnits, velocityMap, reorderSuggestions, warranty, customerStats
  };
})();
