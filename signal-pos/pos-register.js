/* Signal POS — Register (selling screen, IMEI picking, payments, trade-ins, held sales) and Sales history with refunds */
(() => {
  'use strict';
  const { el, toast } = Kit;
  const { ic, money, sheet, requirePerm, badge, stockBadge, input, select, field, table, dt, dtf, receipt, printNode, whatsapp } = UI;
  const V = (window.Views = window.Views || {});
  const cs = Kit.store('signal-pos-cart');
  let cart = cs.get('cart', null) || POS.emptyCart();
  let cat = 'all', q = '';
  const saveCart = () => cs.set('cart', cart);
  const r2 = POS.r2;

  /* ---------- cart operations ---------- */
  const inCart = (pid) => cart.lines.find((l) => l.kind === 'product' && l.productId === pid);
  const unitsInCart = () => new Set(cart.lines.flatMap((l) => l.unitIds || []));
  function lineFor(p) { return { kind: 'product', productId: p.id, name: p.name, sku: p.sku, brand: p.brand, category: p.category, qty: 0, price: p.price, disc: 0, taxable: p.taxable, warrantyMonths: p.warrantyMonths, unitIds: [] }; }
  function addProduct(p, unitIds) {
    if (!p.active) return toast(`${p.name} is archived.`, 'error');
    let l = inCart(p.id);
    if (p.serialized) {
      if (!unitIds) return pickUnits(p);
      if (!l) { l = lineFor(p); cart.lines.push(l); }
      unitIds.forEach((id) => { if (!l.unitIds.includes(id)) l.unitIds.push(id); }); l.qty = l.unitIds.length;
    } else {
      const have = l ? l.qty : 0;
      if (!p.service && have + 1 > p.stock) return toast(`Only ${p.stock} × ${p.name} in stock.`, 'error');
      if (!l) { l = lineFor(p); cart.lines.push(l); }
      l.qty++;
    }
    saveCart(); paintCart(); flash(p.id);
  }
  function addRepair(r) {
    if (cart.lines.some((l) => l.repairId === r.id)) return;
    const total = POS.repairTotal(r);
    cart.lines.push({ kind: 'service', repairId: r.id, name: `Repair ${POS.repNo(r.no)} — ${r.device}`, sku: 'REPAIR', brand: 'Service', category: 'services', qty: 1, price: total, disc: 0, cost: POS.repairCost(r), taxable: true, warrantyMonths: 3, unitIds: [], deposit: r.deposit });
    if (r.customerId && !cart.customerId) cart.customerId = r.customerId;
    saveCart();
  }
  function flash(pid) { requestAnimationFrame(() => { const t = document.querySelector(`[data-pid="${pid}"]`); if (t) { t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); } }); }
  function resolveCode(code) {
    if (!code) return null; const c = code.toLowerCase();
    const p = POS.db.products.find((x) => x.active && (x.barcode === code || x.sku.toLowerCase() === c));
    if (p) return { p };
    const u = POS.unitByImei(code);
    if (u) { if (u.status !== 'in_stock') return { err: `IMEI ${code} is ${POS.UNIT_STATUS[u.status].toLowerCase()}.` }; if (unitsInCart().has(u.id)) return { err: 'That unit is already in the cart.' }; return { p: POS.product(u.productId), unitIds: [u.id] }; }
    return null;
  }
  function scan(code) {
    const hit = resolveCode(code.trim());
    if (!hit) return false;
    if (hit.err) { toast(hit.err, 'error'); return true; }
    addProduct(hit.p, hit.unitIds); toast(`Added ${hit.p.name}`); return true;
  }
  function setCustomer(id) { cart.customerId = id; saveCart(); }
  function clearCart() { cart = POS.emptyCart(); saveCart(); }

  /* ---------- unit (IMEI) picker ---------- */
  function pickUnits(p) {
    const taken = unitsInCart();
    const avail = POS.unitsOf(p.id).filter((u) => !taken.has(u.id)).sort((a, b) => a.receivedAt - b.receivedAt);
    if (!avail.length) return toast(`No ${p.name} units left in stock.`, 'error');
    const chosen = new Set([avail[0].id]); const showCost = POS.can('cost');
    const scanIn = input({ type: 'text', placeholder: 'Scan or type an IMEI / serial to select it', inputmode: 'numeric', autocomplete: 'off' });
    const list = el('div', { class: 'unit-list' });
    const paint = () => list.replaceChildren(...avail.map((u) => el('label', { class: `unit-row${chosen.has(u.id) ? ' on' : ''}` },
      el('input', { type: 'checkbox', checked: chosen.has(u.id), onchange: (e) => { e.target.checked ? chosen.add(u.id) : chosen.delete(u.id); paint(); } }),
      el('span', { class: 'mono', text: u.imei }),
      el('span', { class: 'muted small', text: `${u.source === 'po' ? 'Purchase' : u.source === 'opening' ? 'Opening stock' : u.source === 'trade-in' ? 'Trade-in' : 'Bought in'} · ${Kit.fmtDate(u.receivedAt)}${u.grade ? ` · Grade ${u.grade}` : ''}` }),
      showCost ? el('span', { class: 'small', text: money(u.cost) }) : null)));
    scanIn.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const u = avail.find((x) => x.imei === scanIn.value.trim()); if (u) { chosen.add(u.id); scanIn.value = ''; paint(); } else toast('That IMEI is not an available unit of this product.', 'error'); });
    paint();
    const s = sheet({ title: p.name, sub: `${avail.length} unit(s) in stock — pick the exact device you are handing over`, body: el('div', {}, scanIn, list),
      foot: [el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => s.close() }),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { if (!chosen.size) return toast('Select at least one unit.', 'error'); s.close(); addProduct(p, [...chosen]); } }, ic('cart'), 'Add to cart')] });
    setTimeout(() => scanIn.focus(), 30);
  }

  /* ---------- customer picker ---------- */
  function pickCustomer() {
    return new Promise((resolve) => {
      let picked = false;
      const qi = input({ type: 'search', placeholder: 'Search by name or phone', autocomplete: 'off' });
      const list = el('div', { class: 'list cust-list' });
      const paint = () => {
        const t = qi.value.trim().toLowerCase().replace(/\s/g, '');
        const res = POS.db.customers.filter((c) => !t || c.name.toLowerCase().replace(/\s/g, '').includes(t) || c.phone.includes(t)).slice(0, 30);
        list.replaceChildren(...(res.length ? res.map((c) => el('button', { type: 'button', class: 'cust-row', onclick: () => { picked = true; s.close(); resolve(c.id); } },
          UI.avatar({ name: c.name, color: '#64748b' }), el('span', { class: 'grow' }, el('b', { text: c.name }), el('span', { class: 'muted small', text: c.phone })),
          c.credit ? badge(`Credit ${money(c.credit)}`, 'ok') : null, badge(`${c.points} pts`, 'accent'))) : [el('p', { class: 'muted', text: 'No match — add them as a new customer.' })]));
      };
      qi.addEventListener('input', paint); paint();
      const s = sheet({ title: 'Attach a customer', sub: 'Customers earn loyalty points and get warranty tracking on their devices', body: el('div', {}, qi, list),
        foot: [cart.customerId ? el('button', { class: 'btn btn-ghost', type: 'button', text: 'Remove customer', onclick: () => { picked = true; s.close(); resolve(null); } }) : null,
          el('button', { class: 'btn', type: 'button', onclick: async () => { picked = true; s.close(); const c = await V.customerForm({ name: /\d/.test(qi.value) ? '' : qi.value, phone: /\d/.test(qi.value) ? qi.value : '' }); resolve(c ? c.id : undefined); } }, ic('plus'), 'New customer')],
        onClose: () => { if (!picked) resolve(undefined); } });
      setTimeout(() => qi.focus(), 30);
    });
  }

  /* ---------- line editor / discounts ---------- */
  async function editLine(idx) {
    const l = cart.lines[idx]; const p = l.productId && POS.product(l.productId);
    const price = input({ type: 'number', min: '0', step: '0.01', value: l.price });
    const dType = select([['amt', POS.db.settings.currency], ['pct', '%']], 'amt');
    const dVal = input({ type: 'number', min: '0', step: '0.01', value: l.disc || '' , placeholder: '0' });
    const info = el('p', { class: 'muted small' });
    const calc = () => { const base = (+price.value || 0) * l.qty; const d = dType.value === 'pct' ? base * (+dVal.value || 0) / 100 : +dVal.value || 0; info.textContent = `Line total ${money(Math.max(0, base - d))}${POS.can('cost') && p ? ` · cost ${money(p.serialized ? (l.unitIds.reduce((a, id) => a + POS.unit(id).cost, 0)) : p.cost * l.qty)}` : ''}`; return { base, d: r2(d) }; };
    [price, dType, dVal].forEach((x) => x.addEventListener('input', calc)); calc();
    const s = sheet({ title: l.name, sub: `${l.qty} × ${money(l.price)}`, size: 'narrow', body: el('div', {}, field('Unit price', price, p && p.price !== l.price ? `List price ${money(p.price)}` : ''), el('div', { class: 'row' }, field('Discount type', dType), field('Discount', dVal)), info),
      foot: [el('button', { class: 'btn btn-ghost danger-t', type: 'button', text: 'Remove line', onclick: () => { cart.lines.splice(idx, 1); saveCart(); s.close(); paintCart(); } }),
        el('button', { class: 'btn btn-primary', type: 'button', text: 'Apply', onclick: async () => {
          const np = r2(Math.max(0, +price.value || 0)); const { base, d } = calc();
          if (d > base) return toast('Discount is larger than the line total.', 'error');
          if (np !== l.price && !(await requirePerm('price', `Change ${l.name} price to ${money(np)}`))) return;
          const lim = POS.db.settings.cashierDiscount; if (base && d / base * 100 > lim + 0.01 && !(await requirePerm('discount', `Discount of ${((d / base) * 100).toFixed(0)}% on ${l.name}`))) return;
          l.price = np; l.disc = d; saveCart(); s.close(); paintCart();
        } })] });
  }
  async function cartDiscount() {
    const t = POS.cartTotals(cart);
    const dType = select([['pct', 'Percent %'], ['amt', `Amount (${POS.db.settings.currency})`]], cart.disc?.type || 'pct');
    const dVal = input({ type: 'number', min: '0', step: '0.01', value: cart.disc?.value || '' });
    const quick = el('div', { class: 'chips' }, [5, 10, 15, 20].map((v) => el('button', { class: 'chip', type: 'button', text: `${v}%`, onclick: () => { dType.value = 'pct'; dVal.value = v; } })));
    const s = sheet({ title: 'Discount on whole sale', sub: `Before discount ${money(t.total + t.cartDisc)}`, size: 'narrow', body: el('div', {}, el('div', { class: 'row' }, field('Type', dType), field('Value', dVal)), quick),
      foot: [cart.disc ? el('button', { class: 'btn btn-ghost', type: 'button', text: 'Remove discount', onclick: () => { cart.disc = null; saveCart(); s.close(); paintCart(); } }) : null,
        el('button', { class: 'btn btn-primary', type: 'button', text: 'Apply', onclick: async () => {
          const v = Math.max(0, +dVal.value || 0); const base = t.total + t.cartDisc; const pctv = dType.value === 'pct' ? v : base ? (v / base) * 100 : 0;
          if (pctv > 100) return toast('Discount cannot exceed the total.', 'error');
          if (pctv > POS.db.settings.cashierDiscount + 0.01 && !(await requirePerm('discount', `Sale discount of ${pctv.toFixed(0)}%`))) return;
          cart.disc = v ? { type: dType.value, value: v } : null; saveCart(); s.close(); paintCart();
        } })] });
  }

  /* ---------- trade-in ---------- */
  async function tradeIn() {
    if (!(await requirePerm('buyin', 'Accept a trade-in device'))) return;
    const prods = POS.db.products.filter((p) => p.serialized && p.active).sort((a, b) => (a.condition === 'new') - (b.condition === 'new') || a.name.localeCompare(b.name));
    const ps = select(prods.map((p) => [p.id, `${p.name}${p.condition !== 'new' ? '' : ' (new model listing)'}`]));
    const imei = input({ type: 'text', inputmode: 'numeric', maxlength: '20', placeholder: '15-digit IMEI (dial *#06#)', autocomplete: 'off' });
    const grade = select([['A', 'A — like new'], ['B', 'B — light wear'], ['C', 'C — heavy wear / cracked']], 'B');
    const value = input({ type: 'number', min: '1', step: '1', placeholder: 'Offer to customer' });
    const hint = el('p', { class: 'small muted' });
    const suggest = () => { const p = POS.product(ps.value); const g = { A: 1.12, B: 1, C: 0.65 }[grade.value]; const ref = p.condition === 'new' ? p.price * 0.55 : p.cost; const v = Math.round(ref * g); hint.textContent = `Suggested offer ≈ ${money(v)} for grade ${grade.value}. The device joins stock at the value you enter.`; value.placeholder = `Suggested ${v}`; };
    const imeiHint = el('span', { class: 'hint' });
    imei.addEventListener('input', () => { const v = imei.value.trim(); imeiHint.textContent = v.length === 15 ? (POS.luhnOk(v) ? '✓ Valid IMEI checksum' : '⚠ Checksum does not match — double-check the digits') : ''; });
    [ps, grade].forEach((x) => x.addEventListener('change', suggest)); suggest();
    const s = sheet({ title: 'Trade-in device', sub: 'The value is credited against this sale', body: el('div', {}, field('Model', ps), el('div', { class: 'field' }, el('label', { text: 'IMEI / serial' }), imei, imeiHint), el('div', { class: 'row' }, field('Grade', grade), field(`Value (${POS.db.settings.currency})`, value)), hint),
      foot: [el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => s.close() }), el('button', { class: 'btn btn-primary', type: 'button', onclick: () => {
        const im = imei.value.trim(); const v = r2(+value.value || 0);
        if (im.length < 8) return toast('Enter the device IMEI or serial number.', 'error');
        if (POS.unitByImei(im) || cart.tradeIns.some((t) => t.imei === im)) return toast('This IMEI is already in the system.', 'error');
        if (v <= 0) return toast('Enter the trade-in value.', 'error');
        cart.tradeIns.push({ productId: ps.value, imei: im, grade: grade.value, value: v }); saveCart(); s.close(); paintCart();
      } }, ic('swap'), 'Add trade-in')] });
  }

  /* ---------- held sales ---------- */
  async function hold() {
    if (!cart.lines.length) return toast('Nothing to hold.', 'error');
    const v = await Kit.formModal({ title: 'Park this sale', submit: 'Hold sale', fields: [{ name: 'label', label: 'Note (who / why)', max: 60, placeholder: 'e.g. Customer will come back after work' }] });
    if (!v) return; POS.holdCart(cart, v.label); clearCart(); paintCart(); toast('Sale parked. Resume it from “Held”.');
  }
  function heldList() {
    const items = POS.db.held;
    const s = sheet({ title: 'Held sales', sub: 'Parked carts waiting for the customer', body: items.length ? el('div', { class: 'list card' }, items.map((h) => {
      const t = POS.cartTotals(h.cart); const c = POS.customer(h.cart.customerId);
      return el('div', { class: 'held-row' }, el('div', { class: 'grow' }, el('b', { text: `${money(t.total)} · ${t.items} item(s)` }), el('div', { class: 'muted small', text: `${c ? c.name + ' · ' : ''}${POS.user(h.userId)?.name || ''} · ${Kit.timeAgo(h.at)}${h.label ? ` · “${h.label}”` : ''}` })),
        el('button', { class: 'btn btn-sm', type: 'button', text: 'Discard', onclick: async () => { if (await Kit.confirmModal('Discard held sale?', 'The parked cart will be deleted.', 'Discard')) { POS.takeHeld(h.id); s.close(); heldList(); App.render(); } } }),
        el('button', { class: 'btn btn-sm btn-primary', type: 'button', text: 'Resume', onclick: () => {
          if (cart.lines.length) POS.holdCart(cart, 'Auto-parked when resuming another sale');
          const c2 = POS.takeHeld(h.id); c2.lines = c2.lines.filter((l) => { if (!l.unitIds?.length) return true; l.unitIds = l.unitIds.filter((id) => POS.unit(id)?.status === 'in_stock'); l.qty = l.unitIds.length; return l.qty > 0; });
          cart = c2; saveCart(); s.close(); App.go('register'); toast('Sale resumed.');
        } }));
    })) : el('div', { class: 'empty' }, el('b', { text: 'No held sales' }), 'Use Hold (F8) to park a cart.') });
  }

  /* ---------- payment ---------- */
  async function pay() {
    if (!cart.lines.length) return toast('Add something to the cart first.', 'error');
    if (!(await App.ensureShift())) return;
    const t = POS.cartTotals(cart); const cust = POS.customer(cart.customerId); const set = POS.db.settings;
    const pays = [];
    const tiSum = r2(cart.tradeIns.reduce((a, x) => a + x.value, 0));
    if (tiSum > t.total) return toast(`Trade-in value (${money(tiSum)}) is more than the sale total. Lower the value or add items.`, 'error');
    if (tiSum) pays.push({ method: 'tradein', amount: tiSum, locked: true });
    const dep = r2(cart.lines.reduce((a, l) => a + (l.deposit || 0), 0)); if (dep) pays.push({ method: 'deposit', amount: Math.min(dep, t.total - tiSum), locked: true });
    let method = 'cash';
    const paidSum = () => r2(pays.reduce((a, p) => a + p.amount, 0));
    const remaining = () => r2(t.total - paidSum());
    const amt = input({ type: 'number', min: '0', step: '0.01', inputmode: 'decimal', class: 'input amt-in', 'aria-label': 'Amount' });
    const refIn = input({ type: 'text', placeholder: 'Approval code / last 4 digits (optional)', maxlength: '24' });
    const methodBox = el('div', { class: 'pay-methods' }); const quick = el('div', { class: 'quick-cash' }); const list = el('div', { class: 'pay-list' });
    const big = el('div', { class: 'pay-big' }); const completeBtn = el('button', { class: 'btn btn-primary btn-lg grow', type: 'button' });
    const availPoints = cust ? cust.points : 0; const avail = { credit: cust ? cust.credit : 0, points: r2(availPoints * set.pointValue) };
    const paint = () => {
      const rem = remaining();
      big.replaceChildren(el('div', {}, el('span', { text: 'Total' }), el('b', { text: money(t.total) })), el('div', { class: rem > 0 ? 'due' : 'ok' }, el('span', { text: rem > 0 ? 'Remaining' : 'Change due' }), el('b', { text: money(rem > 0 ? rem : changeDue()) })));
      methodBox.replaceChildren(...['cash', 'card', 'cliq', 'credit', 'points'].map((m) => {
        const dis = (m === 'credit' && !(avail.credit > 0)) || (m === 'points' && !(avail.points >= 0.01));
        return el('button', { type: 'button', class: `pm${method === m ? ' on' : ''}`, disabled: dis, title: dis ? 'Attach a customer with a balance' : '', onclick: () => { method = m; amt.value = defaultAmt(); paint(); amt.focus(); amt.select(); } },
          ic(m === 'cash' ? 'cash' : m === 'card' ? 'card' : m === 'cliq' ? 'phone' : m === 'credit' ? 'gift' : 'star'), el('span', { text: POS.PAY[m] }),
          m === 'credit' && cust ? el('small', { text: money(avail.credit) }) : m === 'points' && cust ? el('small', { text: `${availPoints} pts = ${money(avail.points)}` }) : null);
      }));
      quick.replaceChildren(...(method === 'cash' && rem > 0 ? [...new Set([rem, Math.ceil(rem), Math.ceil(rem / 5) * 5, Math.ceil(rem / 10) * 10, Math.ceil(rem / 20) * 20, Math.ceil(rem / 50) * 50])].slice(0, 5).map((v) => el('button', { class: 'chip', type: 'button', text: v === rem ? 'Exact' : money(v, false), onclick: () => { amt.value = v; addPay(); } })) : []));
      refIn.hidden = !(method === 'card' || method === 'cliq');
      list.replaceChildren(...pays.map((p, i) => el('div', { class: 'pay-row' }, el('span', { class: 'grow', text: `${POS.PAY[p.method]}${p.ref ? ` · ${p.ref}` : ''}${p.points ? ` · ${p.points} pts` : ''}` }), el('b', { text: money(p.tendered ?? p.amount) }),
        p.locked ? el('span', { class: 'icon-btn ghost' }) : el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Remove payment', onclick: () => { pays.splice(i, 1); amt.value = defaultAmt(); paint(); } }, ic('x')))));
      completeBtn.disabled = rem > 0; completeBtn.replaceChildren(ic('check'), rem > 0 ? `Remaining ${money(rem)}` : 'Complete sale (Enter)');
    };
    const changeDue = () => r2(pays.reduce((a, p) => a + (p.tendered != null ? p.tendered - p.amount : 0), 0));
    const defaultAmt = () => { const rem = Math.max(0, remaining()); return method === 'credit' ? Math.min(rem, avail.credit) : method === 'points' ? Math.min(rem, avail.points) : rem; };
    function addPay() {
      const rem = remaining(); let v = r2(+amt.value || 0); if (rem <= 0) return; if (v <= 0) return toast('Enter an amount.', 'error');
      if (method === 'cash') { const applied = Math.min(v, rem); const ex = pays.find((p) => p.method === 'cash' && !p.locked); if (ex) { ex.amount = r2(ex.amount + applied); ex.tendered = r2(ex.tendered + v); } else pays.push({ method, amount: applied, tendered: v }); }
      else if (method === 'points') { v = Math.min(v, rem, avail.points); const pts = Math.ceil(v / set.pointValue - 1e-9); pays.push({ method, amount: v, points: pts }); avail.points = r2(avail.points - v); }
      else if (method === 'credit') { v = Math.min(v, rem, avail.credit); pays.push({ method, amount: v }); avail.credit = r2(avail.credit - v); }
      else { v = Math.min(v, rem); pays.push({ method, amount: v, ref: refIn.value.trim() || undefined }); refIn.value = ''; }
      amt.value = defaultAmt(); paint(); if (remaining() <= 0) completeBtn.focus(); else amt.focus();
    }
    function complete() {
      try {
        const sale = POS.completeSale(cart, pays.map(({ locked, ...p }) => p));
        clearCart(); App.render();
        s.setBody(success(sale)); s.setFoot(
          el('button', { class: 'btn', type: 'button', onclick: () => printNode(receipt(sale, { gift: true })) }, ic('gift'), 'Gift receipt'),
          cust?.phone ? el('button', { class: 'btn', type: 'button', onclick: () => whatsapp(cust.phone, receiptText(sale)) }, ic('whatsapp'), 'WhatsApp') : null,
          el('button', { class: 'btn', type: 'button', onclick: () => printNode(receipt(sale)) }, ic('print'), 'Print receipt'),
          el('button', { class: 'btn btn-primary', type: 'button', onclick: () => s.close() }, ic('plus'), 'New sale (Enter)'));
        s.dlg.querySelector('.modal-foot .btn-primary').focus();
      } catch (e) { toast(e.message, 'error'); }
    }
    amt.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (remaining() <= 0) complete(); else addPay(); } });
    completeBtn.addEventListener('click', complete);
    const s = sheet({ title: 'Take payment', sub: `${t.items} item(s)${cust ? ` · ${cust.name}` : ' · Walk-in customer'}`, size: 'wide', body: el('div', { class: 'pay' },
      el('div', { class: 'pay-left' }, big, methodBox, el('div', { class: 'amt-row' }, amt, el('button', { class: 'btn', type: 'button', onclick: addPay }, ic('plus'), 'Add')), refIn, quick),
      el('div', { class: 'pay-right' }, el('h3', { text: 'Payments' }), list, el('div', { class: 'pay-sum' },
        line('Subtotal', money(t.subtotal)), t.discount ? line('Discounts', `−${money(t.discount)}`) : null, line(`Tax ${set.taxRate}%`, money(t.tax)), line('Total', money(t.total), 'strong'),
        cust ? el('p', { class: 'small muted', text: `${cust.name} will earn about ${Math.floor(t.total * set.earnRate)} points.` }) : null))),
      foot: [el('button', { class: 'btn', type: 'button', text: 'Back to cart', onclick: () => s.close() }), completeBtn] });
    amt.value = defaultAmt(); paint(); setTimeout(() => { amt.focus(); amt.select(); }, 40);
  }
  const line = (a, b, cls = '') => el('div', { class: `sum-row ${cls}` }, el('span', { text: a }), el('b', { text: b }));
  function success(sale) {
    return el('div', { class: 'success' }, el('div', { class: 'success-ic' }, ic('check')), el('h3', { text: `Sale ${POS.saleNo(sale.no)} complete` }),
      sale.change > 0 ? el('p', { class: 'change' }, 'Change due ', el('b', { text: money(sale.change) })) : el('p', { class: 'muted', text: `Paid ${money(sale.total)}` }),
      sale.pointsEarned ? el('p', { class: 'muted small', text: `${sale.pointsEarned} loyalty points earned.` }) : null,
      el('div', { class: 'rc-preview' }, receipt(sale)));
  }
  function receiptText(s) {
    const set = POS.db.settings;
    return [`${set.shopName} — receipt ${POS.saleNo(s.no)}`, dtf(s.at), ...s.lines.map((l) => `${l.qty} × ${l.name}  ${money(l.total)}${l.imeis.length ? `\n   IMEI ${l.imeis.join(', ')}` : ''}${l.warrantyMonths ? `\n   Warranty ${l.warrantyMonths} months` : ''}`), `Total: ${money(s.total)}`, 'Thank you!'].join('\n');
  }

  /* ---------- Register view ---------- */
  let gridBox, cartBox, searchIn;
  V.register = () => {
    searchIn = input({ type: 'search', id: 'reg-search', placeholder: 'Search, scan a barcode or IMEI…  (F2)', autocomplete: 'off', value: q, 'aria-label': 'Search products' });
    searchIn.addEventListener('input', () => { q = searchIn.value; paintGrid(); });
    searchIn.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return; e.preventDefault();
      const v = searchIn.value.trim(); if (!v) return;
      if (!scan(v)) { const res = results(); if (res.length === 1) addProduct(res[0]); else return toast(res.length ? 'Several matches — click the product.' : 'No product, barcode or IMEI matches.', res.length ? undefined : 'error'); }
      searchIn.value = ''; q = ''; paintGrid();
    });
    const counts = {}; POS.db.products.forEach((p) => { if (p.active) counts[p.category] = (counts[p.category] || 0) + 1; });
    const chips = el('div', { class: 'chips cat-chips' }, [['all', 'All'], ...POS.CATS.filter((c) => c.id !== 'parts').map((c) => [c.id, c.label])].map(([id, label]) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(cat === id), onclick: (e) => { cat = id; chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); paintGrid(); } }, label)));
    gridBox = el('div', { class: 'tiles' }); cartBox = el('aside', { class: 'cart card', 'aria-label': 'Cart' });
    paintGrid(); paintCart();
    setTimeout(() => { if (!document.querySelector('dialog[open]') && matchMedia('(min-width: 900px)').matches) searchIn.focus(); }, 30);
    return el('div', { class: 'reg' },
      el('section', { class: 'catalog' }, el('div', { class: 'search reg-search' }, ic('barcode'), searchIn), chips, gridBox),
      cartBox);
  };
  const CAT_ORDER = POS.CATS.map((c) => c.id);
  function results() {
    const t = q.trim().toLowerCase();
    return POS.db.products.filter((p) => p.active && p.category !== 'parts' && (cat === 'all' || p.category === cat) && (!t || `${p.name} ${p.brand} ${p.sku} ${p.barcode}`.toLowerCase().includes(t)))
      .sort((a, b) => (POS.stockOf(b) > 0) - (POS.stockOf(a) > 0) || CAT_ORDER.indexOf(a.category) - CAT_ORDER.indexOf(b.category) || (a.condition !== 'new') - (b.condition !== 'new') || b.price - a.price);
  }
  function paintGrid() {
    if (!gridBox) return;
    const res = results();
    gridBox.replaceChildren(...(res.length ? res.map((p) => {
      const st = POS.stockOf(p); const out = st <= 0; const l = inCart(p.id);
      return el('button', { type: 'button', class: `tile c-${p.category}${out ? ' out' : ''}`, 'data-pid': p.id, disabled: out, onclick: () => addProduct(p), title: `${p.name} · ${p.sku}` },
        el('span', { class: 'tile-top' }, el('span', { class: 'tile-brand', text: p.brand }), p.condition !== 'new' ? badge(p.condition === 'used' ? 'Used' : 'Refurb', 'warn') : null, l ? el('span', { class: 'tile-n', text: l.qty }) : null),
        el('span', { class: 'tile-name', text: p.name }),
        el('span', { class: 'tile-foot' }, el('b', { text: money(p.price) }), el('span', { class: `tile-stock${out ? ' bad' : st <= p.reorder ? ' warn' : ''}`, text: p.service ? 'Service' : out ? 'Out' : `${st} left` })));
    }) : [el('div', { class: 'empty' }, el('b', { text: 'No products found' }), 'Try another search, or scan the barcode.')]));
  }
  function suggestions() {
    const phone = cart.lines.find((l) => l.category === 'phones' && l.productId);
    if (!phone) return [];
    const brand = phone.brand;
    const ids = brand === 'Apple' ? ['p-glass-ip', 'p-case-clr', 'p-chg-20w', 'p-svc-setup'] : brand === 'Samsung' ? ['p-glass-sam', 'p-case-s25u', 'p-chg-45w', 'p-svc-setup'] : ['p-glass-sam', 'p-cbl-cc', 'p-svc-setup', 'p-sd-128'];
    return ids.map(POS.product).filter((p) => p && p.active && !inCart(p.id) && POS.stockOf(p) > 0).slice(0, 3);
  }
  function paintCart() {
    if (!cartBox) return;
    const t = POS.cartTotals(cart); const c = POS.customer(cart.customerId); const held = POS.db.held.length;
    const sug = suggestions();
    cartBox.replaceChildren(
      el('div', { class: 'cart-head' },
        el('button', { type: 'button', class: `cust-btn${c ? ' on' : ''}`, onclick: async () => { const id = await pickCustomer(); if (id !== undefined) { setCustomer(id); paintCart(); } } },
          ic('user'), el('span', { class: 'grow' }, el('b', { text: c ? c.name : 'Walk-in customer' }), el('small', { text: c ? `${c.phone} · ${c.points} pts${c.credit ? ` · credit ${money(c.credit)}` : ''}` : 'Add customer (F9)' }))),
        el('button', { type: 'button', class: 'btn btn-sm', onclick: heldList, title: 'Held sales' }, ic('pause'), `Held${held ? ` (${held})` : ''}`)),
      el('div', { class: 'cart-lines' }, cart.lines.length || cart.tradeIns.length ? [
        ...cart.lines.map((l, i) => {
          const tl = t.lines[i]; const p = l.productId && POS.product(l.productId);
          return el('div', { class: 'cl' },
            el('button', { type: 'button', class: 'cl-main', onclick: () => editLine(i), title: 'Edit price or discount' },
              el('span', { class: 'cl-name', text: l.name }),
              el('span', { class: 'cl-meta' }, `${money(l.price)}${l.disc ? ` · −${money(l.disc)}` : ''}`, l.deposit ? ` · deposit ${money(l.deposit)} paid` : ''),
              l.unitIds?.length ? el('span', { class: 'imeis' }, l.unitIds.map((id) => el('span', { class: 'imei', text: POS.unit(id)?.imei }))) : null),
            el('div', { class: 'cl-side' },
              p && !p.serialized && l.kind === 'product' ? UI.stepper(l.qty, 0, p.service ? 99 : p.stock, (v) => { if (v <= 0) cart.lines.splice(i, 1); else l.qty = v; saveCart(); paintCart(); paintGrid(); })
                : p?.serialized ? el('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: () => pickUnits(p), title: 'Add another unit' }, `×${l.qty}`, ic('plus')) : el('span', { class: 'muted small', text: '×1' }),
              el('b', { class: 'cl-total', text: money(tl.total) }),
              el('button', { type: 'button', class: 'icon-btn sm', 'aria-label': `Remove ${l.name}`, onclick: () => { cart.lines.splice(i, 1); saveCart(); paintCart(); paintGrid(); } }, ic('x'))));
        }),
        ...cart.tradeIns.map((ti, i) => el('div', { class: 'cl tradein' }, el('div', { class: 'cl-main' }, el('span', { class: 'cl-name', text: `Trade-in: ${POS.product(ti.productId)?.name}` }), el('span', { class: 'cl-meta', text: `IMEI ${ti.imei} · Grade ${ti.grade}` })),
          el('div', { class: 'cl-side' }, el('b', { class: 'cl-total', text: `−${money(ti.value)}` }), el('button', { type: 'button', class: 'icon-btn sm', 'aria-label': 'Remove trade-in', onclick: () => { cart.tradeIns.splice(i, 1); saveCart(); paintCart(); } }, ic('x')))))
      ] : el('div', { class: 'cart-empty' }, ic('cart'), el('b', { text: 'Cart is empty' }), el('span', { text: 'Tap a product or scan a barcode / IMEI.' }))),
      sug.length ? el('div', { class: 'xsell' }, el('span', { class: 'xs-t' }, ic('spark'), 'Customers also buy'), el('div', { class: 'xs-list' }, sug.map((p) => el('button', { type: 'button', class: 'xs', onclick: () => addProduct(p) }, el('span', { text: p.name }), el('b', { text: `+ ${money(p.price)}` }))))) : '',
      el('div', { class: 'cart-tools' },
        el('button', { type: 'button', class: 'btn btn-sm', onclick: cartDiscount, disabled: !cart.lines.length }, ic('percent'), cart.disc ? `${cart.disc.type === 'pct' ? cart.disc.value + '%' : money(cart.disc.value)} off` : 'Discount'),
        el('button', { type: 'button', class: 'btn btn-sm', onclick: tradeIn }, ic('swap'), 'Trade-in'),
        el('button', { type: 'button', class: 'btn btn-sm', onclick: hold, disabled: !cart.lines.length }, ic('pause'), 'Hold'),
        el('button', { type: 'button', class: 'btn btn-sm btn-ghost', disabled: !cart.lines.length && !cart.tradeIns.length, onclick: async () => { if (await Kit.confirmModal('Clear the cart?', 'All items in this sale will be removed.', 'Clear')) { clearCart(); paintCart(); paintGrid(); } } }, ic('trash'), 'Clear')),
      el('div', { class: 'cart-sum' },
        line(`Subtotal${POS.db.settings.pricesIncludeTax ? ' (excl. tax)' : ''}`, money(t.subtotal)), t.discount ? line('Discounts', `−${money(t.discount)}`, 'disc') : null, line(`Tax ${POS.db.settings.taxRate}%`, money(t.tax)),
        cart.tradeIns.length ? line('Trade-in credit', `−${money(cart.tradeIns.reduce((a, x) => a + x.value, 0))}`, 'disc') : null),
      el('button', { type: 'button', class: 'btn btn-primary pay-btn', disabled: !cart.lines.length, onclick: pay }, el('span', { text: 'Pay  (F4)' }), el('b', { text: money(r2(t.total - cart.tradeIns.reduce((a, x) => a + x.value, 0))) })));
    const mob = document.getElementById('mob-cart'); if (mob) mob.textContent = `${t.items} item(s) · ${money(t.total)}`;
  }

  /* ---------- Sales history ---------- */
  let sq = '', srange = '7', sstatus = 'all', smethod = 'all';
  V.sales = () => {
    const now = Date.now(); const from = srange === 'all' ? 0 : srange === 'today' ? POS.day0() : now - (+srange) * POS.DAY;
    const t = sq.trim().toLowerCase();
    const rows = POS.db.sales.filter((s) => s.at >= from && (sstatus === 'all' || s.status === sstatus) && (smethod === 'all' || s.payments.some((p) => p.method === smethod)) &&
      (!t || POS.saleNo(s.no).toLowerCase().includes(t) || (POS.customer(s.customerId)?.name || '').toLowerCase().includes(t) || (POS.customer(s.customerId)?.phone || '').includes(t) || s.lines.some((l) => l.name.toLowerCase().includes(t) || l.imeis.some((i) => i.includes(t)))));
    const total = rows.reduce((a, s) => a + s.total, 0), refunds = rows.reduce((a, s) => a + s.refunds.reduce((b, r) => b + r.amount, 0), 0);
    const qi = input({ type: 'search', placeholder: 'Receipt no., customer, phone, product or IMEI', value: sq });
    qi.addEventListener('input', () => { sq = qi.value; const pos = qi.selectionStart; App.render(); const n = document.getElementById('sales-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); qi.id = 'sales-q';
    const rs = select([['today', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['all', 'All time']], srange); rs.onchange = () => { srange = rs.value; App.render(); };
    const st = select([['all', 'Any status'], ['completed', 'Completed'], ['partial', 'Partly refunded'], ['refunded', 'Refunded']], sstatus); st.onchange = () => { sstatus = st.value; App.render(); };
    const pm = select([['all', 'Any payment'], ...Object.entries(POS.PAY).filter(([k]) => !['deposit'].includes(k))], smethod); pm.onchange = () => { smethod = pm.value; App.render(); };
    return el('div', {},
      App.head('Sales', `${rows.length} receipts · ${money(total)} sold${refunds ? ` · ${money(refunds)} refunded` : ''}`, [el('button', { class: 'btn', type: 'button', onclick: () => exportSales(rows) }, ic('download'), 'Export CSV')]),
      el('div', { class: 'toolbar' }, el('div', { class: 'search' }, ic('search'), qi), rs, st, pm),
      el('div', { class: 'card' }, table([
        { key: 'no', label: 'Receipt', render: (s) => el('b', { class: 'mono', text: POS.saleNo(s.no) }) },
        { key: 'at', label: 'Date', render: (s) => dt(s.at) },
        { key: 'cust', label: 'Customer', sort: (s) => POS.customer(s.customerId)?.name || '', render: (s) => POS.customer(s.customerId)?.name || el('span', { class: 'muted', text: 'Walk-in' }) },
        { key: 'items', label: 'Items', sort: (s) => s.lines.length, render: (s) => el('span', { class: 'clip', text: s.lines.map((l) => `${l.qty > 1 ? l.qty + '× ' : ''}${l.name}`).join(', ') }) },
        { key: 'user', label: 'Staff', sort: (s) => POS.user(s.userId)?.name, render: (s) => POS.user(s.userId)?.name || '' },
        { key: 'pay', label: 'Payment', sortable: false, render: (s) => s.payments.map((p) => POS.PAY[p.method]).join(' + ') },
        { key: 'status', label: 'Status', render: (s) => s.status === 'completed' ? badge('Paid', 'ok') : s.status === 'partial' ? badge('Part refund', 'warn') : badge('Refunded', 'bad') },
        { key: 'total', label: 'Total', cls: 'num', render: (s) => el('b', { text: money(s.total) }) }
      ], rows, { sort: { key: 'at', dir: -1 }, onRow: (s) => saleDetail(s.id), empty: 'No sales match these filters.' })));
  };
  function exportSales(rows) {
    const out = [['Receipt', 'Date', 'Customer', 'Staff', 'Product', 'SKU', 'IMEI', 'Qty', 'Unit price', 'Discount', 'Tax', 'Line total', ...(POS.can('cost') ? ['Cost', 'Profit'] : []), 'Returned', 'Payment']];
    rows.forEach((s) => s.lines.forEach((l) => out.push([POS.saleNo(s.no), new Date(s.at).toISOString(), POS.customer(s.customerId)?.name || '', POS.user(s.userId)?.name || '', l.name, l.sku, l.imeis.join(' '), l.qty, l.price, l.disc, l.tax, l.total, ...(POS.can('cost') ? [l.cost, r2(l.total - l.tax - l.cost)] : []), l.returned, s.payments.map((p) => `${POS.PAY[p.method]} ${p.amount}`).join(' + ')])));
    UI.download(`sales-${new Date().toISOString().slice(0, 10)}.csv`, UI.csv(out)); toast('Sales exported.');
  }
  function saleDetail(id) {
    const s = POS.db.sales.find((x) => x.id === id); const c = POS.customer(s.customerId); const showCost = POS.can('cost');
    const profit = r2(s.lines.reduce((a, l) => a + l.total - l.tax - l.cost, 0));
    const sh = sheet({ title: `Receipt ${POS.saleNo(s.no)}`, sub: `${dtf(s.at)} · ${POS.user(s.userId)?.name || ''}${c ? ` · ${c.name}` : ''}`, size: 'wide',
      body: el('div', { class: 'sale-detail' },
        el('div', {},
          el('div', { class: 'grid grid-3 mini-kpis' }, UI.kpi('Total', money(s.total)), UI.kpi('Tax', money(s.tax)), showCost ? UI.kpi('Gross profit', money(profit), { sub: s.total ? `${((profit / (s.total - s.tax)) * 100).toFixed(0)}% margin` : '' }) : UI.kpi('Items', String(s.lines.reduce((a, l) => a + l.qty, 0)))),
          el('h3', { text: 'Items' }),
          el('div', { class: 'list card' }, s.lines.map((l) => el('div', { class: 'sd-line' }, el('div', { class: 'grow' }, el('b', { text: `${l.qty} × ${l.name}` }),
            l.imeis.length ? el('div', { class: 'imeis' }, l.imeis.map((im) => el('button', { type: 'button', class: 'imei link', text: im, onclick: () => { sh.close(); V.imeiDetail(im); } }))) : null,
            el('div', { class: 'muted small', text: `${money(l.price)} each${l.disc ? ` · discount ${money(l.disc)}` : ''}${l.warrantyMonths ? ` · ${l.warrantyMonths}-month warranty` : ''}${showCost ? ` · cost ${money(l.cost)}` : ''}` })),
            l.returned ? badge(`${l.returned} returned`, 'warn') : null, el('b', { text: money(l.total) })))),
          s.tradeIns.length ? [el('h3', { text: 'Trade-ins' }), el('div', { class: 'list card' }, s.tradeIns.map((t) => el('div', { class: 'sd-line' }, el('span', { class: 'grow', text: `${t.name} · ${t.imei}` }), el('b', { text: money(t.value) }))))] : null,
          el('h3', { text: 'Payments' }), el('div', { class: 'list card' }, s.payments.map((p) => el('div', { class: 'sd-line' }, el('span', { class: 'grow', text: `${POS.PAY[p.method]}${p.ref ? ` · ${p.ref}` : ''}${p.tendered != null && p.tendered !== p.amount ? ` · tendered ${money(p.tendered)}` : ''}` }), el('b', { text: money(p.amount) })))),
          s.refunds.length ? [el('h3', { text: 'Refunds' }), el('div', { class: 'list card' }, s.refunds.map((r) => el('div', { class: 'sd-line' }, el('div', { class: 'grow' }, el('b', { text: `${dtf(r.at)} · ${POS.PAY[r.method]}` }), el('div', { class: 'muted small', text: `${r.lines.map((x) => `${x.qty} × ${s.lines[x.line].name}`).join(', ')} · ${r.restock ? 'restocked' : 'not restocked'}${r.reason ? ` · ${r.reason}` : ''} · ${POS.user(r.userId)?.name || ''}` })), el('b', { class: 'bad-t', text: `−${money(r.amount)}` }))))] : null),
        el('div', { class: 'rc-preview' }, receipt(s))),
      foot: [
        s.status !== 'refunded' ? el('button', { class: 'btn', type: 'button', onclick: () => { sh.close(); refundFlow(s.id); } }, ic('undo'), 'Return / refund') : null,
        c?.phone ? el('button', { class: 'btn', type: 'button', onclick: () => whatsapp(c.phone, receiptText(s)) }, ic('whatsapp'), 'WhatsApp') : null,
        el('button', { class: 'btn', type: 'button', onclick: () => printNode(receipt(s, { gift: true })) }, ic('gift'), 'Gift receipt'),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => printNode(receipt(s)) }, ic('print'), 'Print')] });
  }
  async function refundFlow(id) {
    const approver = await requirePerm('refund'); if (!approver) return;
    const s = POS.db.sales.find((x) => x.id === id);
    const sel = s.lines.map((l) => ({ qty: 0, unitIds: [] }));
    const body = el('div', {}); const amountEl = el('b');
    const restock = el('input', { type: 'checkbox', checked: true, id: 'rf-restock' });
    const cust = POS.customer(s.customerId);
    const methods = [...new Set([...s.payments.map((p) => p.method).filter((m) => ['cash', 'card', 'cliq', 'credit'].includes(m)), 'cash'])].map((m) => [m, POS.PAY[m]]);
    if (cust && !methods.some(([m]) => m === 'credit')) methods.push(['credit', 'Store credit']);
    const method = select(methods, methods[0][0]);
    const reason = select([['Changed mind', 'Changed mind'], ['Faulty / defective', 'Faulty / defective'], ['Wrong item', 'Wrong item'], ['Exchanged within 7 days', 'Exchange'], ['Price adjustment', 'Price adjustment'], ['Other', 'Other']]);
    const calc = () => { const a = r2(s.lines.reduce((acc, l, i) => acc + (l.total / l.qty) * sel[i].qty, 0)); amountEl.textContent = money(a); return a; };
    const paint = () => { body.replaceChildren(...s.lines.map((l, i) => {
      const left = l.qty - l.returned;
      if (left <= 0) return el('div', { class: 'rf-line muted' }, el('span', { class: 'grow', text: `${l.name} — already returned` }));
      if (l.unitIds.length) return el('div', { class: 'rf-line' }, el('div', { class: 'grow' }, el('b', { text: l.name }), el('div', { class: 'unit-checks' }, l.unitIds.filter((u) => POS.unit(u)?.saleId === s.id).map((u) => el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: sel[i].unitIds.includes(u), onchange: (e) => { const set = new Set(sel[i].unitIds); e.target.checked ? set.add(u) : set.delete(u); sel[i].unitIds = [...set]; sel[i].qty = set.size; calc(); } }), el('span', { class: 'mono', text: POS.unit(u).imei }))))), el('span', { class: 'muted small', text: money(l.total / l.qty) + ' each' }));
      return el('div', { class: 'rf-line' }, el('div', { class: 'grow' }, el('b', { text: l.name }), el('div', { class: 'muted small', text: `${left} of ${l.qty} returnable · ${money(l.total / l.qty)} each` })), UI.stepper(sel[i].qty, 0, left, (v) => { sel[i].qty = v; paint(); }));
    })); calc(); };
    paint();
    const sh = sheet({ title: `Return items — ${POS.saleNo(s.no)}`, sub: `Approved by ${approver.name}`, body: el('div', {}, el('div', { class: 'list card' }, body),
      el('div', { class: 'row mt' }, field('Refund to', method), field('Reason', reason)),
      el('label', { class: 'chk mt', for: 'rf-restock' }, restock, el('span', { text: 'Put returned items back into sellable stock (untick for faulty items — serialized units are marked defective)' })),
      el('div', { class: 'sum-row strong mt' }, el('span', { text: 'Refund amount' }), amountEl)),
      foot: [el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => sh.close() }), el('button', { class: 'btn btn-danger', type: 'button', onclick: async () => {
        const items = sel.map((x, i) => ({ line: i, qty: x.qty, unitIds: x.unitIds })).filter((x) => x.qty > 0);
        if (!items.length) return toast('Choose what is being returned.', 'error');
        if (method.value === 'cash' && !(await App.ensureShift())) return;
        try { const r = POS.refundSale(s.id, items, { method: method.value, restock: restock.checked, reason: reason.value, approvedBy: approver.id }); sh.close(); App.render(); toast(`Refunded ${money(r.amount)} by ${POS.PAY[r.method]}.`); saleDetail(s.id); } catch (e) { toast(e.message, 'error'); }
      } }, ic('undo'), 'Refund')] });
  }

  V.cartApi = { get: () => cart, pickCustomerOnly: async () => (await pickCustomer()) || null, addProduct, addRepair, setCustomer, scan, pay, hold, pickCustomer: async () => { const id = await pickCustomer(); if (id !== undefined) { setCustomer(id); paintCart(); } }, focusSearch: () => searchIn?.focus(), paint: () => { paintCart(); paintGrid(); }, clear: () => { clearCart(); } };
  V.saleDetail = saleDetail; V.receiptText = receiptText;
})();
