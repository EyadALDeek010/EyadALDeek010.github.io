/* Signal POS — Dashboard, Products, Stock, Purchasing, Customers, Repairs */
(() => {
  'use strict';
  const { el, toast } = Kit;
  const { ic, money, sheet, requirePerm, badge, stockBadge, input, select, field, table, dt, dtf, dday, kpi, tabs, num } = UI;
  const V = (window.Views = window.Views || {});
  const DAY = POS.DAY, r2 = POS.r2;

  /* ---------- aggregation shared with Reports ---------- */
  function agg(from, to, filter) {
    const a = { gross: 0, refunds: 0, net: 0, tax: 0, cost: 0, count: 0, units: 0, disc: 0 };
    POS.db.sales.forEach((s) => {
      if (s.at >= from && s.at < to && (!filter || filter(s))) { a.gross += s.total; a.tax += s.tax; a.count++; a.disc += s.discount; s.lines.forEach((l) => { a.net += l.total - l.tax; a.cost += l.cost; a.units += l.qty; }); }
      s.refunds.forEach((r) => { if (r.at >= from && r.at < to && (!filter || filter(s))) { a.refunds += r.amount; a.net -= r.net; a.tax -= r.tax; a.cost -= r.cost; } });
    });
    a.revenue = r2(a.gross - a.refunds); a.profit = r2(a.net - a.cost); a.avg = a.count ? a.gross / a.count : 0; a.margin = a.net ? (a.profit / a.net) * 100 : 0;
    return a;
  }
  function daily(days, end = Date.now()) {
    const t0 = POS.day0(end); const out = [];
    for (let i = days - 1; i >= 0; i--) { const f = t0 - i * DAY; const a = agg(f, f + DAY); const d = new Date(f); out.push({ label: I18N.isAr ? `${d.getDate()}/${d.getMonth() + 1}` : d.toLocaleDateString(I18N.loc(), { day: 'numeric', month: days > 20 ? 'numeric' : 'short' }), full: d.toLocaleDateString(I18N.loc(), { weekday: 'short', day: 'numeric', month: 'short' }), value: a.revenue, profit: a.profit, count: a.count }); }
    return out;
  }
  V.agg = agg; V.daily = daily;
  const delta = (a, b) => (b ? ((a - b) / b) * 100 : null);

  /* ---------- insights engine ---------- */
  function insights() {
    const out = []; const now = Date.now(), t0 = POS.day0(), sales = POS.db.sales;
    // pace vs same weekday
    const hrs = now - t0; const today = agg(t0, now).revenue;
    const past = [1, 2, 3, 4].map((w) => agg(t0 - w * 7 * DAY, t0 - w * 7 * DAY + hrs).revenue); const avg = past.reduce((a, b) => a + b, 0) / past.length;
    if (avg > 0) { const d = delta(today, avg); out.push({ icon: d >= 0 ? 'chart' : 'alert', tone: d >= 0 ? 'ok' : 'warn', text: `Today is ${Math.abs(d).toFixed(0)}% ${d >= 0 ? 'ahead of' : 'behind'} your average ${new Date().toLocaleDateString(I18N.loc(), { weekday: 'long' })} at this hour (${money(avg)}).` }); }
    // stock-out risk
    const sug = POS.reorderSuggestions();
    if (sug.length) { const s = sug[0]; out.push({ icon: 'box', tone: 'bad', text: s.stock <= 0 ? `${s.p.name} is out of stock and sells ~${(s.v * 7).toFixed(1)}/week. ${sug.length} item(s) need reordering.` : `${s.p.name} will run out in ~${Math.max(1, Math.round(s.days))} day(s) at the current pace. Suggested reorder: ${s.qty}.`, action: POS.can('purchasing') ? ['Smart reorder', () => App.go('purchasing/reorder')] : null }); }
    // attach rate
    const ph = sales.filter((s) => s.at > now - 30 * DAY && s.lines.some((l) => l.category === 'phones'));
    if (ph.length >= 5) { const att = ph.filter((s) => s.lines.some((l) => /^p-(glass|case)/.test(l.productId || ''))).length; const r = (att / ph.length) * 100; out.push({ icon: 'spark', tone: r < 60 ? 'warn' : 'ok', text: `${r.toFixed(0)}% of phone sales in the last 30 days included a screen protector or case. ${r < 60 ? 'The register now suggests add-ons whenever a phone is in the cart.' : 'Great attach rate — keep it up.'}` }); }
    // dead stock
    const vm = POS.velocityMap(30);
    const dead = POS.db.products.filter((p) => p.active && !p.service && p.category !== 'parts' && POS.stockOf(p) > 0 && !vm[p.id] && p.created < now - 30 * DAY);
    if (dead.length) { const val = dead.reduce((a, p) => a + (p.serialized ? POS.unitsOf(p.id).reduce((b, u) => b + u.cost, 0) : p.stock * p.cost), 0); out.push({ icon: 'layers', tone: 'warn', text: `${dead.length} product(s) haven't sold in 30 days${POS.can('cost') ? `, tying up ${money(val)} at cost` : ''} — e.g. ${dead.slice(0, 2).map((p) => p.name).join(', ')}. Consider a bundle or promotion.` }); }
    // best seller this week
    const wk = {}; sales.filter((s) => s.at > now - 7 * DAY).forEach((s) => s.lines.forEach((l) => { wk[l.name] = (wk[l.name] || 0) + l.total; }));
    const best = Object.entries(wk).sort((a, b) => b[1] - a[1])[0]; if (best) out.push({ icon: 'star', tone: 'accent', text: `Top earner this week: ${best[0]} with ${money(best[1])} in sales.` });
    // peak hour
    const hm = Array.from({ length: 7 }, () => Array(24).fill(0)); sales.filter((s) => s.at > now - 28 * DAY).forEach((s) => { const d = new Date(s.at); hm[d.getDay()][d.getHours()] += s.total; });
    let pk = [0, 0, 0]; hm.forEach((r, di) => r.forEach((v, h) => { if (v > pk[2]) pk = [di, h, v]; }));
    if (pk[2]) out.push({ icon: 'clock', tone: 'accent', text: `Busiest slot over the last 4 weeks: ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][pk[0]]} ${pk[1]}:00–${pk[1] + 1}:00. Plan two people on the counter then.` });
    // repairs
    const late = POS.db.repairs.filter((r) => !['collected', 'cancelled', 'ready'].includes(r.status) && r.due && r.due < now);
    const ready = POS.db.repairs.filter((r) => r.status === 'ready');
    if (late.length || ready.length) out.push({ icon: 'wrench', tone: late.length ? 'bad' : 'ok', text: `${late.length ? `${late.length} repair(s) are past their promised date. ` : ''}${ready.length ? `${ready.length} device(s) are ready — message the customer to collect.` : ''}`, action: ['Repairs', () => App.go('repairs')] });
    return out;
  }

  /* ---------- Dashboard ---------- */
  V.dashboard = () => {
    const u = POS.currentUser(); const now = Date.now(), t0 = POS.day0(); const showCost = POS.can('cost');
    const tday = agg(t0, now), yday = agg(t0 - DAY, now - DAY);
    const d14 = daily(14); const sp = d14.map((d) => d.value);
    const phones = POS.db.sales.filter((s) => s.at >= t0).reduce((a, s) => a + s.lines.filter((l) => l.category === 'phones').reduce((b, l) => b + l.qty - l.returned, 0), 0);
    const h = new Date().getHours(); const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const shift = POS.currentShift();
    const week = agg(now - 7 * DAY, now);
    const mix = {}; POS.db.sales.filter((s) => s.at > now - 7 * DAY).forEach((s) => s.payments.forEach((p) => { mix[p.method] = (mix[p.method] || 0) + p.amount; }));
    const top = {}; POS.db.sales.filter((s) => s.at > now - 7 * DAY).forEach((s) => s.lines.forEach((l) => { if (!l.productId) return; top[l.productId] = top[l.productId] || { qty: 0, total: 0 }; top[l.productId].qty += l.qty; top[l.productId].total += l.total; }));
    const tops = Object.entries(top).sort((a, b) => b[1].total - a[1].total).slice(0, 6);
    const low = POS.db.products.filter((p) => p.active && !p.service && POS.stockOf(p) <= p.reorder).sort((a, b) => POS.stockOf(a) - POS.stockOf(b)).slice(0, 7);
    const reps = POS.db.repairs.filter((r) => !['collected', 'cancelled'].includes(r.status)).sort((a, b) => (a.due || 0) - (b.due || 0)).slice(0, 5);
    const recent = [...POS.db.sales].sort((a, b) => b.at - a.at).slice(0, 6);
    return el('div', { class: 'dash' },
      App.head(`${greet}, ${u.name}`, `${new Date().toLocaleDateString(I18N.loc(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${shift ? `Shift open since ${UI.tm(shift.openedAt)}` : 'No shift open'}`, [
        el('button', { class: 'btn', type: 'button', onclick: () => App.go('repairs/new') }, ic('wrench'), 'New repair'),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => App.go('register') }, ic('cart'), 'Open register')]),
      el('div', { class: 'grid grid-4 kpis' },
        kpi("Today's revenue", money(tday.revenue), { icon: 'cash', delta: delta(tday.revenue, yday.revenue), sub: 'vs same time yesterday', spark: UI.spark(sp) }),
        showCost ? kpi('Gross profit today', money(tday.profit), { icon: 'chart', delta: delta(tday.profit, yday.profit), sub: `${tday.margin.toFixed(0)}% margin` }) : kpi('Items sold today', num(tday.units), { icon: 'box', delta: delta(tday.units, yday.units), sub: 'vs yesterday' }),
        kpi('Transactions', num(tday.count), { icon: 'receipt', delta: delta(tday.count, yday.count), sub: `avg basket ${money(tday.avg)}` }),
        kpi('Phones sold today', num(phones), { icon: 'phone', sub: `${num(week.units)} items this week` })),
      el('div', { class: 'grid dash-main' },
        el('section', { class: 'card card-pad' }, el('div', { class: 'sec-head' }, el('h2', { text: 'Last 14 days' }), el('span', { class: 'muted small', text: `${money(d14.reduce((a, d) => a + d.value, 0))} revenue` })),
          UI.barChart(d14, { h: 300, series: showCost ? [{ key: 'value', label: 'Revenue', cls: 'b1' }, { key: 'profit', label: 'Gross profit', cls: 'b2' }] : [{ key: 'value', label: 'Revenue', cls: 'b1' }] })),
        el('section', { class: 'card card-pad insights' }, el('div', { class: 'sec-head' }, el('h2', {}, ic('spark'), ' Smart insights'), el('span', { class: 'muted small', text: 'Updated live' })),
          el('ul', { class: 'ins-list' }, insights().slice(0, 5).map((i) => el('li', { class: `ins ${i.tone}` }, el('span', { class: 'ins-ic' }, ic(i.icon)), el('div', {}, el('p', { text: i.text }), i.action ? el('button', { class: 'linkbtn', type: 'button', text: `${i.action[0]} →`, onclick: i.action[1] }) : null)))))),
      el('div', { class: 'grid grid-3 dash-low' },
        el('section', { class: 'card card-pad' }, el('div', { class: 'sec-head' }, el('h2', { text: 'Low stock' }), el('button', { class: 'linkbtn', type: 'button', text: 'All products →', onclick: () => App.go('products') })),
          low.length ? el('div', { class: 'mini-list' }, low.map((p) => el('button', { type: 'button', class: 'mini-row', onclick: () => V.productDetail(p.id) }, el('span', { class: 'grow clip', text: p.name }), stockBadge(p)))) : el('p', { class: 'muted', text: 'Everything is above its reorder level.' })),
        el('section', { class: 'card card-pad' }, el('div', { class: 'sec-head' }, el('h2', { text: 'Top sellers · 7 days' })),
          el('div', { class: 'mini-list' }, tops.map(([pid, v], i) => el('button', { type: 'button', class: 'mini-row', onclick: () => V.productDetail(pid) }, el('span', { class: 'rank', text: i + 1 }), el('span', { class: 'grow clip', text: POS.product(pid)?.name }), el('span', { class: 'muted small', text: `${v.qty}×` }), el('b', { text: money(v.total) }))))),
        el('section', { class: 'card card-pad' }, el('div', { class: 'sec-head' }, el('h2', { text: 'Payment mix · 7 days' })), UI.donut(Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: POS.PAY[k], value: r2(v) })), { size: 120 }))),
      el('div', { class: 'grid grid-2' },
        el('section', { class: 'card card-pad' }, el('div', { class: 'sec-head' }, el('h2', { text: 'Repairs in progress' }), el('button', { class: 'linkbtn', type: 'button', text: 'Repair board →', onclick: () => App.go('repairs') })),
          reps.length ? el('div', { class: 'mini-list' }, reps.map((r) => el('button', { type: 'button', class: 'mini-row', onclick: () => V.repairDetail(r.id) }, el('span', { class: 'mono small', text: POS.repNo(r.no) }), el('span', { class: 'grow clip', text: `${r.device} — ${POS.customer(r.customerId)?.name || ''}` }), repairBadge(r)))) : el('p', { class: 'muted', text: 'No open repairs.' })),
        el('section', { class: 'card card-pad' }, el('div', { class: 'sec-head' }, el('h2', { text: 'Recent sales' }), el('button', { class: 'linkbtn', type: 'button', text: 'All sales →', onclick: () => App.go('sales') })),
          el('div', { class: 'mini-list' }, recent.map((s) => el('button', { type: 'button', class: 'mini-row', onclick: () => V.saleDetail(s.id) }, el('span', { class: 'mono small', text: POS.saleNo(s.no) }), el('span', { class: 'grow clip', text: s.lines.map((l) => l.name).join(', ') }), el('span', { class: 'muted small', text: Kit.timeAgo(s.at) }), el('b', { text: money(s.total) })))))));
  };

  /* ---------- Products ---------- */
  let pq = '', pcat = 'all', pfilter = 'all';
  V.products = () => {
    const vm = POS.velocityMap(30); const showCost = POS.can('cost'); const t = pq.trim().toLowerCase();
    const rows = POS.db.products.filter((p) => (pfilter === 'archived' ? !p.active : p.active) && (pcat === 'all' || p.category === pcat) &&
      (pfilter === 'all' || pfilter === 'archived' || (pfilter === 'low' && !p.service && POS.stockOf(p) <= p.reorder && POS.stockOf(p) > 0) || (pfilter === 'out' && !p.service && POS.stockOf(p) <= 0) || (pfilter === 'serial' && p.serialized) || (pfilter === 'used' && p.condition !== 'new')) &&
      (!t || `${p.name} ${p.brand} ${p.sku} ${p.barcode}`.toLowerCase().includes(t)));
    const qi = input({ type: 'search', id: 'prod-q', placeholder: 'Search name, brand, SKU or barcode', value: pq });
    qi.addEventListener('input', () => { pq = qi.value; const pos = qi.selectionStart; App.render(); const n = document.getElementById('prod-q'); n.focus(); n.setSelectionRange(pos, pos); });
    const cs = select([['all', 'All categories'], ...POS.CATS.map((c) => [c.id, c.label])], pcat); cs.onchange = () => { pcat = cs.value; App.render(); };
    const chips = el('div', { class: 'chips' }, [['all', 'All'], ['low', 'Low stock'], ['out', 'Out of stock'], ['serial', 'IMEI tracked'], ['used', 'Used & refurb'], ['archived', 'Archived']].map(([id, l]) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(pfilter === id), text: l, onclick: () => { pfilter = id; App.render(); } })));
    const value = rows.reduce((a, p) => a + (p.service ? 0 : p.serialized ? POS.unitsOf(p.id).reduce((b, u) => b + u.cost, 0) : Math.max(0, p.stock) * p.cost), 0);
    const retail = rows.reduce((a, p) => a + (p.service ? 0 : Math.max(0, POS.stockOf(p)) * p.price), 0);
    return el('div', {},
      App.head('Products', `${rows.length} products · ${num(rows.reduce((a, p) => a + (p.service ? 0 : Math.max(0, POS.stockOf(p))), 0))} units on hand${showCost ? ` · ${money(value)} at cost` : ''} · ${money(retail)} at retail`, [
        el('button', { class: 'btn', type: 'button', onclick: () => labels(rows.filter((p) => !p.service)) }, ic('barcode'), 'Print labels'),
        el('button', { class: 'btn', type: 'button', onclick: () => exportProducts(rows) }, ic('download'), 'CSV'),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => productForm() }, ic('plus'), 'New product')]),
      el('div', { class: 'toolbar' }, el('div', { class: 'search' }, ic('search'), qi), cs), el('div', { class: 'toolbar' }, chips),
      el('div', { class: 'card' }, table([
        { key: 'name', label: 'Product', render: (p) => el('div', { class: 'pcell' }, el('span', { class: `pdot c-${p.category}` }), el('div', {}, el('b', { text: p.name }), el('div', { class: 'muted small mono', text: `${p.sku}${p.serialized ? ' · IMEI' : ''}${p.condition !== 'new' ? ` · ${p.condition}` : ''}` }))) },
        { key: 'brand', label: 'Brand' },
        { key: 'category', label: 'Category', render: (p) => POS.CAT[p.category] },
        { key: 'price', label: 'Price', cls: 'num', render: (p) => money(p.price) },
        ...(showCost ? [{ key: 'margin', label: 'Margin', cls: 'num', sort: (p) => (p.price ? (p.price / (1 + (p.taxable ? POS.db.settings.taxRate / 100 : 0)) - p.cost) / p.price : 0), render: (p) => marginBadge(p) }] : []),
        { key: 'sold', label: 'Sold 30d', cls: 'num', sort: (p) => vm[p.id] || 0, render: (p) => num(vm[p.id] || 0) },
        { key: 'stock', label: 'Stock', sort: (p) => (p.service ? 1e9 : POS.stockOf(p)), render: (p) => el('span', { class: 'stock-cell' }, stockBadge(p), POS.onOrder(p.id) ? el('span', { class: 'muted small', text: ` +${POS.onOrder(p.id)} on order` }) : null) }
      ], rows, { sort: { key: 'category', dir: 1 }, onRow: (p) => V.productDetail(p.id), empty: 'No products match.' })));
  };
  function marginBadge(p) {
    const ex = p.price / (1 + (p.taxable ? POS.db.settings.taxRate / 100 : 0)); const m = ex ? ((ex - p.cost) / ex) * 100 : 0;
    return badge(`${m.toFixed(0)}%`, m < 8 ? 'bad' : m < 20 ? 'warn' : 'ok');
  }
  function exportProducts(rows) {
    const c = POS.can('cost');
    UI.download('products.csv', UI.csv([['SKU', 'Barcode', 'Name', 'Brand', 'Category', 'Condition', 'Price', ...(c ? ['Cost'] : []), 'Stock', 'Reorder at', 'IMEI tracked', 'Warranty (months)'], ...rows.map((p) => [p.sku, p.barcode, p.name, p.brand, POS.CAT[p.category], p.condition, p.price, ...(c ? [p.cost] : []), p.service ? '' : POS.stockOf(p), p.reorder, p.serialized ? 'yes' : 'no', p.warrantyMonths])]));
  }
  function labels(list) {
    if (!list.length) return toast('No products to label.', 'error');
    const qty = {}; list.forEach((p) => { qty[p.id] = 1; });
    const body = el('div', { class: 'label-pick' }, list.slice(0, 60).map((p) => { const i = input({ type: 'number', min: '0', max: '50', value: 1, class: 'input sm' }); i.oninput = () => { qty[p.id] = Math.max(0, Math.min(50, +i.value || 0)); }; return el('div', { class: 'lp-row' }, el('span', { class: 'grow clip', text: p.name }), i); }));
    const s = sheet({ title: 'Print shelf labels', sub: `${Math.min(60, list.length)} product(s) — set how many labels each`, body,
      foot: [el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => s.close() }), el('button', { class: 'btn btn-primary', type: 'button', onclick: () => {
        const sheetN = el('div', { class: 'labels' }); list.slice(0, 60).forEach((p) => { for (let k = 0; k < qty[p.id]; k++) sheetN.append(el('div', { class: 'lbl' }, el('b', { text: p.name }), el('span', { class: 'lbl-price', text: money(p.price) }), UI.barcode(p.barcode || p.sku, { h: 30 }))); });
        s.close(); UI.printNode(sheetN, 'labels');
      } }, ic('print'), 'Print')] });
  }
  async function productForm(p0) {
    if (!(await requirePerm('inventory', p0 ? `Edit ${p0.name}` : 'Add a product'))) return null;
    const p = p0 || { sku: '', barcode: '', name: '', brand: '', category: 'accessories', cost: 0, price: 0, serialized: false, condition: 'new', warrantyMonths: 0, reorder: 2, supplierId: '', taxable: true };
    const v = await Kit.formModal({ title: p0 ? `Edit ${p0.name}` : 'New product', submit: p0 ? 'Save changes' : 'Add product', values: { ...p, serialized: p.serialized ? 'yes' : 'no', taxable: p.taxable ? 'yes' : 'no', supplierId: p.supplierId || '' }, fields: [
      { name: 'name', label: 'Product name', required: true, max: 80 },
      { name: 'brand', label: 'Brand', required: true, max: 30, half: true }, { name: 'category', label: 'Category', type: 'select', options: POS.CATS.map((c) => ({ value: c.id, label: c.label })), half: true },
      { name: 'sku', label: 'SKU', required: true, max: 24, half: true }, { name: 'barcode', label: 'Barcode (EAN / UPC)', max: 20, half: true, placeholder: 'Scan it' },
      { name: 'price', label: `Selling price (${POS.db.settings.currency})`, type: 'number', min: 0, step: 0.01, required: true, half: true }, { name: 'cost', label: `Cost (${POS.db.settings.currency})`, type: 'number', min: 0, step: 0.01, half: true },
      { name: 'serialized', label: 'Track IMEI / serial numbers', type: 'select', options: [{ value: 'no', label: 'No — count quantity' }, { value: 'yes', label: 'Yes — each unit has an IMEI' }], half: true },
      { name: 'condition', label: 'Condition', type: 'select', options: [{ value: 'new', label: 'New' }, { value: 'used', label: 'Used' }, { value: 'refurb', label: 'Refurbished' }], half: true },
      { name: 'warrantyMonths', label: 'Warranty (months)', type: 'number', min: 0, maxValue: 60, step: 1, half: true }, { name: 'reorder', label: 'Reorder when stock ≤', type: 'number', min: 0, step: 1, half: true },
      { name: 'supplierId', label: 'Main supplier', type: 'select', options: [{ value: '', label: '— none —' }, ...POS.db.suppliers.map((s) => ({ value: s.id, label: s.name }))], half: true },
      { name: 'taxable', label: `Sales tax (${POS.db.settings.taxRate}%)`, type: 'select', options: [{ value: 'yes', label: 'Taxable' }, { value: 'no', label: 'Exempt' }], half: true }] });
    if (!v) return null;
    const data = { ...v, id: p0?.id, price: r2(Math.max(0, +v.price || 0)), cost: r2(Math.max(0, +v.cost || 0)), warrantyMonths: Math.max(0, parseInt(v.warrantyMonths, 10) || 0), reorder: Math.max(0, parseInt(v.reorder, 10) || 0), serialized: v.serialized === 'yes', taxable: v.taxable === 'yes', supplierId: v.supplierId || null, service: v.category === 'services' };
    if (p0 && p0.serialized !== data.serialized && (POS.unitsOf(p0.id, null).length || p0.stock)) { toast('Tracking mode can only change while the product has no stock history.', 'error'); data.serialized = p0.serialized; }
    if (data.price < data.cost) toast('Heads-up: the price is below cost.', 'error');
    try { const saved = POS.saveProduct(data); toast(p0 ? 'Product updated.' : 'Product added.'); App.render(); return saved; } catch (e) { toast(e.message, 'error'); return null; }
  }
  V.productForm = productForm;

  V.productDetail = (id, tab = 'overview') => {
    const p = POS.product(id); if (!p) return;
    const showCost = POS.can('cost');
    const s = sheet({ title: p.name, sub: `${p.brand} · ${POS.CAT[p.category]} · SKU ${p.sku}`, size: 'wide', body: el('div'), foot: [
      POS.can('inventory') ? el('button', { class: 'btn btn-ghost', type: 'button', text: p.active ? 'Archive' : 'Restore', onclick: () => { p.active = !p.active; POS.log('product', `${p.active ? 'Restored' : 'Archived'} ${p.name}`); POS.save(); s.close(); App.render(); } }) : null,
      el('button', { class: 'btn', type: 'button', onclick: () => labels([p]) }, ic('barcode'), 'Label'),
      !p.serialized && !p.service ? el('button', { class: 'btn', type: 'button', onclick: async () => { s.close(); await adjust(p); } }, ic('layers'), 'Adjust stock') : null,
      el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { s.close(); await productForm(p); } }, ic('edit'), 'Edit')] });
    const paint = (t) => {
      tab = t;
      const sold30 = POS.soldUnits(p.id, 30), sold90 = POS.soldUnits(p.id, 90), st = POS.stockOf(p), v = sold30 / 30;
      const head = UI.tabs([['overview', 'Overview'], ...(p.serialized ? [['units', 'Units / IMEI', POS.unitsOf(p.id, null).length]] : []), ['history', 'Stock history']], tab, paint);
      let body;
      if (tab === 'overview') {
        const weeks = Array.from({ length: 12 }, (_, i) => { const to = Date.now() - i * 7 * DAY; return POS.db.sales.filter((x) => x.at < to && x.at >= to - 7 * DAY).reduce((a, x) => a + x.lines.filter((l) => l.productId === p.id).reduce((b, l) => b + l.qty, 0), 0); }).reverse();
        body = el('div', {},
          el('div', { class: 'grid grid-4 mini-kpis' }, kpi('Price', money(p.price), { sub: showCost ? `cost ${money(p.cost)}` : '' }), kpi('In stock', p.service ? '—' : num(st), { sub: POS.onOrder(p.id) ? `${POS.onOrder(p.id)} on order` : `reorder at ${p.reorder}` }), kpi('Sold · 30 days', num(sold30), { sub: `${num(sold90)} in 90 days` }), kpi('Days of cover', p.service ? '—' : v ? `${Math.round(st / v)}` : '∞', { sub: v ? `${(v * 7).toFixed(1)} per week` : 'no recent sales' })),
          el('div', { class: 'card card-pad mt' }, el('h3', { text: 'Units sold per week (12 weeks)' }), UI.barChart(weeks.map((w, i) => ({ label: i === 11 ? 'now' : `-${11 - i}w`, value: w })), { h: 150, fmt: (x) => `${x} sold`, series: [{ key: 'value', label: 'Units', cls: 'b1' }] })),
          el('dl', { class: 'facts mt' }, [['Barcode', p.barcode || '—'], ['Condition', p.condition], ['Warranty', p.warrantyMonths ? `${p.warrantyMonths} months` : 'None'], ['Tax', p.taxable ? `${POS.db.settings.taxRate}%` : 'Exempt'], ['Supplier', POS.supplier(p.supplierId)?.name || '—'], ['Tracking', p.serialized ? 'Per IMEI / serial' : 'Quantity']].map(([k, val]) => [el('dt', { text: k }), el('dd', { text: val })])),
          p.barcode ? el('div', { class: 'bc-box' }, UI.barcode(p.barcode)) : null);
      } else if (tab === 'units') {
        const units = POS.unitsOf(p.id, null).sort((a, b) => (a.status === 'in_stock' ? -1 : 1) - (b.status === 'in_stock' ? -1 : 1) || b.receivedAt - a.receivedAt);
        body = el('div', {}, POS.can('inventory') ? el('div', { class: 'toolbar' }, el('button', { class: 'btn btn-sm', type: 'button', onclick: async () => {
          const v2 = await Kit.formModal({ title: `Add units — ${p.name}`, submit: 'Add to stock', values: { cost: p.cost }, fields: [{ name: 'imeis', label: 'IMEI / serial numbers (one per line)', type: 'textarea', required: true, max: 4000 }, { name: 'cost', label: 'Unit cost', type: 'number', min: 0, step: 0.01 }, { name: 'note', label: 'Reason', max: 80, placeholder: 'e.g. Found during audit' }] });
          if (!v2) return; const list = [...new Set(v2.imeis.split(/[\s,;]+/).filter(Boolean))];
          try { POS.addUnits(p.id, list, +v2.cost || p.cost, 'adjust', v2.note).forEach((u) => POS.db.moves.push({ id: Kit.uid(), at: Date.now(), productId: p.id, qty: 1, type: 'adjust', ref: '', note: v2.note || 'Manual add', unitId: u.id, userId: POS.currentUser().id })); POS.log('stock', `Added ${list.length} unit(s) of ${p.name}`); POS.save(); toast(`${list.length} unit(s) added.`); paint('units'); App.render(); } catch (e) { toast(e.message, 'error'); }
        } }, ic('plus'), 'Add units')) : null,
        table([
          { key: 'imei', label: 'IMEI / serial', render: (u) => el('button', { type: 'button', class: 'imei link', text: u.imei, onclick: () => { s.close(); V.imeiDetail(u.imei); } }) },
          { key: 'status', label: 'Status', render: (u) => badge(POS.UNIT_STATUS[u.status], u.status === 'in_stock' ? 'ok' : u.status === 'sold' ? '' : 'bad') },
          { key: 'source', label: 'Source', render: (u) => `${u.source}${u.grade ? ` · ${u.grade}` : ''}` },
          { key: 'receivedAt', label: 'Received', render: (u) => dday(u.receivedAt) },
          ...(showCost ? [{ key: 'cost', label: 'Cost', cls: 'num', render: (u) => money(u.cost) }] : []),
          { key: 'act', label: '', sortable: false, render: (u) => u.status !== 'sold' && POS.can('inventory') ? unitMenu(u, () => paint('units')) : u.saleId ? el('span', { class: 'muted small', text: POS.saleNo(POS.db.sales.find((x) => x.id === u.saleId)?.no) }) : '' }
        ], units, { empty: 'No units yet.' }));
      } else {
        const moves = POS.db.moves.filter((m) => m.productId === p.id).sort((a, b) => a.at - b.at); let bal = 0;
        const rows = moves.map((m) => { bal += m.qty; return { ...m, bal }; }).reverse();
        body = table([{ key: 'at', label: 'Date', render: (m) => dt(m.at) }, { key: 'type', label: 'Type', render: (m) => POS.MOVE[m.type] || m.type }, { key: 'ref', label: 'Ref', render: (m) => [m.ref, m.unitId ? ` ${POS.unit(m.unitId)?.imei || ''}` : ''] },
          { key: 'qty', label: 'Change', cls: 'num', render: (m) => el('b', { class: m.qty > 0 ? 'ok-t' : m.qty < 0 ? 'bad-t' : 'muted', text: m.qty > 0 ? `+${m.qty}` : m.qty }) }, { key: 'bal', label: 'Balance', cls: 'num' },
          { key: 'note', label: 'Note', render: (m) => [m.note, m.userId ? el('span', { class: 'muted small', text: ` · ${POS.user(m.userId)?.name || ''}` }) : null] }], rows, { limit: 50, empty: 'No movements yet.' });
      }
      s.setBody(el('div', {}, head, body));
    };
    paint(tab);
  };
  function unitMenu(u, after) {
    const opts = Object.entries(POS.UNIT_STATUS).filter(([k]) => k !== 'sold');
    const sel = select(opts, u.status, { class: 'select sm', 'aria-label': 'Unit status' });
    sel.onchange = async () => { const note = sel.value === 'in_stock' ? '' : (await Kit.formModal({ title: `Mark ${u.imei} as ${POS.UNIT_STATUS[sel.value].toLowerCase()}`, submit: 'Confirm', fields: [{ name: 'note', label: 'Note', max: 100 }] }))?.note; if (note === undefined && sel.value !== 'in_stock') { sel.value = u.status; return; } try { POS.setUnitStatus(u.id, sel.value, note); toast('Unit updated.'); after(); App.render(); } catch (e) { toast(e.message, 'error'); } };
    return sel;
  }
  async function adjust(p) {
    if (!(await requirePerm('inventory', `Adjust stock of ${p.name}`))) return;
    const v = await Kit.formModal({ title: `Adjust stock — ${p.name}`, submit: 'Apply', values: { qty: p.stock, reason: 'Damaged' }, fields: [
      { name: 'qty', label: `New quantity on hand (now ${p.stock})`, type: 'number', min: 0, step: 1, required: true },
      { name: 'reason', label: 'Reason', type: 'select', options: ['Damaged', 'Lost / stolen', 'Found', 'Correction', 'Internal use', 'Supplier return', 'Other'] }, { name: 'note', label: 'Note', max: 100 }] });
    if (!v) return; const d = (parseInt(v.qty, 10) || 0) - p.stock;
    try { POS.adjustStock(p.id, d, `${v.reason}${v.note ? ` — ${v.note}` : ''}`); toast(d ? `Stock ${d > 0 ? 'increased' : 'reduced'} by ${Math.abs(d)}.` : 'No change.'); App.render(); } catch (e) { toast(e.message, 'error'); }
  }

  /* ---------- IMEI lookup ---------- */
  V.imeiDetail = (imei) => {
    const u = POS.unitByImei(imei.trim());
    if (!u) return toast(`IMEI/serial ${imei} is not in the system.`, 'error');
    const p = POS.product(u.productId); const sale = u.saleId && POS.db.sales.find((s) => s.id === u.saleId); const w = POS.warranty(u);
    const hist = POS.db.moves.filter((m) => m.unitId === u.id).sort((a, b) => a.at - b.at);
    const repairs = POS.db.repairs.filter((r) => r.imei === u.imei);
    sheet({ title: `IMEI ${u.imei}`, sub: p.name, body: el('div', {},
      el('div', { class: 'imei-hero' }, el('span', { class: 'imei-ic' }, ic('phone')), el('div', { class: 'grow' }, el('b', { text: p.name }), el('div', { class: 'muted small', text: `${POS.UNIT_STATUS[u.status]}${u.grade ? ` · Grade ${u.grade}` : ''} · ${POS.luhnOk(u.imei) ? 'valid IMEI checksum' : 'serial number'}` })),
        w ? badge(w.months ? (w.active ? `Warranty until ${dday(w.until)}` : `Warranty expired ${dday(w.until)}`) : 'No warranty', w.active ? 'ok' : 'bad') : badge(POS.UNIT_STATUS[u.status], u.status === 'in_stock' ? 'ok' : 'warn')),
      el('dl', { class: 'facts' }, [['Received', `${dday(u.receivedAt)} · ${u.source}${u.sourceRef ? ` ${u.sourceRef}` : ''}`], ['Bought from', u.customerFromId ? POS.customer(u.customerFromId)?.name : u.source === 'po' || u.source === 'opening' ? 'Supplier' : '—'], ...(POS.can('cost') ? [['Unit cost', money(u.cost)]] : []), ['Sold', sale ? `${POS.saleNo(sale.no)} · ${dtf(sale.at)}` : '—'], ['Customer', POS.customer(u.customerId)?.name || '—']].map(([k, v]) => [el('dt', { text: k }), el('dd', { text: v || '—' })])),
      el('h3', { text: 'Timeline' }),
      el('ol', { class: 'timeline' }, hist.map((m) => el('li', {}, el('b', { text: POS.MOVE[m.type] || m.type }), el('span', { class: 'muted small', text: ` ${dtf(m.at)}${m.ref ? ` · ${m.ref}` : ''}${m.note ? ` · ${m.note}` : ''}${m.userId ? ` · ${POS.user(m.userId)?.name || ''}` : ''}` })))),
      repairs.length ? [el('h3', { text: 'Repairs' }), el('div', { class: 'mini-list' }, repairs.map((r) => el('button', { type: 'button', class: 'mini-row', onclick: () => V.repairDetail(r.id) }, el('span', { class: 'mono small', text: POS.repNo(r.no) }), el('span', { class: 'grow', text: r.issue }), repairBadge(r))))] : null),
      foot: [sale ? el('button', { class: 'btn', type: 'button', onclick: () => V.saleDetail(sale.id) }, ic('receipt'), 'Open sale') : null, el('button', { class: 'btn btn-primary', type: 'button', onclick: () => V.productDetail(p.id, 'units') }, ic('box'), 'Product')] });
  };

  /* ---------- Stock ---------- */
  let stab = 'moves', mtype = 'all', mq = '';
  V.stock = (sub) => {
    if (sub) stab = sub;
    const canInv = POS.can('inventory');
    const head = App.head('Stock control', 'Movements ledger, counts, IMEI audits and buy-ins', [
      el('button', { class: 'btn', type: 'button', onclick: async () => { const v = await Kit.formModal({ title: 'IMEI / serial lookup', submit: 'Look up', fields: [{ name: 'imei', label: 'IMEI or serial', required: true, max: 20 }] }); if (v) V.imeiDetail(v.imei); } }, ic('search'), 'IMEI lookup'),
      el('button', { class: 'btn btn-primary', type: 'button', onclick: buyInFlow }, ic('swap'), 'Buy used device')]);
    const t = UI.tabs([['moves', 'Movements'], ['count', 'Stock count'], ['audit', 'IMEI audit'], ['value', 'Valuation']], stab, (x) => { stab = x; App.render(); });
    let body;
    if (stab === 'moves') {
      const qq = mq.trim().toLowerCase();
      const rows = POS.db.moves.filter((m) => (mtype === 'all' || m.type === mtype) && (!qq || (POS.product(m.productId)?.name || '').toLowerCase().includes(qq) || m.ref.toLowerCase().includes(qq) || (m.unitId && POS.unit(m.unitId)?.imei.includes(qq))));
      const qi = input({ type: 'search', id: 'mv-q', placeholder: 'Product, reference or IMEI', value: mq }); qi.oninput = () => { mq = qi.value; const pos = qi.selectionStart; App.render(); const n = document.getElementById('mv-q'); n.focus(); n.setSelectionRange(pos, pos); };
      const ts = select([['all', 'All movement types'], ...Object.entries(POS.MOVE)], mtype); ts.onchange = () => { mtype = ts.value; App.render(); };
      body = el('div', {}, el('div', { class: 'toolbar' }, el('div', { class: 'search' }, ic('search'), qi), ts, el('button', { class: 'btn', type: 'button', onclick: () => UI.download('stock-movements.csv', UI.csv([['Date', 'Product', 'SKU', 'Type', 'Qty', 'Ref', 'IMEI', 'Note', 'User'], ...rows.map((m) => [new Date(m.at).toISOString(), POS.product(m.productId)?.name, POS.product(m.productId)?.sku, POS.MOVE[m.type], m.qty, m.ref, m.unitId ? POS.unit(m.unitId)?.imei : '', m.note, POS.user(m.userId)?.name || ''])])) }, ic('download'), 'CSV')),
        el('div', { class: 'card' }, table([{ key: 'at', label: 'Date', render: (m) => dt(m.at) }, { key: 'product', label: 'Product', sort: (m) => POS.product(m.productId)?.name, render: (m) => el('button', { type: 'button', class: 'linkbtn', text: POS.product(m.productId)?.name, onclick: () => V.productDetail(m.productId, 'history') }) },
          { key: 'type', label: 'Type', render: (m) => badge(POS.MOVE[m.type] || m.type, m.qty > 0 ? 'ok' : m.qty < 0 ? '' : 'warn') }, { key: 'ref', label: 'Reference', render: (m) => [m.ref, m.unitId ? el('span', { class: 'mono small', text: ` ${POS.unit(m.unitId)?.imei || ''}` }) : null] },
          { key: 'qty', label: 'Qty', cls: 'num', render: (m) => el('b', { class: m.qty > 0 ? 'ok-t' : m.qty < 0 ? 'bad-t' : 'muted', text: m.qty > 0 ? `+${m.qty}` : m.qty }) }, { key: 'note', label: 'Note / user', render: (m) => `${m.note}${m.note && m.userId ? ' · ' : ''}${POS.user(m.userId)?.name || ''}` }], rows, { sort: { key: 'at', dir: -1 }, limit: 100 })));
    } else if (stab === 'count') {
      const cc = Kit.store('signal-pos-count'); const counts = cc.get('counts', {});
      const ccat = select([['all', 'All categories'], ...POS.CATS.filter((c) => c.id !== 'services').map((c) => [c.id, c.label])], cc.get('cat', 'accessories')); ccat.onchange = () => { cc.set('cat', ccat.value); App.render(); };
      const list = POS.db.products.filter((p) => p.active && !p.serialized && !p.service && (ccat.value === 'all' || p.category === ccat.value));
      const varEl = el('b');
      const recalc = () => { let n = 0, val = 0; list.forEach((p) => { if (counts[p.id] != null && counts[p.id] !== '') { const d = +counts[p.id] - p.stock; if (d) { n++; val += d * p.cost; } } }); varEl.textContent = `${n} variance(s)${POS.can('cost') ? ` · ${money(val)} at cost` : ''}`; };
      body = el('div', {}, el('p', { class: 'muted', text: 'Count what is physically on the shelf. Blank rows are skipped. Your counts are kept as you type, so you can finish later. Serialized phones are counted with the IMEI audit tab.' }),
        el('div', { class: 'toolbar' }, ccat, el('span', { class: 'grow' }), varEl,
          el('button', { class: 'btn', type: 'button', onclick: () => { cc.set('counts', {}); App.render(); } }, 'Clear counts'),
          el('button', { class: 'btn btn-primary', type: 'button', disabled: !canInv, onclick: async () => { const sel = {}; list.forEach((p) => { if (counts[p.id] != null && counts[p.id] !== '') sel[p.id] = Math.max(0, parseInt(counts[p.id], 10) || 0); }); if (!Object.keys(sel).length) return toast('Enter at least one count.', 'error'); if (!(await requirePerm('inventory', 'Apply a stock count'))) return; const n = POS.applyCount(sel, `Count by ${POS.currentUser().name}`); cc.set('counts', {}); toast(`Count applied — ${n} item(s) corrected.`); App.render(); } }, ic('check'), 'Apply count')),
        el('div', { class: 'card' }, table([{ key: 'name', label: 'Product', render: (p) => el('div', {}, el('b', { text: p.name }), el('div', { class: 'muted small mono', text: p.sku })) }, { key: 'stock', label: 'System', cls: 'num' },
          { key: 'count', label: 'Counted', sortable: false, render: (p) => { const i = input({ type: 'number', min: '0', step: '1', class: 'input sm count-in', value: counts[p.id] ?? '', 'aria-label': `Counted ${p.name}` }); i.oninput = () => { counts[p.id] = i.value; cc.set('counts', counts); recalc(); const d = i.closest('tr').querySelector('.var'); const v = i.value === '' ? '' : +i.value - p.stock; d.textContent = v === '' ? '' : v > 0 ? `+${v}` : v; d.className = `var ${v > 0 ? 'ok-t' : v < 0 ? 'bad-t' : 'muted'}`; }; return i; } },
          { key: 'var', label: 'Variance', sortable: false, cls: 'num', render: (p) => { const v = counts[p.id] == null || counts[p.id] === '' ? '' : +counts[p.id] - p.stock; return el('b', { class: `var ${v > 0 ? 'ok-t' : v < 0 ? 'bad-t' : 'muted'}`, text: v === '' ? '' : v > 0 ? `+${v}` : v }); } }], list, { limit: 500 })));
      setTimeout(recalc);
    } else if (stab === 'audit') {
      const ta = el('textarea', { class: 'textarea mono', rows: '8', placeholder: 'Scan every phone on the shelf — one IMEI per line…' });
      const out = el('div');
      const run = () => {
        const seen = new Set(ta.value.split(/[\s,;]+/).filter(Boolean));
        const expected = POS.db.units.filter((u) => u.status === 'in_stock');
        const missing = expected.filter((u) => !seen.has(u.imei) && !seen.has(u.imei2));
        const found = expected.filter((u) => seen.has(u.imei) || seen.has(u.imei2));
        const unknown = [...seen].filter((i) => !POS.unitByImei(i)); const wrong = [...seen].map((i) => POS.unitByImei(i)).filter((u) => u && u.status !== 'in_stock');
        out.replaceChildren(el('div', { class: 'grid grid-4 mini-kpis' }, kpi('Expected', num(expected.length)), kpi('Found', num(found.length), { cls: 'ok' }), kpi('Missing', num(missing.length), { cls: missing.length ? 'bad' : '' }), kpi('Unexpected', num(unknown.length + wrong.length), { cls: unknown.length + wrong.length ? 'warn' : '' })),
          missing.length ? el('div', { class: 'card mt' }, el('div', { class: 'card-pad' }, el('h3', { text: 'Not scanned (should be on the shelf)' })), table([{ key: 'imei', label: 'IMEI', render: (u) => el('span', { class: 'mono', text: u.imei }) }, { key: 'p', label: 'Product', render: (u) => POS.product(u.productId).name }, { key: 'act', label: '', sortable: false, render: (u) => canInv ? el('button', { class: 'btn btn-sm', type: 'button', text: 'Mark missing', onclick: () => { POS.setUnitStatus(u.id, 'missing', 'IMEI audit'); run(); } }) : '' }], missing)) : null,
          wrong.length ? el('div', { class: 'card card-pad mt' }, el('h3', { text: 'Scanned but recorded as not in stock' }), wrong.map((u) => el('div', { class: 'mono small', text: `${u.imei} — ${POS.product(u.productId).name} (${POS.UNIT_STATUS[u.status]})` }))) : null,
          unknown.length ? el('div', { class: 'card card-pad mt' }, el('h3', { text: 'Unknown IMEIs' }), unknown.map((i) => el('div', { class: 'mono small', text: i }))) : null);
      };
      body = el('div', {}, el('p', { class: 'muted', text: 'Scan all IMEI-tracked devices you can physically see. The audit compares them with what the system says is in stock.' }), ta, el('div', { class: 'toolbar mt' }, el('button', { class: 'btn btn-primary', type: 'button', onclick: run }, ic('check'), 'Compare'), el('button', { class: 'btn', type: 'button', onclick: () => { ta.value = POS.db.units.filter((u) => u.status === 'in_stock').slice(0, -2).map((u) => u.imei).join('\n'); run(); } }, 'Fill demo scan')), out);
    } else {
      const showCost = POS.can('cost');
      const byCat = POS.CATS.filter((c) => c.id !== 'services').map((c) => { const ps = POS.db.products.filter((p) => p.active && p.category === c.id); const units = ps.reduce((a, p) => a + Math.max(0, POS.stockOf(p)), 0); const cost = ps.reduce((a, p) => a + (p.serialized ? POS.unitsOf(p.id).reduce((b, u) => b + u.cost, 0) : Math.max(0, p.stock) * p.cost), 0); const retail = ps.reduce((a, p) => a + Math.max(0, POS.stockOf(p)) * p.price, 0); return { c, units, cost, retail }; });
      const tot = byCat.reduce((a, x) => ({ units: a.units + x.units, cost: a.cost + x.cost, retail: a.retail + x.retail }), { units: 0, cost: 0, retail: 0 });
      body = el('div', {}, el('div', { class: 'grid grid-3 mini-kpis' }, kpi('Units on hand', num(tot.units)), showCost ? kpi('Value at cost', money(tot.cost)) : null, kpi('Value at retail', money(tot.retail), { sub: showCost ? `${money(tot.retail - tot.cost)} potential gross (incl. tax)` : '' })),
        el('div', { class: 'card mt' }, table([{ key: 'c', label: 'Category', sort: (x) => x.c.label, render: (x) => x.c.label }, { key: 'units', label: 'Units', cls: 'num', render: (x) => num(x.units) }, ...(showCost ? [{ key: 'cost', label: 'At cost', cls: 'num', render: (x) => money(x.cost) }] : []), { key: 'retail', label: 'At retail', cls: 'num', render: (x) => money(x.retail) }], byCat, { sort: { key: 'retail', dir: -1 } })),
        showCost ? el('div', { class: 'card card-pad mt' }, el('h3', { text: 'Share of stock value (cost)' }), UI.donut(byCat.filter((x) => x.cost > 0).sort((a, b) => b.cost - a.cost).map((x) => ({ label: x.c.label, value: r2(x.cost) })))) : null);
    }
    return el('div', {}, head, t, body);
  };
  async function buyInFlow() {
    if (!(await requirePerm('buyin', 'Buy a used device from a customer'))) return;
    const prods = POS.db.products.filter((p) => p.serialized && p.active).sort((a, b) => (a.condition === 'new') - (b.condition === 'new') || a.name.localeCompare(b.name));
    const v = await Kit.formModal({ title: 'Buy a used device', submit: 'Buy & add to stock', values: { grade: 'B', payout: 'cash' }, fields: [
      { name: 'productId', label: 'Model (pick a used listing, or create one under Products first)', type: 'select', options: prods.map((p) => ({ value: p.id, label: p.name })) },
      { name: 'imei', label: 'IMEI / serial', required: true, max: 20, half: true }, { name: 'grade', label: 'Grade', type: 'select', options: ['A', 'B', 'C'], half: true },
      { name: 'cost', label: `Price paid (${POS.db.settings.currency})`, type: 'number', min: 1, step: 1, required: true, half: true }, { name: 'payout', label: 'Pay customer by', type: 'select', options: [{ value: 'cash', label: 'Cash from drawer' }, { value: 'credit', label: 'Store credit' }], half: true },
      { name: 'customerId', label: 'Seller (customer)', type: 'select', options: [{ value: '', label: '— choose —' }, ...POS.db.customers.map((c) => ({ value: c.id, label: `${c.name} · ${c.phone}` }))] },
      { name: 'note', label: 'Checks done / notes', type: 'textarea', max: 300, placeholder: 'iCloud/Google lock off · battery health · ID checked' }] });
    if (!v) return;
    if (!v.customerId) return toast('Record who sold the device (ID check is required for second-hand phones).', 'error');
    if (v.imei.length === 15 && !POS.luhnOk(v.imei)) toast('Warning: IMEI checksum does not match.', 'error');
    try { const u = POS.buyIn({ ...v, cost: r2(+v.cost) }); toast(`Bought — ${u.imei} is now in stock.`); App.render(); } catch (e) { toast(e.message, 'error'); }
  }

  /* ---------- Purchasing ---------- */
  let ptab = 'orders';
  V.purchasing = (sub) => {
    if (sub) ptab = sub;
    const head = App.head('Purchasing', 'Purchase orders, receiving with IMEI capture, suppliers and smart reorder', [el('button', { class: 'btn btn-primary', type: 'button', onclick: () => poEditor() }, ic('plus'), 'New purchase order')]);
    const sug = POS.reorderSuggestions();
    const t = UI.tabs([['orders', 'Purchase orders', POS.db.pos.filter((o) => ['draft', 'ordered', 'partial'].includes(o.status)).length], ['reorder', 'Smart reorder', sug.length], ['suppliers', 'Suppliers', POS.db.suppliers.length]], ptab, (x) => { ptab = x; App.render(); });
    let body;
    if (ptab === 'orders') {
      body = el('div', { class: 'card' }, table([
        { key: 'no', label: 'PO', render: (o) => el('b', { class: 'mono', text: POS.poNo(o.no) }) }, { key: 'at', label: 'Created', render: (o) => dday(o.at) },
        { key: 'sup', label: 'Supplier', sort: (o) => POS.supplier(o.supplierId)?.name, render: (o) => POS.supplier(o.supplierId)?.name },
        { key: 'lines', label: 'Items', sort: (o) => o.lines.length, render: (o) => `${o.lines.reduce((a, l) => a + l.qty, 0)} units · ${o.lines.length} line(s)` },
        { key: 'value', label: 'Value', cls: 'num', sort: (o) => o.lines.reduce((a, l) => a + l.qty * l.cost, 0), render: (o) => money(o.lines.reduce((a, l) => a + l.qty * l.cost, 0)) },
        { key: 'expected', label: 'Expected', render: (o) => (o.expected ? dday(o.expected) : '—') },
        { key: 'status', label: 'Status', render: (o) => poBadge(o) }], POS.db.pos, { sort: { key: 'at', dir: -1 }, onRow: (o) => poDetail(o.id), empty: 'No purchase orders yet.' }));
    } else if (ptab === 'reorder') {
      const pick = new Set(sug.map((x) => x.p.id)); const qty = Object.fromEntries(sug.map((x) => [x.p.id, x.qty]));
      body = el('div', {}, el('div', { class: 'callout' }, ic('spark'), el('p', {}, `Suggestions use the last 30 days of sales, a ${POS.db.settings.leadDays}-day supplier lead time and ${POS.db.settings.coverDays} days of cover, minus what is already on order. Adjust quantities and create draft POs grouped by supplier in one click.`)),
        sug.length ? el('div', { class: 'card' }, table([
          { key: 'pick', label: '', sortable: false, render: (x) => el('input', { type: 'checkbox', checked: true, 'aria-label': `Include ${x.p.name}`, onchange: (e) => { e.target.checked ? pick.add(x.p.id) : pick.delete(x.p.id); } }) },
          { key: 'name', label: 'Product', sort: (x) => x.p.name, render: (x) => el('div', {}, el('b', { text: x.p.name }), el('div', { class: 'muted small', text: POS.supplier(x.p.supplierId)?.name })) },
          { key: 'stock', label: 'Stock', cls: 'num', render: (x) => el('span', {}, x.stock, x.onOrder ? el('span', { class: 'muted small', text: ` +${x.onOrder}` }) : null) },
          { key: 'v', label: 'Sells / week', cls: 'num', render: (x) => (x.v * 7).toFixed(1) },
          { key: 'days', label: 'Days left', cls: 'num', render: (x) => badge(isFinite(x.days) ? `${Math.floor(x.days)} d` : '—', x.days < 3 ? 'bad' : 'warn') },
          { key: 'qty', label: 'Order qty', sortable: false, render: (x) => { const i = input({ type: 'number', min: '1', step: '1', value: x.qty, class: 'input sm' }); i.oninput = () => { qty[x.p.id] = Math.max(1, parseInt(i.value, 10) || 1); }; return i; } },
          { key: 'cost', label: 'Est. cost', cls: 'num', render: (x) => money(x.qty * x.p.cost) }], sug, { sort: { key: 'days', dir: 1 } })) : el('div', { class: 'empty' }, el('b', { text: 'Nothing to reorder' }), 'All items have enough cover.'),
        sug.length ? el('div', { class: 'toolbar mt end' }, el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => {
          if (!(await requirePerm('purchasing'))) return;
          const by = {}; sug.filter((x) => pick.has(x.p.id)).forEach((x) => { (by[x.p.supplierId] = by[x.p.supplierId] || []).push({ productId: x.p.id, qty: qty[x.p.id], cost: x.p.cost, received: 0 }); });
          const n = Object.entries(by).map(([sid, lines]) => POS.savePO({ supplierId: sid, lines, note: 'Created from smart reorder' })).length;
          toast(`${n} draft purchase order(s) created.`); ptab = 'orders'; App.render();
        } }, ic('truck'), 'Create draft POs')) : null);
    } else {
      body = el('div', {}, el('div', { class: 'toolbar end' }, el('button', { class: 'btn', type: 'button', onclick: () => supplierForm() }, ic('plus'), 'Add supplier')),
        el('div', { class: 'card' }, table([{ key: 'name', label: 'Supplier', render: (s) => el('b', { text: s.name }) }, { key: 'contact', label: 'Contact' }, { key: 'phone', label: 'Phone' }, { key: 'email', label: 'Email' }, { key: 'terms', label: 'Terms' },
          { key: 'n', label: 'Products', cls: 'num', sort: (s) => POS.db.products.filter((p) => p.supplierId === s.id).length, render: (s) => POS.db.products.filter((p) => p.supplierId === s.id).length },
          { key: 'spend', label: 'Received (all time)', cls: 'num', sort: (s) => spend(s.id), render: (s) => money(spend(s.id)) }], POS.db.suppliers, { onRow: (s) => supplierForm(s) })));
    }
    return el('div', {}, head, t, body);
  };
  const spend = (sid) => POS.db.pos.filter((o) => o.supplierId === sid).reduce((a, o) => a + o.lines.reduce((b, l) => b + l.received * l.cost, 0), 0);
  const poBadge = (o) => badge({ draft: 'Draft', ordered: 'Ordered', partial: 'Part received', received: 'Received', cancelled: 'Cancelled' }[o.status], { draft: '', ordered: 'accent', partial: 'warn', received: 'ok', cancelled: 'bad' }[o.status]);
  async function supplierForm(s) {
    if (!(await requirePerm('purchasing'))) return;
    const v = await Kit.formModal({ title: s ? s.name : 'New supplier', submit: 'Save', values: s || {}, fields: [{ name: 'name', label: 'Company', required: true, max: 60 }, { name: 'contact', label: 'Contact person', max: 40, half: true }, { name: 'phone', label: 'Phone', max: 20, half: true }, { name: 'email', label: 'Email', type: 'email', max: 60, half: true }, { name: 'terms', label: 'Payment terms', max: 30, half: true }] });
    if (!v) return; POS.saveSupplier({ ...v, id: s?.id }); toast('Supplier saved.'); App.render();
  }
  async function poEditor(o0) {
    if (!(await requirePerm('purchasing'))) return;
    const o = o0 ? JSON.parse(JSON.stringify(o0)) : { supplierId: POS.db.suppliers[0].id, lines: [], note: '', expected: null };
    const sup = select(POS.db.suppliers.map((s) => [s.id, s.name]), o.supplierId);
    const exp = input({ type: 'date', value: o.expected ? new Date(o.expected).toISOString().slice(0, 10) : '' });
    const note = input({ type: 'text', value: o.note, maxlength: '200', placeholder: 'Note for supplier' });
    const linesBox = el('div'); const totalEl = el('b');
    const addSel = select([['', 'Add a product…'], ...POS.db.products.filter((p) => p.active && !p.service).sort((a, b) => a.name.localeCompare(b.name)).map((p) => [p.id, `${p.name} (stock ${POS.stockOf(p)})`])], '');
    addSel.onchange = () => { const p = POS.product(addSel.value); if (p && !o.lines.some((l) => l.productId === p.id)) o.lines.push({ productId: p.id, qty: Math.max(1, p.reorder * 2), cost: p.cost, received: 0 }); addSel.value = ''; paint(); };
    const paint = () => { linesBox.replaceChildren(...(o.lines.length ? o.lines.map((l, i) => { const p = POS.product(l.productId); const q = input({ type: 'number', min: '1', step: '1', value: l.qty, class: 'input sm', 'aria-label': 'Quantity' }); const c = input({ type: 'number', min: '0', step: '0.01', value: l.cost, class: 'input sm', 'aria-label': 'Unit cost' }); q.oninput = () => { l.qty = Math.max(1, parseInt(q.value, 10) || 1); tot(); }; c.oninput = () => { l.cost = r2(+c.value || 0); tot(); };
      return el('div', { class: 'po-line' }, el('span', { class: 'grow clip', text: p.name }), el('label', { class: 'small muted' }, 'Qty ', q), el('label', { class: 'small muted' }, 'Cost ', c), el('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Remove line', onclick: () => { o.lines.splice(i, 1); paint(); } }, ic('x'))); }) : [el('p', { class: 'muted', text: 'No lines yet — add products below.' })])); tot(); };
    const tot = () => { totalEl.textContent = money(o.lines.reduce((a, l) => a + l.qty * l.cost, 0)); };
    paint();
    const s = sheet({ title: o0 ? `Edit ${POS.poNo(o0.no)}` : 'New purchase order', body: el('div', {}, el('div', { class: 'row' }, field('Supplier', sup), field('Expected delivery', exp)), field('Note', note), el('h3', { text: 'Lines' }), linesBox, addSel, el('div', { class: 'sum-row strong mt' }, el('span', { text: 'Order value' }), totalEl)),
      foot: [el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => s.close() }), el('button', { class: 'btn btn-primary', type: 'button', text: 'Save draft', onclick: () => {
        if (!o.lines.length) return toast('Add at least one product.', 'error');
        const saved = POS.savePO({ id: o0?.id, supplierId: sup.value, expected: exp.value ? new Date(exp.value).getTime() : null, note: note.value.trim(), lines: o.lines });
        s.close(); App.render(); poDetail(saved.id);
      } })] });
  }
  function poDetail(id) {
    const o = POS.db.pos.find((x) => x.id === id); const sp = POS.supplier(o.supplierId);
    const s = sheet({ title: `${POS.poNo(o.no)} · ${sp?.name}`, sub: `Created ${dday(o.at)}${o.expected ? ` · expected ${dday(o.expected)}` : ''}`, size: 'wide', body: el('div', {},
      el('div', { class: 'toolbar' }, poBadge(o), o.note ? el('span', { class: 'muted', text: o.note }) : null),
      el('div', { class: 'card' }, table([{ key: 'p', label: 'Product', render: (l) => POS.product(l.productId)?.name }, { key: 'qty', label: 'Ordered', cls: 'num' }, { key: 'received', label: 'Received', cls: 'num', render: (l) => el('b', { class: l.received >= l.qty ? 'ok-t' : '', text: l.received }) }, { key: 'cost', label: 'Unit cost', cls: 'num', render: (l) => money(l.cost) }, { key: 't', label: 'Line total', cls: 'num', render: (l) => money(l.qty * l.cost) }], o.lines, { sort: { key: 'p', dir: 1 } })),
      el('div', { class: 'sum-row strong mt' }, el('span', { text: 'Order value' }), el('b', { text: money(o.lines.reduce((a, l) => a + l.qty * l.cost, 0)) }))),
      foot: [
        ['draft', 'ordered'].includes(o.status) ? el('button', { class: 'btn btn-ghost danger-t', type: 'button', text: 'Cancel PO', onclick: async () => { if (await Kit.confirmModal('Cancel this purchase order?', 'It will be kept for reference.', 'Cancel PO')) { POS.setPOStatus(o.id, 'cancelled'); s.close(); App.render(); } } }) : null,
        el('button', { class: 'btn', type: 'button', onclick: () => UI.printNode(poPrint(o), 'doc') }, ic('print'), 'Print'),
        o.status === 'draft' ? el('button', { class: 'btn', type: 'button', onclick: () => { s.close(); poEditor(o); } }, ic('edit'), 'Edit') : null,
        o.status === 'draft' ? el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { POS.setPOStatus(o.id, 'ordered'); s.close(); App.render(); toast('Marked as ordered.'); } }, ic('truck'), 'Mark ordered') : null,
        ['ordered', 'partial'].includes(o.status) ? el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { s.close(); receiveFlow(o); } }, ic('download'), 'Receive stock') : null] });
  }
  function poPrint(o) {
    const sp = POS.supplier(o.supplierId), set = POS.db.settings;
    return el('div', { class: 'doc' }, el('div', { class: 'doc-head' }, el('div', {}, el('h1', { text: 'Purchase order' }), el('b', { text: POS.poNo(o.no) }), el('div', { text: dday(o.at) })), el('div', { class: 'right' }, el('b', { text: set.shopName }), el('div', { text: set.branch }), el('div', { text: set.phone }))),
      el('p', {}, el('b', { text: 'Supplier: ' }), `${sp?.name} · ${sp?.contact || ''} · ${sp?.phone || ''}`),
      el('table', { class: 'doc-t' }, el('thead', {}, el('tr', {}, ['SKU', 'Product', 'Qty', 'Unit cost', 'Total'].map((h) => el('th', { text: h })))), el('tbody', {}, o.lines.map((l) => { const p = POS.product(l.productId); return el('tr', {}, [p.sku, p.name, l.qty, money(l.cost, false), money(l.qty * l.cost, false)].map((v) => el('td', { text: v }))); })),
        el('tfoot', {}, el('tr', {}, el('td', { colspan: '4', text: 'Total' }), el('td', { text: money(o.lines.reduce((a, l) => a + l.qty * l.cost, 0)) })))),
      o.note ? el('p', { text: `Note: ${o.note}` }) : null, el('div', { class: 'doc-bar' }, UI.barcode(POS.poNo(o.no), { h: 34 })));
  }
  function receiveFlow(o) {
    const rec = o.lines.map((l) => ({ qty: l.qty - l.received, imeis: '' }));
    const body = el('div', {}, el('p', { class: 'muted', text: 'Enter what actually arrived. IMEI-tracked items need one IMEI/serial per unit — scan them straight into the box.' }),
      o.lines.map((l, i) => { const p = POS.product(l.productId); const left = l.qty - l.received; if (left <= 0) return null;
        const q = input({ type: 'number', min: '0', max: String(left), step: '1', value: left, class: 'input sm' }); q.oninput = () => { rec[i].qty = Math.max(0, Math.min(left, parseInt(q.value, 10) || 0)); cnt(); };
        const ta = p.serialized ? el('textarea', { class: 'textarea mono', rows: '3', placeholder: `${left} IMEI(s), one per line` }) : null; const c = el('span', { class: 'small muted' });
        const cnt = () => { if (ta) { const n = ta.value.split(/[\s,;]+/).filter(Boolean).length; c.textContent = `${n} / ${rec[i].qty} scanned`; c.className = `small ${n === rec[i].qty ? 'ok-t' : 'muted'}`; } };
        if (ta) ta.oninput = () => { rec[i].imeis = ta.value; cnt(); };
        setTimeout(cnt);
        return el('div', { class: 'card card-pad rcv' }, el('div', { class: 'toolbar' }, el('b', { class: 'grow', text: p.name }), el('label', { class: 'small muted' }, `Received (of ${left}) `, q)), ta, ta ? el('div', { class: 'toolbar' }, c, el('button', { class: 'linkbtn', type: 'button', text: 'Generate demo IMEIs', onclick: () => { ta.value = Array.from({ length: rec[i].qty }, () => { const b = '35' + String(Math.floor(Math.random() * 1e6)).padStart(6, '0') + String(Math.floor(Math.random() * 1e6)).padStart(6, '0'); let s2 = 0; for (let k = 0; k < 14; k++) { let d = +b[13 - k]; if (k % 2 === 0) { d *= 2; if (d > 9) d -= 9; } s2 += d; } return b + ((10 - (s2 % 10)) % 10); }).join('\n'); rec[i].imeis = ta.value; cnt(); } })) : null);
      }));
    const s = sheet({ title: `Receive ${POS.poNo(o.no)}`, sub: POS.supplier(o.supplierId)?.name, size: 'wide', body, foot: [el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => s.close() }), el('button', { class: 'btn btn-primary', type: 'button', onclick: () => {
      const receipts = rec.map((r, i) => ({ line: i, qty: r.qty, imeis: [...new Set(r.imeis.split(/[\s,;]+/).filter(Boolean))] })).filter((r) => r.qty > 0);
      if (!receipts.length) return toast('Nothing to receive.', 'error');
      const snapshot = JSON.stringify(POS.db);
      try { POS.receivePO(o.id, receipts); s.close(); App.render(); toast('Stock received and costs updated.'); } catch (e) { POS.replace(JSON.parse(snapshot)); toast(e.message, 'error'); }
    } }, ic('check'), 'Receive')] });
  }

  /* ---------- Customers ---------- */
  let cq = '';
  V.customers = () => {
    const t = cq.trim().toLowerCase();
    const stats = Object.fromEntries(POS.db.customers.map((c) => [c.id, POS.customerStats(c.id)]));
    const rows = POS.db.customers.filter((c) => !t || c.name.toLowerCase().includes(t) || c.phone.includes(t) || (c.email || '').toLowerCase().includes(t));
    const qi = input({ type: 'search', id: 'cust-q', placeholder: 'Search name, phone or email', value: cq }); qi.oninput = () => { cq = qi.value; const pos = qi.selectionStart; App.render(); const n = document.getElementById('cust-q'); n.focus(); n.setSelectionRange(pos, pos); };
    return el('div', {}, App.head('Customers', `${POS.db.customers.length} customers · ${num(POS.db.customers.reduce((a, c) => a + c.points, 0))} loyalty points outstanding`, [
      el('button', { class: 'btn', type: 'button', onclick: () => UI.download('customers.csv', UI.csv([['Name', 'Phone', 'Email', 'Visits', 'Spent', 'Points', 'Credit', 'Last visit'], ...rows.map((c) => [c.name, c.phone, c.email, stats[c.id].visits, stats[c.id].spent, c.points, c.credit, stats[c.id].last ? new Date(stats[c.id].last).toISOString().slice(0, 10) : ''])])) }, ic('download'), 'CSV'),
      el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { const c = await customerForm(); if (c) customerDetail(c.id); } }, ic('plus'), 'New customer')]),
      el('div', { class: 'toolbar' }, el('div', { class: 'search' }, ic('search'), qi)),
      el('div', { class: 'card' }, table([
        { key: 'name', label: 'Customer', render: (c) => el('div', { class: 'pcell' }, UI.avatar({ name: c.name, color: '#64748b' }, 'sm'), el('div', {}, el('b', { text: c.name }), el('div', { class: 'muted small', text: c.phone }))) },
        { key: 'visits', label: 'Visits', cls: 'num', sort: (c) => stats[c.id].visits, render: (c) => stats[c.id].visits },
        { key: 'spent', label: 'Spent', cls: 'num', sort: (c) => stats[c.id].spent, render: (c) => money(stats[c.id].spent) },
        { key: 'points', label: 'Points', cls: 'num', render: (c) => num(c.points) },
        { key: 'credit', label: 'Credit', cls: 'num', render: (c) => (c.credit ? badge(money(c.credit), 'ok') : '—') },
        { key: 'last', label: 'Last visit', sort: (c) => stats[c.id].last || 0, render: (c) => (stats[c.id].last ? Kit.timeAgo(stats[c.id].last) : '—') }], rows, { sort: { key: 'spent', dir: -1 }, onRow: (c) => customerDetail(c.id) })));
  };
  async function customerForm(c0 = {}) {
    const v = await Kit.formModal({ title: c0.id ? `Edit ${c0.name}` : 'New customer', submit: 'Save', values: c0, fields: [{ name: 'name', label: 'Full name', required: true, max: 60 }, { name: 'phone', label: 'Mobile (07XXXXXXXX)', type: 'tel', required: true, max: 14, half: true }, { name: 'email', label: 'Email', type: 'email', max: 60, half: true }, { name: 'notes', label: 'Notes', type: 'textarea', max: 300 }] });
    if (!v) return null;
    if (!/^07[789]\d{7}$/.test(v.phone.replace(/\s/g, ''))) { toast('Enter a Jordanian mobile number like 0791234567.', 'error'); return null; }
    try { const c = POS.saveCustomer({ ...v, id: c0.id }); toast('Customer saved.'); App.render(); return c; } catch (e) { toast(e.message, 'error'); return null; }
  }
  V.customerForm = customerForm;
  function customerDetail(id) {
    const c = POS.customer(id); const st = POS.customerStats(id);
    const devices = POS.db.units.filter((u) => u.customerId === id && u.status === 'sold');
    const reps = POS.db.repairs.filter((r) => r.customerId === id);
    const s = sheet({ title: c.name, sub: `${c.phone}${c.email ? ` · ${c.email}` : ''} · customer since ${dday(c.created)}`, size: 'wide', body: el('div', {},
      el('div', { class: 'grid grid-4 mini-kpis' }, kpi('Lifetime spend', money(st.spent)), kpi('Visits', num(st.visits), { sub: st.last ? `last ${Kit.timeAgo(st.last)}` : '' }), kpi('Loyalty points', num(c.points), { sub: `worth ${money(c.points * POS.db.settings.pointValue)}` }), kpi('Store credit', money(c.credit))),
      c.notes ? el('div', { class: 'callout mt' }, ic('file'), el('p', { text: c.notes })) : null,
      el('h3', { text: `Devices & warranties (${devices.length})` }),
      devices.length ? el('div', { class: 'mini-list card' }, devices.map((u) => { const w = POS.warranty(u); return el('button', { type: 'button', class: 'mini-row', onclick: () => V.imeiDetail(u.imei) }, ic('phone'), el('span', { class: 'grow' }, POS.product(u.productId).name, el('span', { class: 'muted small mono', text: ` ${u.imei}` })), w?.months ? badge(w.active ? `Warranty to ${dday(w.until)}` : 'Warranty expired', w.active ? 'ok' : '') : null); })) : el('p', { class: 'muted', text: 'No IMEI-tracked purchases.' }),
      el('h3', { text: 'Purchase history' }),
      table([{ key: 'no', label: 'Receipt', render: (x) => POS.saleNo(x.no) }, { key: 'at', label: 'Date', render: (x) => dt(x.at) }, { key: 'items', label: 'Items', sortable: false, render: (x) => el('span', { class: 'clip', text: x.lines.map((l) => l.name).join(', ') }) }, { key: 'total', label: 'Total', cls: 'num', render: (x) => money(x.total) }], st.sales, { sort: { key: 'at', dir: -1 }, onRow: (x) => V.saleDetail(x.id), limit: 10, empty: 'No purchases yet.' }),
      reps.length ? [el('h3', { text: 'Repairs' }), el('div', { class: 'mini-list card' }, reps.map((r) => el('button', { type: 'button', class: 'mini-row', onclick: () => V.repairDetail(r.id) }, el('span', { class: 'mono small', text: POS.repNo(r.no) }), el('span', { class: 'grow', text: `${r.device} — ${r.issue}` }), repairBadge(r))))] : null),
      foot: [
        el('button', { class: 'btn btn-ghost', type: 'button', onclick: async () => { if (!(await requirePerm('credit'))) return; const v = await Kit.formModal({ title: `Store credit — ${c.name}`, submit: 'Apply', fields: [{ name: 'amount', label: `Amount (+ add / − remove), now ${money(c.credit)}`, type: 'number', step: 0.01, required: true }, { name: 'reason', label: 'Reason', required: true, max: 80 }] }); if (!v) return; try { POS.adjustCredit(c.id, r2(+v.amount), v.reason); s.close(); customerDetail(id); } catch (e) { toast(e.message, 'error'); } } }, ic('gift'), 'Adjust credit'),
        c.phone ? el('button', { class: 'btn', type: 'button', onclick: () => UI.whatsapp(c.phone, `Hello ${c.name.split(' ')[0]}, this is ${POS.db.settings.shopName}. You have ${c.points} loyalty points (worth ${money(c.points * POS.db.settings.pointValue)}).`) }, ic('whatsapp'), 'WhatsApp') : null,
        el('button', { class: 'btn', type: 'button', onclick: async () => { s.close(); await customerForm(c); } }, ic('edit'), 'Edit'),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { s.close(); V.cartApi.setCustomer(c.id); App.go('register'); } }, ic('cart'), 'Start sale')] });
  }
  V.customerDetail = customerDetail;

  /* ---------- Repairs ---------- */
  let showClosed = false;
  const repairBadge = (r) => { const late = !['collected', 'cancelled', 'ready'].includes(r.status) && r.due && r.due < Date.now(); return badge(late ? `${POS.REPAIR.find((x) => x.id === r.status).label} · late` : POS.REPAIR.find((x) => x.id === r.status).label, late ? 'bad' : r.status === 'ready' ? 'ok' : r.status === 'collected' ? '' : r.status === 'cancelled' ? 'bad' : 'accent'); };
  V.repairBadge = repairBadge;
  V.repairs = (sub) => {
    if (sub === 'new') setTimeout(repairForm, 0);
    const open = POS.db.repairs.filter((r) => !['collected', 'cancelled'].includes(r.status));
    const cols = POS.REPAIR.filter((x) => !['collected', 'cancelled'].includes(x.id));
    return el('div', {}, App.head('Repairs', `${open.length} open ticket(s) · ${open.filter((r) => r.status === 'ready').length} ready for pickup`, [
      el('button', { class: 'btn', type: 'button', onclick: () => { showClosed = !showClosed; App.render(); } }, showClosed ? 'Hide closed' : 'Show closed'),
      el('button', { class: 'btn btn-primary', type: 'button', onclick: repairForm }, ic('plus'), 'Check in a device')]),
      el('div', { class: 'board' }, cols.map((c) => { const items = open.filter((r) => r.status === c.id).sort((a, b) => (a.due || 0) - (b.due || 0)); return el('section', { class: 'col' }, el('div', { class: 'col-head' }, el('b', { text: c.label }), el('span', { class: 'tab-n', text: items.length })),
        items.map((r) => { const cu = POS.customer(r.customerId); const late = r.due && r.due < Date.now() && r.status !== 'ready'; return el('button', { type: 'button', class: `card ticket${late ? ' late' : ''}`, onclick: () => V.repairDetail(r.id) }, el('div', { class: 'tk-top' }, el('span', { class: 'mono small', text: POS.repNo(r.no) }), r.due ? el('span', { class: `small ${late ? 'bad-t' : 'muted'}`, text: late ? `due ${Kit.fmtDate(r.due, { day: 'numeric', month: 'short' })}` : `due ${Kit.fmtDate(r.due, { day: 'numeric', month: 'short' })}` }) : null), el('b', { text: r.device }), el('span', { class: 'small clip2', text: r.issue }), el('span', { class: 'tk-foot' }, el('span', { class: 'muted small', text: cu?.name || '' }), el('b', { class: 'small', text: money(POS.repairTotal(r) || r.estimate) }))); }),
        items.length ? null : el('p', { class: 'muted small center', text: 'Empty' })); })),
      showClosed ? el('div', { class: 'card mt' }, table([{ key: 'no', label: 'Ticket', render: (r) => POS.repNo(r.no) }, { key: 'device', label: 'Device' }, { key: 'issue', label: 'Issue' }, { key: 'cust', label: 'Customer', render: (r) => POS.customer(r.customerId)?.name }, { key: 'status', label: 'Status', render: repairBadge }, { key: 'at', label: 'Checked in', render: (r) => dday(r.at) }], POS.db.repairs.filter((r) => ['collected', 'cancelled'].includes(r.status)), { sort: { key: 'at', dir: -1 }, onRow: (r) => V.repairDetail(r.id) })) : null);
  };
  async function repairForm() {
    const cid = await V.cartApi.pickCustomerOnly(); if (!cid) return;
    const techs = POS.db.users.filter((u) => u.active && u.role !== 'cashier');
    const v = await Kit.formModal({ title: `Check in — ${POS.customer(cid).name}`, submit: 'Create ticket', values: { due: Kit.isoDay(3), techId: techs[0]?.id }, fields: [
      { name: 'device', label: 'Device model', required: true, max: 50, half: true, placeholder: 'e.g. iPhone 13' }, { name: 'imei', label: 'IMEI / serial', max: 20, half: true },
      { name: 'issue', label: 'Reported problem', type: 'textarea', required: true, max: 300 },
      { name: 'condition', label: 'Condition on arrival', max: 80, half: true, placeholder: 'Scratches, dents…' }, { name: 'accessories', label: 'Left with device', max: 60, half: true, placeholder: 'Case, SIM tray, charger' },
      { name: 'estimate', label: `Estimate (${POS.db.settings.currency})`, type: 'number', min: 0, step: 0.5, half: true }, { name: 'deposit', label: 'Cash deposit taken', type: 'number', min: 0, step: 0.5, half: true },
      { name: 'due', label: 'Promised by', type: 'date', half: true }, { name: 'techId', label: 'Technician', type: 'select', options: techs.map((u) => ({ value: u.id, label: u.name })), half: true }] });
    if (!v) return;
    if (+v.deposit > 0 && !(await App.ensureShift())) return;
    try { const r = POS.createRepair({ ...v, customerId: cid, estimate: +v.estimate || 0, deposit: +v.deposit || 0, due: v.due ? new Date(v.due + 'T18:00').getTime() : null }); App.go('repairs'); toast(`Ticket ${POS.repNo(r.no)} created.`); V.repairDetail(r.id); } catch (e) { toast(e.message, 'error'); }
  }
  V.repairDetail = (id) => {
    const r = POS.db.repairs.find((x) => x.id === id); const cu = POS.customer(r.customerId);
    const closed = ['collected', 'cancelled'].includes(r.status);
    const flow = POS.REPAIR.filter((x) => !['collected', 'cancelled'].includes(x.id));
    const partSel = select([['', 'Add a part from stock…'], ...POS.db.products.filter((p) => p.active && !p.serialized && !p.service && (p.category === 'parts' || p.category === 'accessories') && p.stock > 0).map((p) => [p.id, `${p.name} — ${money(p.price)} (${p.stock} left)`])], '');
    const labor = input({ type: 'number', min: '0', step: '0.5', value: r.labor, class: 'input sm', 'aria-label': 'Labour charge' });
    const s = sheet({ title: `${POS.repNo(r.no)} · ${r.device}`, sub: `${cu?.name || ''} · ${cu?.phone || ''} · checked in ${dtf(r.at)}`, size: 'wide', body: el('div'), foot: [] });
    const paint = () => {
      const total = POS.repairTotal(r);
      s.setBody(el('div', { class: 'repair' },
        el('div', { class: 'steps' }, flow.map((f) => el('button', { type: 'button', class: `step${r.status === f.id ? ' on' : ''}${flow.findIndex((x) => x.id === r.status) > flow.indexOf(f) || r.status === 'collected' ? ' done' : ''}`, disabled: closed, onclick: () => { POS.setRepairStatus(r.id, f.id); paint(); App.render(); if (f.id === 'ready' && cu?.phone) toast('Tip: use WhatsApp to tell the customer it is ready.'); } }, f.label))),
        r.status === 'cancelled' ? el('div', { class: 'callout bad' }, ic('alert'), el('p', { text: 'This ticket was cancelled.' })) : null,
        el('div', { class: 'grid grid-2' },
          el('div', {}, el('dl', { class: 'facts' }, [['Problem', r.issue], ['IMEI / serial', r.imei || '—'], ['Condition', r.condition || '—'], ['Left with device', r.accessories || '—'], ['Technician', POS.user(r.techId)?.name || 'Unassigned'], ['Promised by', r.due ? dtf(r.due) : '—'], ['Estimate', money(r.estimate)], ['Deposit paid', money(r.deposit)]].map(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]))),
          el('div', {}, el('h3', { text: 'Parts & labour' }),
            el('div', { class: 'list card' }, r.parts.map((p) => el('div', { class: 'sd-line' }, el('span', { class: 'grow', text: `${p.qty} × ${p.name}` }), el('b', { text: money(p.price * p.qty) }), closed ? null : el('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Return part to stock', onclick: () => { POS.repairPart(r.id, p.productId, -1); paint(); } }, ic('minus')))),
              el('div', { class: 'sd-line' }, el('span', { class: 'grow', text: 'Labour' }), closed ? el('b', { text: money(r.labor) }) : labor)),
            closed ? null : partSel,
            el('div', { class: 'sum-row strong mt' }, el('span', { text: 'Total' }), el('b', { text: money(total) })),
            r.deposit ? el('div', { class: 'sum-row' }, el('span', { text: 'Balance due' }), el('b', { text: money(Math.max(0, total - r.deposit)) })) : null,
            el('h3', { text: 'Notes & history' }),
            closed ? null : el('form', { class: 'note-form', onsubmit: (e) => { e.preventDefault(); const t = e.target.elements.n.value.trim(); if (!t) return; r.history.push({ at: Date.now(), status: r.status, userId: POS.currentUser().id, note: t }); POS.save(); paint(); } }, el('input', { class: 'input', name: 'n', placeholder: 'Add a note (e.g. quoted customer 60 JD, approved)', maxlength: '200' }), el('button', { class: 'btn btn-sm', type: 'submit', text: 'Add' })),
            el('ol', { class: 'timeline' }, [...r.history].reverse().map((h) => el('li', {}, el('b', { text: POS.REPAIR.find((x) => x.id === h.status)?.label }), el('span', { class: 'muted small', text: ` ${dtf(h.at)} · ${POS.user(h.userId)?.name || ''}` }), h.note ? el('div', { class: 'small', text: h.note }) : null)))))));
      s.setFoot(
        !closed ? el('button', { class: 'btn btn-ghost danger-t', type: 'button', text: 'Cancel ticket', onclick: async () => { const v = await Kit.formModal({ title: 'Cancel repair', submit: 'Cancel ticket', fields: [{ name: 'note', label: 'Reason', required: true, max: 120 }] }); if (!v) return; r.parts.slice().forEach((p) => POS.repairPart(r.id, p.productId, -p.qty)); POS.setRepairStatus(r.id, 'cancelled', v.note); if (r.deposit) toast(`Remember to return the ${money(r.deposit)} deposit (record it as Cash out).`); s.close(); App.render(); } }) : null,
        cu?.phone ? el('button', { class: 'btn', type: 'button', onclick: () => UI.whatsapp(cu.phone, r.status === 'ready' ? `Hello ${cu.name.split(' ')[0]}, your ${r.device} (ticket ${POS.repNo(r.no)}) is ready for pickup at ${POS.db.settings.shopName}. Total ${money(POS.repairTotal(r))}${r.deposit ? `, ${money(r.deposit)} already paid` : ''}.` : `Hello ${cu.name.split(' ')[0]}, an update on your ${r.device} (ticket ${POS.repNo(r.no)}): ${POS.REPAIR.find((x) => x.id === r.status).label}.`) }, ic('whatsapp'), 'WhatsApp') : null,
        el('button', { class: 'btn', type: 'button', onclick: () => UI.printNode(claimSlip(r), 'receipt') }, ic('print'), 'Claim slip'),
        r.status === 'ready' ? el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { if (POS.repairTotal(r) <= 0) return toast('Add labour or parts before charging.', 'error'); V.cartApi.addRepair(r); s.close(); App.go('register'); toast('Repair added to the cart — take payment to close the ticket.'); } }, ic('cart'), 'Collect & charge') : null);
    };
    labor.addEventListener('change', () => { r.labor = r2(Math.max(0, +labor.value || 0)); POS.save(); paint(); });
    partSel.addEventListener('change', () => { if (!partSel.value) return; try { POS.repairPart(r.id, partSel.value, 1); } catch (e) { toast(e.message, 'error'); } partSel.value = ''; paint(); });
    paint();
  };
  function claimSlip(r) {
    const set = POS.db.settings, cu = POS.customer(r.customerId);
    const row = (a, b) => el('div', { class: 'rc-row' }, el('span', { text: a }), el('span', { text: b }));
    return el('div', { class: 'rc' }, el('div', { class: 'rc-head' }, el('b', { class: 'rc-shop', text: set.shopName }), el('div', { text: set.branch }), el('div', { text: `Tel ${set.phone}` })), el('div', { class: 'rc-title', text: 'REPAIR CLAIM SLIP' }),
      row('Ticket', POS.repNo(r.no)), row('Checked in', dtf(r.at)), row('Customer', cu?.name || ''), row('Phone', cu?.phone || ''), el('hr'), row('Device', r.device), r.imei ? row('IMEI', r.imei) : null,
      el('div', { class: 'rc-sub', text: `Problem: ${r.issue}` }), el('div', { class: 'rc-sub', text: `Condition: ${r.condition || '—'} · Left: ${r.accessories || '—'}` }), el('hr'),
      row('Estimate', money(r.estimate)), row('Deposit paid', money(r.deposit)), r.due ? row('Ready by', dtf(r.due)) : null,
      el('div', { class: 'rc-bar' }, UI.barcode(POS.repNo(r.no), { h: 36 })), el('p', { class: 'rc-foot', text: 'Bring this slip to collect your device. Devices not collected within 60 days may be disposed of. We are not responsible for data loss — please back up.' }));
  }
})();
