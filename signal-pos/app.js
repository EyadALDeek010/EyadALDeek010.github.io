/* Signal POS — app shell: lock screen, navigation, router, command palette, shortcuts, Reports, Shifts and Settings */
(() => {
  'use strict';
  const { el, $, toast } = Kit;
  const { ic, money, sheet, requirePerm, badge, input, select, field, table, dt, dtf, dday, kpi, num } = UI;
  const V = window.Views; const DAY = POS.DAY, r2 = POS.r2;
  POS.load();

  const NAV = [
    ['dashboard', 'Dashboard', 'grid', null], ['register', 'Register', 'cart', 'sell'], ['sales', 'Sales', 'receipt', null], ['repairs', 'Repairs', 'wrench', 'repairs'],
    ['customers', 'Customers', 'users', 'customers'], ['products', 'Products', 'box', null], ['stock', 'Stock control', 'layers', 'inventory'], ['purchasing', 'Purchasing', 'truck', 'purchasing'],
    ['reports', 'Reports', 'chart', 'reports'], ['shifts', 'Cash & shifts', 'cash', 'shift'], ['settings', 'Settings', 'gear', 'backup']
  ];
  const App = (window.App = {
    route: 'dashboard', sub: '',
    go(path) { if (location.hash === `#/${path}`) App.render(); else location.hash = `#/${path}`; },
    head(title, sub, actions = []) { return el('div', { class: 'page-head' }, el('div', {}, el('h1', { text: title }), sub ? el('p', { text: sub }) : null), el('div', { class: 'head-actions' }, actions)); },
    render, ensureShift
  });
  const main = $('#app');

  /* ---------- lock screen ---------- */
  function lockScreen() {
    let who = null, pin = '';
    const box = el('div', { class: 'lock' });
    const clock = el('div', { class: 'lock-clock' });
    const tick = () => { clock.replaceChildren(el('b', { text: new Date().toLocaleTimeString(I18N.loc(), { hour: '2-digit', minute: '2-digit' }) }), el('span', { text: new Date().toLocaleDateString(I18N.loc(), { weekday: 'long', day: 'numeric', month: 'long' }) })); };
    tick(); const iv = setInterval(() => { if (!document.body.contains(clock)) clearInterval(iv); else tick(); }, 15000);
    const dots = el('div', { class: 'pin-dots' }), err = el('p', { class: 'pin-err', role: 'alert' });
    const paintDots = () => dots.replaceChildren(...Array.from({ length: 4 }, (_, i) => el('span', { class: i < pin.length ? 'on' : '' })));
    const attempt = () => {
      if (!who) return; const u = POS.login(who.id, pin);
      if (u) { document.removeEventListener('keydown', onKey); toast(`Welcome, ${u.name}.`); App.go(u.role === 'cashier' ? 'register' : 'dashboard'); render(); }
      else { err.textContent = 'Wrong PIN — try again.'; pin = ''; paintDots(); dots.classList.add('shake'); setTimeout(() => dots.classList.remove('shake'), 400); }
    };
    const press = (k) => { err.textContent = ''; if (k === 'del') pin = pin.slice(0, -1); else if (pin.length < 6) pin += k; paintDots(); if (pin.length === 4) setTimeout(attempt, 120); };
    const onKey = (e) => { if (!who || document.querySelector('dialog[open]')) return; if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); else if (e.key === 'Enter') attempt(); else if (e.key === 'Escape') { who = null; paint(); } };
    document.addEventListener('keydown', onKey);
    const pins = { owner: '1111', manager: '2222' };
    const paint = () => {
      pin = ''; err.textContent = ''; paintDots();
      const users = POS.db.users.filter((u) => u.active);
      box.replaceChildren(el('div', { class: 'lock-card card' },
        el('div', { class: 'lock-brand' }, el('span', { class: 'logo-mark big' }, ic('phone')), el('div', {}, el('b', { text: POS.db.settings.shopName }), el('span', { class: 'muted small', text: 'Signal POS · point of sale for phone shops' }))),
        clock,
        who ? el('div', { class: 'lock-pin' }, el('button', { class: 'linkbtn', type: 'button', text: '← Switch user', onclick: () => { who = null; paint(); } }), UI.avatar(who, 'lg'), el('b', { text: who.name }), el('span', { class: 'muted small', text: `${POS.ROLES[who.role]} · enter your PIN` }), dots, err, UI.pinPad(press, attempt))
          : el('div', {}, el('p', { class: 'muted center', text: 'Who is on the till?' }), el('div', { class: 'lock-users' }, users.map((u) => el('button', { type: 'button', class: 'lock-user', onclick: () => { who = u; paint(); } }, UI.avatar(u, 'lg'), el('b', { text: u.name }), el('span', { class: 'muted small', text: POS.ROLES[u.role] }))))),
        POS.db.users.some((u) => u.id === 'u-owner') ? el('div', { class: 'demo-note' }, ic('key'), el('span', {}, 'Demo PINs — Eyad (owner) ', el('b', { text: '1111' }), ' · Rami (manager) ', el('b', { text: '2222' }), ' · Lina ', el('b', { text: '3333' }), ' / Omar ', el('b', { text: '4444' }), ' (cashiers)')) : null,
        el('div', { class: `cloud-line ${Cloud.status.state}` }, ic('cloud'),
          Cloud.isCloud() ? el('span', { class: 'grow' }, 'Cloud shop ', el('b', { text: Cloud.name() }), ` · ${cloudText()}`) : el('span', { class: 'grow', text: 'Local demo — data stays in this browser.' }),
          Cloud.isCloud() ? null : el('button', { class: 'linkbtn', type: 'button', text: 'Join a cloud shop', onclick: joinFlow }))));
      void pins;
    };
    paint(); return box;
  }

  /* ---------- shell ---------- */
  function shell(content) {
    const u = POS.currentUser(); const shift = POS.currentShift();
    const counts = { repairs: POS.db.repairs.filter((r) => r.status === 'ready').length, purchasing: POS.reorderSuggestions().length };
    const nav = el('nav', { class: 'side', 'aria-label': 'Main' },
      el('div', { class: 'side-links' }, NAV.filter(([, , , perm]) => !perm || POS.can(perm) || (perm === 'backup' && POS.can('settings'))).map(([id, label, icon]) => el('a', { href: `#/${id}`, class: `side-link${App.route === id ? ' on' : ''}`, 'aria-current': App.route === id ? 'page' : null }, ic(icon), el('span', { text: label }), counts[id] ? el('span', { class: 'side-n', text: counts[id] }) : null))),
      el('div', { class: 'side-foot' },
        el('a', { href: '#/shifts', class: `shift-pill ${shift ? 'open' : ''}` }, el('i'), shift ? `Shift open · ${UI.tm(shift.openedAt)}` : 'No shift open'),
        el('a', { href: POS.can('backup') ? '#/settings/cloud' : '#/dashboard', class: `cloud-pill ${Cloud.status.state}`, id: 'cloud-pill', title: Cloud.status.error || '' }, ic('cloud'), el('span', { text: Cloud.isCloud() ? cloudText() : 'Local demo' })),
        el('div', { class: 'side-user' }, UI.avatar(u), el('div', { class: 'grow' }, el('b', { text: u.name }), el('span', { class: 'muted small', text: POS.ROLES[u.role] })),
          el('button', { class: 'icon-btn', type: 'button', title: 'Command palette (Ctrl+K)', 'aria-label': 'Command palette', onclick: palette }, ic('search')),
          el('button', { class: 'icon-btn', type: 'button', title: 'Lock register', 'aria-label': 'Lock register', onclick: lock }, ic('lock')))));
    return el('div', { class: `shell r-${App.route}` }, nav, el('div', { class: 'content' }, content),
      App.route === 'register' ? el('button', { class: 'mob-cart', id: 'mob-cart', type: 'button', onclick: () => document.querySelector('.cart')?.scrollIntoView({ behavior: 'smooth' }) }) : null);
  }
  function lock() { POS.logout(); document.querySelectorAll('dialog[open]').forEach((d) => d.close()); render(); }

  function render() {
    const u = POS.currentUser();
    document.body.classList.toggle('locked', !u);
    const rd = document.getElementById('reset-demo'); if (rd) rd.hidden = Cloud.isCloud();
    if (!u) { main.replaceChildren(lockScreen()); return; }
    const [route = 'dashboard', sub = ''] = location.hash.replace(/^#\/?/, '').split('/');
    const item = NAV.find((n) => n[0] === route) || NAV[0];
    App.route = item[0]; App.sub = sub;
    if (item[3] && !POS.can(item[3]) && !(item[3] === 'backup' && POS.can('settings'))) {
      main.replaceChildren(shell(el('div', { class: 'empty' }, el('b', { text: `${item[1]} needs a manager` }), el('p', { text: 'Ask a manager to unlock this area.' }), el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { const ok = await requirePerm(item[3], `Open ${item[1]}`); if (ok) { POS.logout(); sessionStorage.setItem('signal-pos:user', ok.id); render(); } } }, ic('key'), 'Manager sign-in'))));
      return;
    }
    const scroll = window.scrollY;
    const view = { dashboard: V.dashboard, register: V.register, sales: V.sales, repairs: V.repairs, customers: V.customers, products: V.products, stock: V.stock, purchasing: V.purchasing, reports, shifts, settings }[App.route];
    let content; try { content = view(sub); } catch (e) { console.error(e); content = el('div', { class: 'empty' }, el('b', { text: 'Something went wrong rendering this page.' }), String(e.message)); }
    main.replaceChildren(shell(content));
    document.title = `${item[1]} · Signal POS`;
    if (App.lastRoute === App.route) window.scrollTo(0, scroll); App.lastRoute = App.route;
    if (App.route === 'register') V.cartApi.paint();
  }
  window.addEventListener('hashchange', () => { if (App.sub === 'new') history.replaceState(null, '', `#/${App.route}`); render(); });

  /* ---------- shifts ---------- */
  function ensureShift() {
    if (POS.currentShift()) return Promise.resolve(true);
    return new Promise((resolve) => {
      let ok = false;
      const f = input({ type: 'number', min: '0', step: '0.5', value: POS.db.settings.defaultFloat });
      const s = sheet({ title: 'Open a shift', sub: 'Count the cash in the drawer before the first sale', size: 'narrow', body: el('div', {}, field(`Opening float (${POS.db.settings.currency})`, f)),
        foot: [el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => s.close() }), el('button', { class: 'btn btn-primary', type: 'button', text: 'Open shift', onclick: () => { try { POS.openShift(Math.max(0, +f.value || 0)); ok = true; s.close(); toast('Shift opened.'); render(); } catch (e) { toast(e.message, 'error'); } } })],
        onClose: () => resolve(ok) });
      setTimeout(() => f.select(), 30);
    });
  }
  const DENOMS = [50, 20, 10, 5, 1, 0.5, 0.25, 0.1, 0.05];
  function shifts() {
    const s = POS.currentShift();
    const hist = POS.db.shifts.filter((x) => x.status === 'closed');
    let cur;
    if (s) {
      const sm = POS.shiftSummary(s);
      cur = el('section', { class: 'card card-pad shift-card' },
        el('div', { class: 'sec-head' }, el('h2', {}, 'Current shift ', badge('Open', 'ok')), el('span', { class: 'muted small', text: `Opened ${dtf(s.openedAt)} by ${POS.user(s.userId)?.name}` })),
        el('div', { class: 'grid grid-4 mini-kpis' }, kpi('Expected in drawer', money(sm.expected), { icon: 'cash' }), kpi('Sales', money(sm.gross), { sub: `${sm.count} receipts` }), kpi('Refunds', money(sm.refunded)), kpi('Opening float', money(s.float))),
        el('div', { class: 'grid grid-2 mt' },
          el('div', {}, el('h3', { text: 'Takings by method' }), el('div', { class: 'list card' }, Object.entries(sm.by).map(([m, v]) => el('div', { class: 'sd-line' }, el('span', { class: 'grow', text: POS.PAY[m] }), el('b', { text: money(v) }))), Object.keys(sm.by).length ? null : el('div', { class: 'muted', text: 'No sales yet.' }))),
          el('div', {}, el('h3', { text: 'Cash in / out' }), el('div', { class: 'list card' }, s.cash.length ? s.cash.map((c) => el('div', { class: 'sd-line' }, el('span', { class: 'grow', text: `${UI.tm(c.at)} · ${c.reason}` }), el('b', { class: c.type === 'in' ? 'ok-t' : 'bad-t', text: `${c.type === 'in' ? '+' : '−'}${money(c.amount)}` }))) : el('div', { class: 'muted', text: 'No cash movements.' })))),
        el('div', { class: 'toolbar mt end' },
          el('button', { class: 'btn', type: 'button', onclick: () => cashFlow('in') }, ic('plus'), 'Cash in'), el('button', { class: 'btn', type: 'button', onclick: () => cashFlow('out') }, ic('minus'), 'Cash out / payout'),
          el('button', { class: 'btn', type: 'button', onclick: () => UI.printNode(zReport(s, true), 'receipt') }, ic('print'), 'X-report'),
          el('button', { class: 'btn btn-primary', type: 'button', onclick: closeFlow }, ic('lock'), 'Close shift')));
    } else cur = el('section', { class: 'card card-pad shift-card' }, el('h2', { text: 'No shift open' }), el('p', { class: 'muted', text: 'Open a shift to start selling. The float is the cash you start with in the drawer.' }), el('button', { class: 'btn btn-primary', type: 'button', onclick: ensureShift }, ic('cash'), 'Open shift'));
    return el('div', {}, App.head('Cash & shifts', 'Drawer float, cash movements, blind close and Z-reports'), cur,
      el('h2', { class: 'mt', text: 'Shift history' }),
      el('div', { class: 'card' }, table([{ key: 'openedAt', label: 'Date', render: (x) => dday(x.openedAt) }, { key: 'u', label: 'Opened by', render: (x) => POS.user(x.userId)?.name }, { key: 'hrs', label: 'Hours', render: (x) => `${UI.tm(x.openedAt)}–${UI.tm(x.closedAt)}` },
        { key: 'sales', label: 'Sales', cls: 'num', sort: (x) => POS.shiftSummary(x).gross, render: (x) => money(POS.shiftSummary(x).gross) }, { key: 'expected', label: 'Expected cash', cls: 'num', render: (x) => money(x.expected) }, { key: 'counted', label: 'Counted', cls: 'num', render: (x) => money(x.counted) },
        { key: 'variance', label: 'Variance', cls: 'num', render: (x) => badge(money(x.variance), Math.abs(x.variance) < 0.01 ? 'ok' : Math.abs(x.variance) <= 1 ? 'warn' : 'bad') }], hist, { sort: { key: 'openedAt', dir: -1 }, onRow: (x) => sheet({ title: `Z-report · ${dday(x.openedAt)}`, size: 'narrow', body: el('div', { class: 'rc-preview' }, zReport(x)), foot: [el('button', { class: 'btn btn-primary', type: 'button', onclick: () => UI.printNode(zReport(x), 'receipt') }, ic('print'), 'Print')] }), limit: 30 })));
  }
  async function cashFlow(type) {
    const v = await Kit.formModal({ title: type === 'in' ? 'Cash into drawer' : 'Cash out of drawer', submit: 'Record', fields: [{ name: 'amount', label: `Amount (${POS.db.settings.currency})`, type: 'number', min: 0.05, step: 0.05, required: true }, { name: 'reason', label: 'Reason', required: true, max: 80, placeholder: type === 'in' ? 'e.g. Change from bank' : 'e.g. Courier, supplies, refund of deposit' }] });
    if (!v) return; const a = r2(+v.amount); if (a <= 0) return toast('Enter an amount.', 'error');
    if (type === 'out' && a > 50 && !(await requirePerm('refund', `Cash payout of ${money(a)}`))) return;
    POS.cashMove(type, a, v.reason); toast('Recorded.'); render();
  }
  function closeFlow() {
    const s = POS.currentShift(); const counts = {}; const totalEl = el('b'); const blind = POS.currentUser().role === 'cashier';
    const recalc = () => { const t = r2(DENOMS.reduce((a, d) => a + d * (counts[d] || 0), 0)); totalEl.textContent = money(t); return t; };
    const grid = el('div', { class: 'denoms' }, DENOMS.map((d) => { const i = input({ type: 'number', min: '0', step: '1', class: 'input sm', 'aria-label': `${d} JD` }); i.oninput = () => { counts[d] = Math.max(0, parseInt(i.value, 10) || 0); recalc(); }; return el('label', { class: 'denom' }, el('span', { text: d >= 1 ? `${d} JD` : `${d * 1000} fils` }), i); }));
    recalc();
    const sh = sheet({ title: 'Close shift', sub: blind ? 'Blind count — count the drawer without seeing the expected amount' : `Expected in drawer: ${money(POS.shiftSummary(s).expected)}`, body: el('div', {}, grid, el('div', { class: 'sum-row strong mt' }, el('span', { text: 'Counted total' }), totalEl)),
      foot: [el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => sh.close() }), el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => {
        const counted = recalc(); const exp = POS.shiftSummary(s).expected; const varc = r2(counted - exp);
        if (Math.abs(varc) > 5 && !(await requirePerm('refund', `Close the shift with a ${money(varc)} variance`))) return;
        const closed = POS.closeShift(counted, '', { ...counts }); sh.close(); render();
        sheet({ title: 'Shift closed', sub: `Variance ${money(closed.variance)}`, size: 'narrow', body: el('div', { class: 'rc-preview' }, zReport(closed)), foot: [el('button', { class: 'btn btn-primary', type: 'button', onclick: () => UI.printNode(zReport(closed), 'receipt') }, ic('print'), 'Print Z-report')] });
      } }, ic('lock'), 'Close & print Z')] });
  }
  function zReport(s, x = false) {
    const sm = POS.shiftSummary(s), set = POS.db.settings;
    const row = (a, b, cls = '') => el('div', { class: `rc-row ${cls}` }, el('span', { text: a }), el('span', { text: b }));
    return el('div', { class: 'rc' }, el('div', { class: 'rc-head' }, el('b', { class: 'rc-shop', text: set.shopName }), el('div', { text: set.branch })), el('div', { class: 'rc-title', text: x ? 'X-REPORT (MID-SHIFT)' : 'Z-REPORT' }),
      row('Opened', `${dtf(s.openedAt)} · ${POS.user(s.userId)?.name}`), s.closedAt ? row('Closed', `${dtf(s.closedAt)} · ${POS.user(s.closedBy)?.name || ''}`) : null, el('hr'),
      row('Receipts', String(sm.count)), row('Gross sales', money(sm.gross, false)), row('Discounts given', money(sm.discount, false)), row('Sales tax', money(sm.tax, false)), row('Refunds', `−${money(sm.refunded, false)}`), row('Net', money(sm.gross - sm.refunded), 'rc-total'), el('hr'),
      Object.entries(sm.by).map(([m, v]) => row(POS.PAY[m], money(v, false))), el('hr'),
      row('Opening float', money(s.float, false)), row('+ Cash sales', money(sm.cashSales, false)), row('− Cash refunds', money(sm.cashRefunds, false)), row('+ Cash in', money(sm.cin, false)), row('− Cash out', money(sm.cout, false)), row('Expected cash', money(sm.expected), 'rc-total'),
      s.counted != null ? [row('Counted', money(s.counted, false)), row('Variance', money(s.variance), Math.abs(s.variance) > 0.01 ? 'rc-total' : '')] : null,
      el('div', { class: 'rc-sub center', text: `Printed ${dtf(Date.now())}` }));
  }

  /* ---------- reports ---------- */
  let rr = { preset: '30', from: '', to: '' }, rtab = 'overview';
  function range() {
    const t0 = POS.day0(), now = Date.now(), d = new Date();
    switch (rr.preset) {
      case 'today': return [t0, now, 'Today'];
      case 'yesterday': return [t0 - DAY, t0, 'Yesterday'];
      case 'month': return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), now, 'This month'];
      case 'lastmonth': return [new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), new Date(d.getFullYear(), d.getMonth(), 1).getTime(), 'Last month'];
      case 'custom': { const f = rr.from ? new Date(rr.from + 'T00:00').getTime() : t0 - 30 * DAY, to = rr.to ? new Date(rr.to + 'T00:00').getTime() + DAY : now; return [f, Math.max(f + DAY, to), 'Custom range']; }
      default: return [t0 - (+rr.preset - 1) * DAY, now, `Last ${rr.preset} days`];
    }
  }
  function dims(from, to) {
    const by = { category: {}, brand: {}, staff: {}, product: {}, pay: {} };
    const add = (k, key, rev, net, cost, qty) => { const o = (by[k][key] = by[k][key] || { key, rev: 0, net: 0, cost: 0, qty: 0 }); o.rev += rev; o.net += net; o.cost += cost; o.qty += qty; };
    POS.db.sales.forEach((s) => {
      if (s.at >= from && s.at < to) {
        s.lines.forEach((l) => { const a = [l.total, l.total - l.tax, l.cost, l.qty]; add('category', POS.CAT[l.category] || 'Services', ...a); add('brand', l.brand || 'Service', ...a); add('staff', POS.user(s.userId)?.name || '—', ...a); add('product', l.name, ...a); });
        s.payments.forEach((p) => { by.pay[p.method] = (by.pay[p.method] || 0) + p.amount; });
      }
      s.refunds.forEach((r) => { if (r.at < from || r.at >= to) return; r.lines.forEach((rl) => { const l = s.lines[rl.line]; const sh = rl.qty / l.qty; const a = [-l.total * sh, -(l.total - l.tax) * sh, -l.cost * sh, -rl.qty]; add('category', POS.CAT[l.category] || 'Services', ...a); add('brand', l.brand || 'Service', ...a); add('staff', POS.user(s.userId)?.name || '—', ...a); add('product', l.name, ...a); }); });
    });
    return by;
  }
  function reports() {
    const [from, to, label] = range(); const a = V.agg(from, to); const days = Math.max(1, Math.round((POS.day0(to - 1) - POS.day0(from)) / DAY) + 1);
    const prev = V.agg(from - (to - from), from); const d = (x, y) => (y ? ((x - y) / y) * 100 : null);
    const series = []; for (let i = 0; i < Math.min(days, 92); i++) { const f = POS.day0(from) + i * DAY; const g = V.agg(f, f + DAY); const dd = new Date(f); series.push({ label: I18N.isAr ? `${dd.getDate()}/${dd.getMonth() + 1}` : dd.toLocaleDateString(I18N.loc(), { day: 'numeric', month: days > 14 ? 'numeric' : 'short' }), full: dd.toLocaleDateString(I18N.loc(), { weekday: 'short', day: 'numeric', month: 'short' }), value: g.revenue, profit: g.profit }); }
    const by = dims(from, to);
    const ps = select([['today', 'Today'], ['yesterday', 'Yesterday'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['month', 'This month'], ['lastmonth', 'Last month'], ['60', 'Last 60 days'], ['custom', 'Custom…']], rr.preset); ps.onchange = () => { rr.preset = ps.value; render(); };
    const fi = input({ type: 'date', value: rr.from, 'aria-label': 'From' }), ti = input({ type: 'date', value: rr.to, 'aria-label': 'To' }); fi.onchange = () => { rr.from = fi.value; render(); }; ti.onchange = () => { rr.to = ti.value; render(); };
    const dimTable = (obj, name) => { const rows = Object.values(obj).map((x) => ({ ...x, profit: x.net - x.cost, margin: x.net ? ((x.net - x.cost) / x.net) * 100 : 0 })); return table([{ key: 'key', label: name, render: (x) => el('b', { text: x.key }) }, { key: 'qty', label: 'Units', cls: 'num', render: (x) => num(x.qty) }, { key: 'rev', label: 'Revenue', cls: 'num', render: (x) => money(x.rev) }, { key: 'share', label: 'Share', sort: (x) => x.rev, render: (x) => el('div', { class: 'share' }, el('div', { class: 'progress' }, el('span', { style: { width: `${a.revenue ? Math.max(0, (x.rev / a.revenue) * 100) : 0}%` } })), el('span', { class: 'small muted', text: UI.pct(a.revenue ? (x.rev / a.revenue) * 100 : 0) })) }, { key: 'profit', label: 'Gross profit', cls: 'num', render: (x) => money(x.profit) }, { key: 'margin', label: 'Margin', cls: 'num', render: (x) => UI.pct(x.margin) }], rows, { sort: { key: 'rev', dir: -1 }, limit: 25 }); };
    const tabsN = UI.tabs([['overview', 'Overview'], ['products', 'Products'], ['category', 'Categories & brands'], ['staff', 'Staff'], ['time', 'Busy times'], ['tax', 'Tax']], rtab, (x) => { rtab = x; render(); });
    let body;
    if (rtab === 'overview') body = el('div', {},
      el('div', { class: 'card card-pad' }, el('div', { class: 'sec-head' }, el('h2', { text: 'Revenue & gross profit by day' }), el('span', { class: 'muted small', text: label })), UI.barChart(series, { series: [{ key: 'value', label: 'Revenue', cls: 'b1' }, { key: 'profit', label: 'Gross profit', cls: 'b2' }], labelEvery: series.length > 31 ? 7 : series.length > 16 ? 3 : 1 })),
      el('div', { class: 'grid grid-2 mt' }, el('div', { class: 'card card-pad' }, el('h2', { text: 'Payment methods' }), UI.donut(Object.entries(by.pay).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ label: POS.PAY[k], value: r2(v) })))), el('div', { class: 'card card-pad' }, el('h2', { text: 'Revenue by category' }), UI.donut(Object.values(by.category).sort((x, y) => y.rev - x.rev).slice(0, 6).map((x) => ({ label: x.key, value: r2(x.rev) }))))));
    else if (rtab === 'products') { const rows = Object.values(by.product).map((x) => ({ ...x, profit: x.net - x.cost })); const vm = POS.velocityMap(30); const dead = POS.db.products.filter((p) => p.active && !p.service && p.category !== 'parts' && POS.stockOf(p) > 0 && !vm[p.id]);
      body = el('div', {}, el('div', { class: 'card' }, table([{ key: 'key', label: 'Product', render: (x) => el('b', { text: x.key }) }, { key: 'qty', label: 'Units', cls: 'num' }, { key: 'rev', label: 'Revenue', cls: 'num', render: (x) => money(x.rev) }, { key: 'profit', label: 'Gross profit', cls: 'num', render: (x) => money(x.profit) }, { key: 'margin', label: 'Margin', cls: 'num', sort: (x) => (x.net ? x.profit / x.net : 0), render: (x) => UI.pct(x.net ? (x.profit / x.net) * 100 : 0) }], rows, { sort: { key: 'rev', dir: -1 }, limit: 30 })),
        el('h2', { class: 'mt', text: `Dead stock — no sales in 30 days (${dead.length})` }), el('div', { class: 'card' }, table([{ key: 'name', label: 'Product', render: (p) => el('button', { class: 'linkbtn', type: 'button', text: p.name, onclick: () => V.productDetail(p.id) }) }, { key: 'stock', label: 'On hand', cls: 'num', sort: (p) => POS.stockOf(p), render: (p) => POS.stockOf(p) }, { key: 'value', label: 'Value at cost', cls: 'num', sort: (p) => POS.stockOf(p) * p.cost, render: (p) => money(p.serialized ? POS.unitsOf(p.id).reduce((s, u) => s + u.cost, 0) : p.stock * p.cost) }], dead, { empty: 'No dead stock — everything is moving.' }))); }
    else if (rtab === 'category') body = el('div', {}, el('div', { class: 'card' }, dimTable(by.category, 'Category')), el('div', { class: 'card mt' }, dimTable(by.brand, 'Brand')));
    else if (rtab === 'staff') body = el('div', { class: 'card' }, dimTable(by.staff, 'Staff member'));
    else if (rtab === 'time') {
      const hours = Array.from({ length: 13 }, (_, i) => i + 10); const grid = Array.from({ length: 7 }, () => hours.map(() => 0)); const cnt = Array.from({ length: 7 }, () => hours.map(() => 0));
      POS.db.sales.filter((s) => s.at >= from && s.at < to).forEach((s) => { const dd = new Date(s.at); const h = dd.getHours() - 10; if (h >= 0 && h < 13) { grid[dd.getDay()][h] += s.total; cnt[dd.getDay()][h]++; } });
      const order = [6, 0, 1, 2, 3, 4, 5]; const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const byDow = order.map((i) => ({ label: names[i], value: r2(grid[i].reduce((x, y) => x + y, 0)) }));
      body = el('div', {}, el('div', { class: 'card card-pad' }, el('h2', { text: 'When do customers buy? (revenue by weekday × hour)' }), UI.heatmap(order.map((i) => grid[i]), { rows: order.map((i) => names[i]), cols: hours.map(String), fmt: (v) => money(v) }), el('p', { class: 'muted small', text: 'Darker = more revenue. Use it to plan staff and promotions.' })),
        el('div', { class: 'card card-pad mt' }, el('h2', { text: 'Revenue by weekday' }), UI.barChart(byDow, { h: 180 })));
    } else {
      const taxable = POS.db.sales.filter((s) => s.at >= from && s.at < to).flatMap((s) => s.lines);
      const tx = taxable.filter((l) => l.taxable), ex = taxable.filter((l) => !l.taxable);
      const rf = POS.db.sales.flatMap((s) => s.refunds).filter((r) => r.at >= from && r.at < to);
      body = el('div', { class: 'card card-pad' }, el('h2', { text: `Sales tax summary — ${label}` }), el('dl', { class: 'facts wide' }, [
        ['Taxable sales (excl. tax)', money(tx.reduce((s, l) => s + l.total - l.tax, 0))], [`Output tax ${POS.db.settings.taxRate}%`, money(tx.reduce((s, l) => s + l.tax, 0))], ['Tax reversed by refunds', `−${money(rf.reduce((s, r) => s + r.tax, 0))}`], ['Net tax payable', money(a.tax)], ['Exempt sales (top-up cards etc.)', money(ex.reduce((s, l) => s + l.total, 0))]].map(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])),
        el('p', { class: 'muted small', text: `Prices ${POS.db.settings.pricesIncludeTax ? 'include' : 'exclude'} tax. Figures are for bookkeeping guidance; confirm filings with your accountant.` }));
    }
    const exportSummary = () => { const rows = [['Metric', 'Value'], ['Period', `${new Date(from).toISOString().slice(0, 10)} to ${new Date(to - 1).toISOString().slice(0, 10)}`], ['Gross sales', a.gross], ['Refunds', a.refunds], ['Net revenue', a.revenue], ['Net of tax', r2(a.net)], ['Cost of goods', r2(a.cost)], ['Gross profit', a.profit], ['Tax', r2(a.tax)], ['Discounts', r2(a.disc)], ['Transactions', a.count], ['Units', a.units], [], ['Category', 'Units', 'Revenue', 'Gross profit'], ...Object.values(by.category).map((x) => [x.key, x.qty, r2(x.rev), r2(x.net - x.cost)]), [], ['Product', 'Units', 'Revenue', 'Gross profit'], ...Object.values(by.product).sort((x, y) => y.rev - x.rev).map((x) => [x.key, x.qty, r2(x.rev), r2(x.net - x.cost)])]; UI.download(`report-${new Date(from).toISOString().slice(0, 10)}.csv`, UI.csv(rows)); };
    return el('div', {}, App.head('Reports', `${label} · ${dday(from)} – ${dday(to - 1)}`, [el('button', { class: 'btn', type: 'button', onclick: exportSummary }, ic('download'), 'Export CSV'), el('button', { class: 'btn', type: 'button', onclick: () => window.print() }, ic('print'), 'Print')]),
      el('div', { class: 'toolbar' }, ps, rr.preset === 'custom' ? [fi, el('span', { class: 'muted', text: 'to' }), ti] : null),
      el('div', { class: 'grid grid-4 kpis' }, kpi('Net revenue', money(a.revenue), { icon: 'cash', delta: d(a.revenue, prev.revenue), sub: 'vs previous period' }), kpi('Gross profit', money(a.profit), { icon: 'chart', delta: d(a.profit, prev.profit), sub: `${a.margin.toFixed(1)}% margin` }), kpi('Transactions', num(a.count), { icon: 'receipt', delta: d(a.count, prev.count), sub: `avg ${money(a.avg)}` }), kpi('Units sold', num(a.units), { icon: 'box', delta: d(a.units, prev.units), sub: `${money(a.disc)} discounts · ${money(a.refunds)} refunds` })),
      tabsN, body);
  }

  /* ---------- settings ---------- */
  let gtab = 'shop';
  function settings(sub) {
    if (sub === 'cloud') gtab = 'cloud';
    const owner = POS.can('settings'); if (!owner && !['data', 'cloud'].includes(gtab)) gtab = 'data';
    const set = POS.db.settings;
    const tabsN = UI.tabs([...(owner ? [['shop', 'Shop & receipt'], ['pricing', 'Tax, discounts & loyalty'], ['staff', 'Staff & PINs']] : []), ['cloud', 'Cloud sync'], ['data', 'Backup & data'], ...(owner ? [['audit', 'Audit log']] : [])], gtab, (x) => { gtab = x; if (App.sub) App.go('settings'); else render(); });
    if (gtab === 'cloud') return el('div', {}, App.head('Settings', 'Cloud sync with Supabase'), tabsN, cloudTab(owner));
    const form = (fields) => {
      const inputs = {}; const f = el('form', { class: 'card card-pad set-form', onsubmit: (e) => { e.preventDefault(); const patch = {}; fields.forEach(([k, , type]) => { const v = inputs[k].value; patch[k] = type === 'number' ? Math.max(0, +v || 0) : type === 'bool' ? v === 'yes' : v.trim(); }); POS.saveSettings(patch); toast('Settings saved.'); render(); } },
        el('div', { class: 'grid grid-2' }, fields.map(([k, label, type, hint, opts]) => { const i = type === 'bool' ? select([['yes', 'Yes'], ['no', 'No']], set[k] ? 'yes' : 'no') : type === 'select' ? select(opts, set[k]) : type === 'textarea' ? el('textarea', { class: 'textarea', maxlength: '300' }) : input({ type, step: 'any', min: type === 'number' ? '0' : null, maxlength: '120' }); if (type !== 'bool' && type !== 'select') i.value = set[k]; inputs[k] = i; return field(label, i, hint); })),
        el('div', { class: 'toolbar end' }, el('button', { class: 'btn btn-primary', type: 'submit' }, ic('check'), 'Save')));
      return f;
    };
    let body;
    if (gtab === 'shop') body = el('div', { class: 'grid set-grid' }, form([['shopName', 'Shop name', 'text'], ['branch', 'Address / branch', 'text'], ['phone', 'Phone', 'text'], ['taxNo', 'Tax registration line', 'text'], ['currency', 'Currency label', 'text', 'Shown before amounts'], ['receiptFooter', 'Receipt footer', 'textarea']]),
      el('div', { class: 'card card-pad' }, el('h3', { text: 'Receipt preview' }), POS.db.sales.length ? el('div', { class: 'rc-preview' }, UI.receipt(POS.db.sales[POS.db.sales.length - 1])) : el('p', { class: 'muted', text: 'Make a sale to preview.' })));
    else if (gtab === 'pricing') body = form([['taxRate', 'Sales tax rate (%)', 'number', 'Jordan general sales tax is 16%'], ['pricesIncludeTax', 'Shelf prices include tax', 'bool'], ['cashierDiscount', 'Max discount a cashier may give (%)', 'number', 'Above this a manager PIN is needed'], ['earnRate', 'Loyalty points earned per 1 JD', 'number'], ['pointValue', 'Value of 1 point (JD)', 'number', '0.01 = 1% back'], ['defaultFloat', 'Default opening float (JD)', 'number'], ['leadDays', 'Supplier lead time (days)', 'number', 'Used by smart reorder'], ['coverDays', 'Days of stock to cover after delivery', 'number'], ['autoLock', 'Auto-lock after minutes idle (0 = off)', 'number']]);
    else if (gtab === 'staff') body = el('div', {}, el('div', { class: 'toolbar end' }, el('button', { class: 'btn btn-primary', type: 'button', onclick: () => staffForm() }, ic('plus'), 'Add staff member')),
      el('div', { class: 'card' }, table([{ key: 'name', label: 'Name', render: (u) => el('div', { class: 'pcell' }, UI.avatar(u, 'sm'), el('b', { text: u.name })) }, { key: 'role', label: 'Role', render: (u) => POS.ROLES[u.role] }, { key: 'active', label: 'Status', render: (u) => badge(u.active ? 'Active' : 'Disabled', u.active ? 'ok' : 'bad') },
        { key: 'sales', label: 'Sales (30 days)', cls: 'num', sort: (u) => V.agg(Date.now() - 30 * DAY, Date.now(), (s) => s.userId === u.id).revenue, render: (u) => money(V.agg(Date.now() - 30 * DAY, Date.now(), (s) => s.userId === u.id).revenue) }], POS.db.users, { onRow: (u) => staffForm(u) })),
      el('div', { class: 'card card-pad mt perm-grid' }, el('h3', { text: 'What each role can do' }), el('table', { class: 'tbl' }, el('thead', {}, el('tr', {}, el('th', { text: 'Permission' }), Object.values(POS.ROLES).map((r) => el('th', { text: r })))), el('tbody', {}, Object.entries(POS.PERM_LABEL).map(([k, l]) => el('tr', {}, el('td', { text: l }), Object.keys(POS.ROLES).map((r) => el('td', { class: 'center', text: POS.PERMS[r] === '*' || POS.PERMS[r].includes(k) ? '✓' : '—' }))))))));
    else if (gtab === 'data') { const size = (JSON.stringify(POS.db).length / 1024).toFixed(0);
      const file = el('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: (e) => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = async () => { try { const data = JSON.parse(rd.result); if (!(await Kit.confirmModal('Restore this backup?', `All current data will be replaced by the backup from ${data.updated ? dtf(data.updated) : 'an unknown date'}.`, 'Restore'))) return; POS.replace(data); toast('Backup restored.'); render(); } catch (err) { toast(err.message || 'Could not read that file.', 'error'); } }; rd.readAsText(f); } });
      body = el('div', { class: 'grid grid-2' },
        el('div', { class: 'card card-pad' }, el('h3', { text: 'Backup' }), el('p', { class: 'muted', text: `Everything (products, IMEIs, sales, customers, shifts, settings) is stored in this browser — currently ${size} KB. Download a backup regularly and keep it safe.` }), el('div', { class: 'toolbar' }, el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { if (!(await requirePerm('backup'))) return; UI.download(`signal-pos-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(POS.db), 'application/json'); POS.log('backup', 'Downloaded a backup'); POS.save(); } }, ic('download'), 'Download backup'), el('button', { class: 'btn', type: 'button', onclick: async () => { if (await requirePerm('backup')) file.click(); } }, ic('upload'), 'Restore…'), file)),
        Cloud.isCloud() ? el('div', { class: 'card card-pad' }, el('h3', { text: 'Demo data' }), el('p', { class: 'muted', text: 'Reset demo is turned off while this till is connected to a cloud shop, so real data can never be wiped by accident.' }))
          : el('div', { class: 'card card-pad' }, el('h3', { text: 'Demo data' }), el('p', { class: 'muted', text: 'Regenerate 60 days of realistic sales, stock, repairs and shifts. This wipes your changes.' }), el('button', { class: 'btn btn-danger', type: 'button', onclick: resetDemo }, ic('undo'), 'Reset demo data'))); }
    else body = el('div', { class: 'card' }, table([{ key: 'at', label: 'When', render: (x) => dtf(x.at) }, { key: 'u', label: 'Who', sort: (x) => POS.user(x.userId)?.name, render: (x) => POS.user(x.userId)?.name || 'System' }, { key: 'action', label: 'Action', render: (x) => badge(x.action) }, { key: 'detail', label: 'Detail' }], POS.db.audit, { sort: { key: 'at', dir: -1 }, limit: 100, empty: 'No activity yet.' }));
    return el('div', {}, App.head('Settings', owner ? 'Shop details, tax, loyalty, staff and data' : 'Backup and data'), tabsN, body);
  }
  async function staffForm(u0) {
    const v = await Kit.formModal({ title: u0 ? `Edit ${u0.name}` : 'New staff member', submit: 'Save', values: u0 ? { ...u0, active: u0.active ? 'yes' : 'no' } : { role: 'cashier', color: '#0e7490', active: 'yes' }, fields: [
      { name: 'name', label: 'Name', required: true, max: 30 }, { name: 'role', label: 'Role', type: 'select', options: Object.entries(POS.ROLES).map(([value, label]) => ({ value, label })), half: true }, { name: 'color', label: 'Colour', type: 'color', half: true },
      { name: 'pin', label: u0 ? 'New PIN (leave blank to keep)' : 'PIN (4–6 digits)', type: 'password', max: 6, half: true, required: !u0 }, { name: 'active', label: 'Can sign in', type: 'select', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }], half: true }] });
    if (!v) return;
    try { POS.saveUser({ id: u0?.id, name: v.name, role: v.role, color: v.color || '#64748b', active: v.active === 'yes' }, v.pin); toast('Staff saved.'); render(); } catch (e) { toast(e.message, 'error'); }
  }
  async function resetDemo() {
    if (Cloud.isCloud()) return toast('Reset demo is off for cloud shops. Disconnect this till first (Settings → Cloud sync).', 'error');
    if (!(await Kit.confirmModal('Reset demo data?', 'All sales, stock, customers and settings return to the generated sample data.', 'Reset'))) return;
    POS.reset(); V.cartApi.clear(); try { localStorage.removeItem('signal-pos-cart:cart'); localStorage.removeItem('signal-pos-count:counts'); } catch { /* ignore */ }
    toast('Demo data restored.'); location.hash = ''; render();
  }

  /* ---------- cloud sync (Supabase) ---------- */
  function cloudText() {
    const s = Cloud.status;
    if (s.state === 'syncing') return s.pending ? `Syncing · ${s.pending} left` : 'Syncing…';
    if (s.state === 'offline') return `Offline${s.pending ? ` · ${s.pending} to send` : ''}`;
    if (s.state === 'error') return 'Sync problem';
    return s.lastSync ? `Synced ${Kit.timeAgo(s.lastSync)}` : 'Connecting…';
  }
  function paintCloudPill() {
    const p = document.getElementById('cloud-pill'); if (!p) return;
    p.className = `cloud-pill ${Cloud.status.state}`; p.title = Cloud.status.error || ''; p.querySelector('span').textContent = Cloud.isCloud() ? cloudText() : 'Local demo';
  }
  Cloud.onStatus(paintCloudPill); setInterval(paintCloudPill, 30000);
  Cloud.onApplied(() => {
    const busy = document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    if (!busy) render();
  });
  function showCode(code, fresh) {
    const box = el('code', { class: 'shop-code', text: code });
    sheet({ title: fresh ? 'Your cloud shop is ready' : 'Shop code', size: 'narrow', body: el('div', {},
      el('p', { class: 'muted', text: 'Other tills join this shop with this code (Settings → Cloud sync, or “Join a cloud shop” on the lock screen).' }), box,
      el('div', { class: 'callout bad mt' }, ic('key'), el('p', { text: 'Treat it like a password: anyone with the code can open this shop’s data. Don’t post it publicly. Owners can show it again here on any connected till.' }))),
      foot: [el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(code); toast('Shop code copied.'); } catch { const r = document.createRange(); r.selectNodeContents(box); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Select and copy the code.'); } } }, ic('copy'), 'Copy code')] });
  }
  async function doJoin(text, after) {
    if (!(await Kit.confirmModal('Join this cloud shop?', 'This till will switch to the shared shop data. The local demo stays in this browser and comes back if you disconnect.', 'Join shop'))) return;
    try { toast('Downloading shop data…'); const name = await Cloud.joinShop(text); after && after(); toast(`Connected to “${name}”. Sign in with your shop PIN.`); location.hash = ''; render(); }
    catch (e) { toast(e.message, 'error'); render(); }
  }
  function joinFlow() {
    const ta = el('textarea', { class: 'textarea mono', rows: '3', placeholder: 'Paste the shop code here', spellcheck: 'false' });
    const s = sheet({ title: 'Join a cloud shop', sub: 'Connect this till to a shop that already syncs with the cloud', size: 'narrow', body: el('div', {}, ta),
      foot: [el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => s.close() }), el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { try { Cloud.parseCode(ta.value); } catch (e) { return toast(e.message, 'error'); } const v = ta.value; s.close(); doJoin(v); } }, ic('cloud'), 'Join')] });
    setTimeout(() => ta.focus(), 30);
  }
  function cloudTab(owner) {
    const how = el('div', { class: 'card card-pad' }, el('h3', { text: 'How cloud sync works' }), el('ul', { class: 'how' },
      el('li', { text: 'Every till keeps a full copy of the shop, so selling never stops when the internet drops. Changes upload within a second and other tills pick them up every 15 seconds.' }),
      el('li', { text: 'Data is stored in Supabase (Postgres). Tables are locked down: the only way in is through database functions that check your secret shop code.' }),
      el('li', { text: 'Stock levels are rebuilt from the movement ledger, so two tills selling the same item at once never lose a sale. Receipt, PO and repair numbers come from blocks reserved on the server, so tills never repeat a number.' }),
      el('li', { text: 'If two tills edit the same record (for example a product price) at the same moment, the last change wins.' })));
    if (!Cloud.isCloud()) {
      const nameI = input({ value: POS.db.settings.shopName, maxlength: '80' });
      const mode = select([['upload', 'Upload this till’s current data (demo data or your own)'], ['empty', 'Start an empty shop']], 'upload');
      const ownerI = input({ placeholder: 'Owner name', maxlength: '30' }); const pinI = input({ type: 'password', inputmode: 'numeric', maxlength: '6', placeholder: '4–6 digits', autocomplete: 'new-password' });
      const emptyBox = el('div', { class: 'row', hidden: true }, field('Owner name', ownerI), field('Owner PIN', pinI));
      mode.onchange = () => { emptyBox.hidden = mode.value !== 'empty'; };
      const createBtn = el('button', { class: 'btn btn-primary', type: 'button', disabled: !owner }, ic('cloud'), 'Create cloud shop');
      createBtn.onclick = async () => {
        const name = nameI.value.trim(); if (!name) return toast('Enter a shop name.', 'error');
        let data = null;
        if (mode.value === 'empty') { if (!ownerI.value.trim()) return toast('Enter the owner’s name.', 'error'); if (!/^\d{4,6}$/.test(pinI.value)) return toast('The PIN must be 4–6 digits.', 'error'); data = POS.emptyShop({ shopName: name, ownerName: ownerI.value.trim(), pin: pinI.value }); }
        if (!(await Kit.confirmModal('Create the cloud shop?', mode.value === 'empty' ? 'A new, empty shop is created in the cloud and this till switches to it. The local demo stays in this browser.' : `This till’s data (${POS.db.products.length} products, ${POS.db.sales.length} sales) is uploaded to the cloud and this till switches to it.`, 'Create'))) return;
        createBtn.disabled = true; createBtn.replaceChildren(ic('cloud'), 'Uploading…');
        try { const code = await Cloud.createShop(name, data); render(); showCode(code, true); }
        catch (e) { toast(e.message, 'error'); render(); }
      };
      const ta = el('textarea', { class: 'textarea mono', rows: '3', placeholder: 'Paste the shop code', spellcheck: 'false' });
      return el('div', { class: 'grid grid-2 cloud-grid' },
        el('div', { class: 'card card-pad' }, el('h3', { text: 'Move this shop to the cloud' }), el('p', { class: 'muted', text: 'Sync sales, stock, IMEIs, customers, repairs and shifts across every till and keep a cloud copy of everything.' }),
          field('Shop name', nameI), field('Start with', mode), emptyBox, owner ? null : el('p', { class: 'small muted', text: 'Only the owner can create a cloud shop.' }), createBtn),
        el('div', { class: 'card card-pad' }, el('h3', { text: 'Join an existing cloud shop' }), el('p', { class: 'muted', text: 'Already have a cloud shop on another till? Paste its shop code to connect this one.' }), ta,
          el('div', { class: 'toolbar mt' }, el('button', { class: 'btn', type: 'button', onclick: () => { try { Cloud.parseCode(ta.value); } catch (e) { return toast(e.message, 'error'); } doJoin(ta.value); } }, ic('cloud'), 'Join shop'))),
        how);
    }
    const facts = el('dl', { class: 'facts' });
    const paintFacts = (inf) => facts.replaceChildren(...[['Shop', Cloud.name()], ['Status', cloudText()], ['Waiting to upload', String(Cloud.status.pending || 0)], ['Records in cloud', inf ? num(inf.records) : '…'], ['Cloud shop since', inf ? dday(inf.created_at) : '…'], ['This till', Cloud.device()], ...(Cloud.status.error ? [['Last error', Cloud.status.error]] : [])].flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]));
    paintFacts(null); Cloud.info().then(paintFacts).catch(() => {});
    return el('div', { class: 'grid grid-2 cloud-grid' },
      el('div', { class: 'card card-pad' }, el('h3', {}, ic('cloud'), ' Connected to the cloud'), facts,
        el('div', { class: 'toolbar' },
          el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { await Cloud.syncNow(); render(); toast(Cloud.status.state === 'synced' ? 'Synced.' : Cloud.status.error || 'Sync did not finish.', Cloud.status.state === 'synced' ? undefined : 'error'); } }, ic('undo'), 'Sync now'),
          owner ? el('button', { class: 'btn', type: 'button', onclick: () => showCode(Cloud.code()) }, ic('key'), 'Show shop code') : null)),
      owner ? el('div', { class: 'card card-pad' }, el('h3', { text: 'Disconnect or delete' }),
        el('p', { class: 'muted', text: 'Disconnecting removes the shop from this till only; the cloud copy and other tills are untouched. Deleting erases the shop from the cloud for every till.' }),
        el('div', { class: 'toolbar' },
          el('button', { class: 'btn', type: 'button', onclick: async () => { if (Cloud.status.pending && !(await Kit.confirmModal('Changes not uploaded yet', `${Cloud.status.pending} change(s) haven’t reached the cloud and will be lost on this till.`, 'Disconnect anyway'))) return; if (!(await Kit.confirmModal('Disconnect this till?', 'The till goes back to the local demo. You can rejoin with the shop code.', 'Disconnect'))) return; await Cloud.disconnect(); location.hash = ''; render(); toast('Disconnected.'); } }, ic('logout'), 'Disconnect this till'),
          el('button', { class: 'btn btn-danger', type: 'button', onclick: async () => {
            const v = await Kit.formModal({ title: 'Delete the cloud shop', submit: 'Delete forever', fields: [{ name: 'confirm', label: `Type the shop name (“${Cloud.name()}”) to confirm. This cannot be undone.`, required: true, max: 80 }] });
            if (!v) return; if (v.confirm !== Cloud.name()) return toast('The name did not match — nothing was deleted.', 'error');
            try { await Cloud.deleteShop(); location.hash = ''; render(); toast('Cloud shop deleted.'); } catch (e) { toast(e.message, 'error'); }
          } }, ic('trash'), 'Delete cloud shop'))) : null,
      how);
  }

  /* ---------- command palette ---------- */
  function palette() {
    if (!POS.currentUser() || document.querySelector('dialog.palette')) return;
    const qi = input({ type: 'search', placeholder: 'Jump to a page, product, customer, receipt, IMEI or repair…', autocomplete: 'off', 'aria-label': 'Search everything' });
    const list = el('div', { class: 'pal-list', role: 'listbox' }); let items = [], idx = 0;
    const actions = [
      ...NAV.filter(([, , , perm]) => !perm || POS.can(perm)).map(([id, label, icon]) => ({ icon, label: `Go to ${label}`, kind: 'Page', run: () => App.go(id) })),
      { icon: 'wrench', label: 'Check in a repair', kind: 'Action', run: () => App.go('repairs/new') }, { icon: 'cash', label: 'Open / close shift', kind: 'Action', run: () => App.go('shifts') },
      { icon: 'swap', label: 'Buy a used device', kind: 'Action', run: () => App.go('stock') }, { icon: 'lock', label: 'Lock register', kind: 'Action', run: lock }, { icon: 'key', label: 'Keyboard shortcuts', kind: 'Help', run: help }];
    const paint = () => {
      const t = qi.value.trim().toLowerCase(); items = [];
      if (/^\d{8,20}$/.test(t)) { const u = POS.unitByImei(t); if (u) items.push({ icon: 'phone', label: `IMEI ${u.imei} — ${POS.product(u.productId).name}`, kind: POS.UNIT_STATUS[u.status], run: () => V.imeiDetail(u.imei) }); }
      items.push(...actions.filter((a) => !t || a.label.toLowerCase().includes(t)));
      if (t.length >= 2) {
        POS.db.products.filter((p) => `${p.name} ${p.sku} ${p.barcode}`.toLowerCase().includes(t)).slice(0, 6).forEach((p) => items.push({ icon: 'box', label: p.name, kind: `Product · ${POS.stockOf(p) === Infinity ? 'service' : POS.stockOf(p) + ' in stock'}`, run: () => V.productDetail(p.id) }));
        POS.db.customers.filter((c) => c.name.toLowerCase().includes(t) || c.phone.includes(t)).slice(0, 5).forEach((c) => items.push({ icon: 'user', label: c.name, kind: `Customer · ${c.phone}`, run: () => V.customerDetail(c.id) }));
        POS.db.sales.filter((s) => POS.saleNo(s.no).toLowerCase().includes(t) || String(s.no) === t).slice(-5).reverse().forEach((s) => items.push({ icon: 'receipt', label: `${POS.saleNo(s.no)} · ${money(s.total)}`, kind: `Sale · ${dt(s.at)}`, run: () => V.saleDetail(s.id) }));
        POS.db.repairs.filter((r) => POS.repNo(r.no).toLowerCase().includes(t) || r.device.toLowerCase().includes(t)).slice(0, 4).forEach((r) => items.push({ icon: 'wrench', label: `${POS.repNo(r.no)} · ${r.device}`, kind: `Repair · ${POS.REPAIR.find((x) => x.id === r.status).label}`, run: () => V.repairDetail(r.id) }));
      }
      items = items.slice(0, 14); idx = Math.min(idx, Math.max(0, items.length - 1));
      list.replaceChildren(...(items.length ? items.map((it, i) => el('button', { type: 'button', class: `pal-item${i === idx ? ' on' : ''}`, role: 'option', 'aria-selected': String(i === idx), onclick: () => runIt(it) }, ic(it.icon), el('span', { class: 'grow', text: it.label }), el('span', { class: 'muted small', text: it.kind }))) : [el('p', { class: 'muted center', text: 'No results.' })]));
    };
    const runIt = (it) => { s.close(); setTimeout(it.run, 10); };
    qi.addEventListener('input', () => { idx = 0; paint(); });
    qi.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { idx = Math.min(items.length - 1, idx + 1); paint(); e.preventDefault(); } else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); paint(); e.preventDefault(); } else if (e.key === 'Enter' && items[idx]) { e.preventDefault(); runIt(items[idx]); } });
    const s = sheet({ title: 'Search everything', size: 'palette', body: el('div', {}, qi, list) }); s.dlg.classList.add('palette');
    paint(); setTimeout(() => qi.focus(), 20);
  }
  function help() {
    const keys = [['Ctrl + K', 'Search everything / command palette'], ['F2', 'Register: focus search & scanner'], ['F4', 'Register: take payment'], ['F8', 'Register: hold the sale'], ['F9', 'Register: attach a customer'], ['Esc', 'Close a dialog'], ['Scan anywhere', 'A barcode scanner works on any page: IMEIs open the device history, product barcodes add to the cart on the register']];
    sheet({ title: 'Keyboard shortcuts', size: 'narrow', body: el('dl', { class: 'facts keys' }, keys.map(([k, v]) => [el('dt', {}, el('kbd', { text: k })), el('dd', { text: v })])) });
  }

  /* ---------- keyboard & scanner ---------- */
  let buf = '', last = 0;
  document.addEventListener('keydown', (e) => {
    if (!POS.currentUser()) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette(); return; }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    const modal = document.querySelector('dialog[open]');
    if (!modal && App.route === 'register') {
      if (e.key === 'F2') { e.preventDefault(); V.cartApi.focusSearch(); return; }
      if (e.key === 'F4') { e.preventDefault(); V.cartApi.pay(); return; }
      if (e.key === 'F8') { e.preventDefault(); V.cartApi.hold(); return; }
      if (e.key === 'F9') { e.preventDefault(); V.cartApi.pickCustomer(); return; }
    }
    if (e.key === '?' && !typing && !modal) { help(); return; }
    // barcode-scanner wedge: fast keystrokes ending in Enter while nothing is focused
    if (typing || modal) return;
    const now = performance.now();
    if (e.key === 'Enter') { const code = buf; buf = ''; if (code.length >= 6 && now - last < 80) { e.preventDefault(); handleScan(code); } return; }
    if (e.key.length === 1) { buf = now - last > 80 ? e.key : buf + e.key; last = now; }
  });
  function handleScan(code) {
    if (App.route === 'register' && V.cartApi.scan(code)) return;
    const u = POS.unitByImei(code); if (u) return V.imeiDetail(code);
    const p = POS.db.products.find((x) => x.barcode === code || x.sku.toLowerCase() === code.toLowerCase());
    if (p) return V.productDetail(p.id);
    toast(`Scanned ${code} — no match.`, 'error');
  }
  // auto-lock
  let idleAt = Date.now();
  ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, () => { idleAt = Date.now(); }, { passive: true }));
  setInterval(() => { const m = POS.db.settings.autoLock; if (m > 0 && POS.currentUser() && Date.now() - idleAt > m * 60e3) { lock(); toast('Locked after inactivity.'); } }, 15e3);

  // the shared app bar's "Reset demo" button
  document.addEventListener('DOMContentLoaded', () => { $('#reset-demo')?.addEventListener('click', resetDemo); });
  // keep other tabs in sync
  window.addEventListener('storage', (e) => { if (e.key === (Cloud.isCloud() ? 'signal-pos-cloud:db' : 'signal-pos:db') && e.newValue) { POS.load(); render(); } });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
})();
