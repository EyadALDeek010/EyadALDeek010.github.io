/* Signal POS — UI toolkit: icons, modal sheets, tables, SVG charts, Code 128 barcodes, receipts and printing */
(() => {
  'use strict';
  const { el, toast } = Kit;
  const NS = 'http://www.w3.org/2000/svg';

  const P = {
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', cart: 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2M9 20.5h.01M17 20.5h.01',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3', wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.2L4 16.8V20h3.2l5.3-5.3a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.8-.7-.7-2.8z',
    users: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.4M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
    box: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8', layers: 'M12 3l9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5',
    truck: 'M3 6h11v10H3zM14 9h4l3 3.5V16h-7M7.5 19a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM17.5 19a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z',
    chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8', cash: 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 10v.01M18 14v.01',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    lock: 'M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11', print: 'M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z',
    barcode: 'M4 5v14M7 5v14M10 5v14M14 5v14M16 5v14M20 5v14', pause: 'M8 5v14M16 5v14', user: 'M19 20v-1.5a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4V20M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
    phone: 'M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.5h2', tag: 'M3 12V4h8l9.5 9.5-8 8zM7.5 8h.01',
    percent: 'M19 5 5 19M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', swap: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
    undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11', download: 'M12 4v11M7 10l5 5 5-5M5 20h14', upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
    alert: 'M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
    spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6', minus: 'M5 12h14', plus: 'M12 5v14M5 12h14', right: 'M9 6l6 6-6 6',
    card: 'M3 6h18v12H3zM3 10h18M7 15h3', logout: 'M15 4h4v16h-4M10 17l5-5-5-5M15 12H3', shield: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z',
    file: 'M14 3H6v18h12V7zM14 3v4h4', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5', x: 'M6 6l12 12M18 6 6 18', check: 'M5 12l5 5 9-10',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', edit: 'M4 20h4L19 9l-4-4L4 16v4z', clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    whatsapp: 'M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9c0 3 3 6 6 6l1.5-1.5-2-1-1 1c-1 0-2.5-1.5-2.5-2.5l1-1-1-2z', key: 'M14 10a4 4 0 1 0-1.2 2.8L20 20M17 17l2-2M15 15l1.5-1.5',
    gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-4-2-5 1',
    cloud: 'M7 19a5 5 0 1 1 .9-9.9A6 6 0 0 1 19.4 11 4 4 0 0 1 18 19z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1'
  };
  function ic(name, cls) {
    const s = document.createElementNS(NS, 'svg');
    [['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']].forEach(([k, v]) => s.setAttribute(k, v));
    if (cls) s.setAttribute('class', cls);
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', P[name] || ''); s.append(p); return s;
  }
  function svg(tag, attrs = {}, ...kids) {
    const n = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => { if (v != null && v !== false) { if (k === 'text') n.textContent = v; else n.setAttribute(k, v); } });
    kids.flat(Infinity).forEach((c) => c != null && n.append(c)); return n;
  }

  /* ---------- formatting ---------- */
  const money = (n, c) => POS.money(n, c);
  const dt = (t) => new Date(t).toLocaleString(I18N.loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const dtf = (t) => new Date(t).toLocaleString(I18N.loc(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const dday = (t) => new Date(t).toLocaleDateString(I18N.loc(), { day: 'numeric', month: 'short', year: 'numeric' });
  const tm = (t) => new Date(t).toLocaleTimeString(I18N.loc(), { hour: '2-digit', minute: '2-digit' });
  const pct = (n, d = 0) => `${(Number(n) || 0).toFixed(d)}%`;
  const num = (n) => (Number(n) || 0).toLocaleString('en-US');
  const initials = (name) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const avatar = (u, size = '') => el('span', { class: `avatar ${size}`, style: { background: u?.color || '#64748b' }, text: u ? initials(u.name) : '?' });

  /* ---------- modal sheet ---------- */
  function sheet({ title, sub, body, foot, size = '', onClose }) {
    // settle directly from user actions; the dialog 'close' event can be delayed in some environments
    let done = false;
    const finish = () => { if (done) return; done = true; dlg.remove(); if (onClose) onClose(); };
    const close = () => { if (dlg.open) dlg.close(); finish(); };
    const dlg = el('dialog', { class: `modal sheet ${size}` },
      el('div', { class: 'modal-head' }, el('div', {}, el('h2', { text: title }), sub ? el('p', { class: 'muted small sheet-sub', text: sub }) : null),
        el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, ic('x'))),
      el('div', { class: 'modal-body' }, body), foot ? el('div', { class: 'modal-foot' }, foot) : null);
    dlg.addEventListener('close', finish);
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    document.body.append(dlg); dlg.showModal();
    return { dlg, close, setBody(n) { const b = dlg.querySelector('.modal-body'); b.replaceChildren(n); }, setFoot(...n) { const f = dlg.querySelector('.modal-foot'); if (f) f.replaceChildren(...n.flat().filter(Boolean)); } };
  }
  function ask({ title, text, fields, submit = 'Save', values }) { return Kit.formModal({ title, fields, submit, values }).then((v) => v); }

  /* manager override: resolves with approving user or null */
  function requirePerm(perm, why) {
    const u = POS.currentUser();
    if (POS.can(perm, u)) return Promise.resolve(u);
    return new Promise((resolve) => {
      let pin = '', done = false;
      const dots = el('div', { class: 'pin-dots' });
      const err = el('p', { class: 'pin-err', role: 'alert' });
      const paint = () => dots.replaceChildren(...Array.from({ length: 4 }, (_, i) => el('span', { class: i < pin.length ? 'on' : '' })));
      const tryPin = () => {
        const ok = POS.checkPin(pin, perm);
        if (ok) { done = true; POS.log('override', `${ok.name} approved: ${why || POS.PERM_LABEL[perm] || perm}`); POS.save(); s.close(); resolve(ok); }
        else { err.textContent = 'PIN not recognised or not allowed.'; pin = ''; paint(); dots.classList.add('shake'); setTimeout(() => dots.classList.remove('shake'), 400); }
      };
      const press = (k) => { err.textContent = ''; if (k === 'del') pin = pin.slice(0, -1); else if (pin.length < 6) pin += k; paint(); if (pin.length >= 4 && POS.checkPin(pin, perm)) tryPin(); };
      const pad = pinPad(press, tryPin);
      const s = sheet({ title: 'Manager approval', size: 'narrow', body: el('div', { class: 'override' },
        el('p', { class: 'muted', text: `${why || POS.PERM_LABEL[perm] || 'This action'} needs a manager or owner PIN.` }), dots, err, pad,
        el('p', { class: 'small muted center', text: 'Demo PINs: Owner 1111 · Manager 2222' })), onClose: () => { if (!done) resolve(null); } });
      paint();
      s.dlg.addEventListener('keydown', (e) => { if (/^\d$/.test(e.key)) { press(e.key); e.preventDefault(); } else if (e.key === 'Backspace') press('del'); else if (e.key === 'Enter') { e.preventDefault(); tryPin(); } });
    });
  }
  function pinPad(press, enter) {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
    return el('div', { class: 'pinpad' }, keys.map((k) => el('button', { type: 'button', class: `pk ${k === 'ok' ? 'pk-ok' : ''}`, 'aria-label': k === 'del' ? 'Delete digit' : k === 'ok' ? 'Enter' : k, onclick: () => (k === 'ok' ? enter() : press(k)) }, k === 'del' ? ic('undo') : k === 'ok' ? ic('check') : k)));
  }

  /* ---------- table ---------- */
  function table(cols, rows, { onRow, empty = 'Nothing to show yet.', sort, limit = 200, footer, rowClass } = {}) {
    const state = { key: sort?.key ?? null, dir: sort?.dir ?? -1, shown: limit };
    const wrap = el('div', { class: 'tbl-wrap' });
    const paint = () => {
      let data = [...rows];
      const c = cols.find((x) => x.key === state.key);
      if (c) { const v = c.sort || ((r) => r[c.key]); data.sort((a, b) => { const x = v(a), y = v(b); return (x > y ? 1 : x < y ? -1 : 0) * state.dir; }); }
      const head = el('tr', {}, cols.map((col) => el('th', { class: col.cls || '', scope: 'col' },
        col.sortable === false || !col.label ? (col.label || '') : el('button', { type: 'button', class: `th-btn${state.key === col.key ? ' on' : ''}`, onclick: () => { state.dir = state.key === col.key ? -state.dir : -1; state.key = col.key; paint(); } }, col.label, state.key === col.key ? (state.dir > 0 ? ' ↑' : ' ↓') : ''))));
      const body = data.slice(0, state.shown).map((r) => el('tr', { class: `${onRow ? 'click' : ''} ${rowClass ? rowClass(r) : ''}`, tabindex: onRow ? '0' : null, onclick: onRow ? () => onRow(r) : null, onkeydown: onRow ? (e) => { if (e.key === 'Enter') onRow(r); } : null },
        cols.map((col) => { const v = col.render ? col.render(r) : r[col.key]; return el('td', { class: col.cls || '', 'data-label': col.label || '' }, v ?? ''); })));
      const t = el('table', { class: 'tbl' }, el('thead', {}, head), el('tbody', {}, body), footer ? el('tfoot', {}, footer) : null);
      wrap.replaceChildren(data.length ? t : el('div', { class: 'empty' }, el('b', { text: empty })),
        data.length > state.shown ? el('div', { class: 'center more' }, el('button', { class: 'btn btn-sm', type: 'button', text: `Show more (${data.length - state.shown} left)`, onclick: () => { state.shown += limit; paint(); } })) : '');
    };
    paint(); return wrap;
  }

  /* ---------- charts (SVG, responsive via viewBox) ---------- */
  function barChart(data, { h = 220, fmt = (v) => money(v), series = [{ key: 'value', label: 'Revenue', cls: 'b1' }], labelEvery = 1 } = {}) {
    const W = 720, pad = { l: 56, r: 10, t: 12, b: 28 };
    const max = Math.max(1, ...data.flatMap((d) => series.map((s) => d[s.key] || 0)));
    const nice = (() => { const e = Math.pow(10, Math.floor(Math.log10(max))); const m = max / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e; })();
    const iw = W - pad.l - pad.r, ih = h - pad.t - pad.b, bw = iw / Math.max(1, data.length);
    const g = svg('svg', { viewBox: `0 0 ${W} ${h}`, class: 'chart', role: 'img', 'aria-label': series.map((s) => s.label).join(' and ') + ' chart' });
    for (let i = 0; i <= 4; i++) { const y = pad.t + ih - (ih * i) / 4; g.append(svg('line', { x1: pad.l, x2: W - pad.r, y1: y, y2: y, class: 'grid-l' }), svg('text', { x: pad.l - 8, y: y + 4, class: 'ax', 'text-anchor': 'end', text: short(nice * i / 4) })); }
    const tip = svg('g', { class: 'tip', visibility: 'hidden' }); const tipBg = svg('rect', { rx: 6, class: 'tip-bg' }); const tipT = svg('text', { class: 'tip-t' }); tip.append(tipBg, tipT);
    data.forEach((d, i) => {
      const x = pad.l + i * bw; const n = series.length; const gap = Math.max(2, bw * 0.18); const sw = (bw - gap) / n;
      series.forEach((s, k) => { const v = d[s.key] || 0; const bh = (ih * v) / nice; g.append(svg('rect', { x: x + gap / 2 + k * sw, y: pad.t + ih - bh, width: Math.max(1, sw - 1), height: Math.max(0, bh), rx: Math.min(4, sw / 3), class: `bar ${s.cls}` })); });
      if (i % labelEvery === 0) g.append(svg('text', { x: x + bw / 2, y: h - 8, class: 'ax', 'text-anchor': 'middle', text: d.label }));
      const hit = svg('rect', { x, y: pad.t, width: bw, height: ih, class: 'hit' });
      hit.addEventListener('mouseenter', () => { tipT.replaceChildren(svg('tspan', { x: 0, dy: 0, class: 'tip-h', text: d.full || d.label }), ...series.map((s) => svg('tspan', { x: 0, dy: 16, text: `${s.label}: ${fmt(d[s.key] || 0)}` }))); tip.setAttribute('visibility', 'visible'); const bb = tipT.getBBox(); const tx = Math.min(W - bb.width - 20, Math.max(pad.l, x + bw / 2 - bb.width / 2)); tip.setAttribute('transform', `translate(${tx + 8},${pad.t + 16})`); tipBg.setAttribute('x', -8); tipBg.setAttribute('y', -14); tipBg.setAttribute('width', bb.width + 16); tipBg.setAttribute('height', bb.height + 10); });
      hit.addEventListener('mouseleave', () => tip.setAttribute('visibility', 'hidden'));
      g.append(hit);
    });
    g.append(tip);
    return el('div', { class: 'chart-box' }, g, series.length > 1 ? el('div', { class: 'legend' }, series.map((s) => el('span', {}, el('i', { class: `sw ${s.cls}` }), s.label))) : null);
  }
  function short(v) { return v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(Math.round(v)); }
  function donut(items, { size = 150, fmt = (v) => money(v) } = {}) {
    const total = items.reduce((a, x) => a + x.value, 0) || 1; const r = 54, c = 2 * Math.PI * r; let off = 0;
    const g = svg('svg', { viewBox: '0 0 140 140', class: 'donut', width: size, height: size, role: 'img', 'aria-label': 'Breakdown chart' }, svg('circle', { cx: 70, cy: 70, r, class: 'donut-bg' }));
    items.forEach((it, i) => { const len = (it.value / total) * c; g.append(svg('circle', { cx: 70, cy: 70, r, class: `seg s${i % 6}`, 'stroke-dasharray': `${Math.max(0, len - 1.5)} ${c}`, 'stroke-dashoffset': -off, transform: 'rotate(-90 70 70)' }, svg('title', { text: `${it.label}: ${fmt(it.value)}` }))); off += len; });
    return el('div', { class: 'donut-wrap' }, g, el('ul', { class: 'legend-list' }, items.map((it, i) => el('li', {}, el('i', { class: `sw s${i % 6}` }), el('span', { text: it.label }), el('b', { text: fmt(it.value) }), el('em', { text: pct((it.value / total) * 100) })))));
  }
  function spark(values, cls = '') {
    const W = 100, H = 28, max = Math.max(1, ...values), min = Math.min(0, ...values);
    const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * W},${H - 2 - ((v - min) / (max - min || 1)) * (H - 4)}`).join(' ');
    return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: `spark ${cls}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, svg('polyline', { points: pts }));
  }
  function heatmap(grid, { rows, cols, fmt }) { // grid[r][c]
    const max = Math.max(1, ...grid.flat());
    return el('div', { class: 'heat', role: 'table', 'aria-label': 'Sales by weekday and hour' },
      el('div', { class: 'heat-row head' }, el('span', {}), cols.map((c) => el('span', { class: 'hc', text: c }))),
      grid.map((row, r) => el('div', { class: 'heat-row' }, el('span', { class: 'hr', text: rows[r] }), row.map((v, c) => { const cell = el('span', { class: 'cell', title: `${rows[r]} ${cols[c]}:00 — ${fmt(v)}` }); cell.style.setProperty('--a', (v / max).toFixed(3)); return cell; }))));
  }

  /* ---------- Code 128 (B) barcode ---------- */
  const C128 = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
  function barcode(text, { h = 44, label = true } = {}) {
    const vals = [...String(text)].map((ch) => Math.max(0, Math.min(94, ch.charCodeAt(0) - 32)));
    const check = (104 + vals.reduce((a, v, i) => a + v * (i + 1), 0)) % 103;
    const seq = [104, ...vals, check, 106]; let x = 10; const bars = [];
    seq.forEach((v) => [...C128[v]].forEach((w, i) => { if (i % 2 === 0) bars.push(svg('rect', { x, y: 0, width: +w, height: h })); x += +w; }));
    const W = x + 10;
    return svg('svg', { viewBox: `0 0 ${W} ${h + (label ? 14 : 0)}`, class: 'barcode', role: 'img', 'aria-label': `Barcode ${text}` }, bars, label ? svg('text', { x: W / 2, y: h + 12, 'text-anchor': 'middle', text }) : null);
  }

  /* ---------- printing ---------- */
  function printNode(node, kind = 'receipt') {
    let root = document.getElementById('print-root');
    if (!root) { root = el('div', { id: 'print-root' }); document.body.append(root); }
    root.className = `print-${kind}`; root.replaceChildren(node);
    document.documentElement.dataset.print = kind;
    const done = () => { delete document.documentElement.dataset.print; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 50);
  }
  function receipt(s, { gift = false } = {}) {
    const set = POS.db.settings, u = POS.user(s.userId), c = POS.customer(s.customerId);
    const line = (a, b, cls = '') => el('div', { class: `rc-row ${cls}` }, el('span', { text: a }), el('span', { text: b }));
    return el('div', { class: 'rc' },
      el('div', { class: 'rc-head' }, el('b', { class: 'rc-shop', text: set.shopName }), el('div', { text: set.branch }), el('div', { text: `Tel ${set.phone}` }), el('div', { text: set.taxNo })),
      el('div', { class: 'rc-title', text: gift ? 'GIFT RECEIPT' : 'SALES RECEIPT' }),
      line(`Receipt ${POS.saleNo(s.no)}`, dtf(s.at)), line(`Cashier: ${u?.name || '—'}`, c ? c.name : 'Walk-in'),
      el('hr'),
      s.lines.map((l) => el('div', { class: 'rc-item' },
        el('div', { class: 'rc-row' }, el('span', { text: `${l.qty} × ${l.name}` }), gift ? null : el('span', { text: money(l.price * l.qty, false) })),
        !gift && l.disc > 0 ? line('   discount', `−${money(l.disc, false)}`, 'muted') : null,
        l.imeis.map((im) => el('div', { class: 'rc-sub', text: `IMEI/SN ${im}` })),
        l.warrantyMonths ? el('div', { class: 'rc-sub', text: `Warranty ${l.warrantyMonths} month${l.warrantyMonths > 1 ? 's' : ''}` }) : null,
        l.returned ? el('div', { class: 'rc-sub', text: `Returned: ${l.returned}` }) : null)),
      el('hr'),
      gift ? null : [
        line('Subtotal (excl. tax)', money(s.subtotal, false)), s.discount ? line('Discounts', `−${money(s.discount, false)}`) : null,
        line(`Sales tax ${set.taxRate}%`, money(s.tax, false)), line('TOTAL', money(s.total), 'rc-total'),
        s.payments.map((p) => line(POS.PAY[p.method], money(p.tendered ?? p.amount, false))), s.change > 0 ? line('Change', money(s.change, false)) : null,
        s.tradeIns.map((t) => el('div', { class: 'rc-sub', text: `Trade-in: ${t.name} (${t.imei}) ${money(t.value)}` })),
        s.refunds.map((r) => line(`Refund ${dday(r.at)}`, `−${money(r.amount, false)}`, 'muted')),
        c ? el('div', { class: 'rc-sub center', text: `Points earned ${s.pointsEarned} · Balance ${c.points} pts${c.credit ? ` · Credit ${money(c.credit)}` : ''}` }) : null],
      el('div', { class: 'rc-bar' }, barcode(POS.saleNo(s.no), { h: 36 })),
      el('p', { class: 'rc-foot', text: set.receiptFooter }));
  }
  function download(name, text, type = 'text/csv') {
    const url = URL.createObjectURL(new Blob([text], { type })); const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const csv = (rows) => (I18N.isAr ? String.fromCharCode(0xFEFF) : '') + rows.map((r, i) => (i === 0 ? r.map((h) => I18N.t(h)) : r)).map((r) => r.map((v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
  function whatsapp(phone, text) {
    const p = String(phone || '').replace(/\D/g, ''); const intl = p.startsWith('0') ? `962${p.slice(1)}` : p;
    const msg = String(text).split(/\n/).map((l) => I18N.t(l)).join(String.fromCharCode(10));
    window.open(`https://wa.me/${intl}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  }

  /* ---------- small widgets ---------- */
  const badge = (text, cls = '') => el('span', { class: `badge ${cls}`, text });
  function stockBadge(p) {
    if (p.service) return badge('Service', 'accent');
    const s = POS.stockOf(p);
    return s <= 0 ? badge('Out of stock', 'bad') : s <= p.reorder ? badge(`${s} · low`, 'warn') : badge(`${s} in stock`, 'ok');
  }
  function tabs(items, active, onPick) {
    return el('div', { class: 'tabs', role: 'tablist' }, items.map(([id, label, count]) => el('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(id === active), onclick: () => onPick(id) }, label, count != null ? el('span', { class: 'tab-n', text: count }) : null)));
  }
  function stepper(value, min, max, onChange) {
    return el('div', { class: 'stepper' },
      el('button', { type: 'button', class: 'st-b', 'aria-label': 'Decrease', disabled: value <= min, onclick: () => onChange(value - 1) }, ic('minus')),
      el('span', { class: 'st-v', text: value }),
      el('button', { type: 'button', class: 'st-b', 'aria-label': 'Increase', disabled: value >= max, onclick: () => onChange(value + 1) }, ic('plus')));
  }
  function kpi(label, value, { delta, sub, icon: i, spark: sp, cls = '' } = {}) {
    return el('div', { class: `card kpi ${cls}` },
      el('div', { class: 'kpi-top' }, i ? el('span', { class: 'kpi-ic' }, ic(i)) : null, el('span', { class: 'kpi-l', text: label })),
      el('b', { class: 'kpi-v', text: value }),
      el('div', { class: 'kpi-foot' }, delta != null && isFinite(delta) ? el('span', { class: `delta ${delta >= 0 ? 'up' : 'down'}`, text: `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta).toFixed(0)}%` }) : null, sub ? el('span', { class: 'muted small', text: sub }) : null),
      sp || null);
  }
  function field(label, input, hint) { const id = input.id || `f${Kit.uid()}`; input.id = id; return el('div', { class: 'field' }, el('label', { for: id, text: label }), input, hint ? el('span', { class: 'hint', text: hint }) : null); }
  const input = (attrs) => el('input', { class: 'input', ...attrs });
  const select = (options, value, attrs = {}) => { const s = el('select', { class: 'select', ...attrs }, options.map(([v, l]) => el('option', { value: v, text: l }))); if (value != null) s.value = value; return s; };

  window.UI = { ic, svg, money, dt, dtf, dday, tm, pct, num, initials, avatar, sheet, ask, requirePerm, pinPad, table, barChart, donut, spark, heatmap, barcode, printNode, receipt, download, csv, whatsapp, badge, stockBadge, tabs, stepper, kpi, field, input, select, toast };
})();
