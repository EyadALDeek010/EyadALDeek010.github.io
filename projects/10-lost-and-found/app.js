/* Lost & Found — campus board with filters, match suggestions and return tracking */
(() => {
  'use strict';
  const { store, el, $, uid, icon, toast, formModal, confirmModal, fmtDate, timeAgo, isoDay } = Kit;
  const db = store('lost-and-found');
  const CATS = ['Electronics', 'Cards & IDs', 'Keys', 'Bags', 'Books', 'Clothing', 'Other'];
  const PLACES = ['Library', 'IT Building', 'Main Cafeteria', 'Engineering Building', 'Stadium', 'Parking', 'Student Center'];
  const seed = () => ({ items: [
    { id: uid(), type: 'lost', title: 'Black AirPods case', cat: 'Electronics', place: 'Library', date: isoDay(-1), desc: 'Small scratch on the lid, second floor study area.', contact: 'Security office, gate 1', status: 'open', at: new Date(Date.now() - 20 * 3600000).toISOString() },
    { id: uid(), type: 'found', title: 'White wireless earbuds case', cat: 'Electronics', place: 'Library', date: isoDay(0), desc: 'Found near the printers, handed to the library desk.', contact: 'Library front desk', status: 'open', at: new Date(Date.now() - 3 * 3600000).toISOString() },
    { id: uid(), type: 'found', title: 'University ID card — Faculty of IT', cat: 'Cards & IDs', place: 'Main Cafeteria', date: isoDay(-2), desc: 'Name starts with “R”. Kept at the student affairs office.', contact: 'Student Affairs, room 12', status: 'open', at: new Date(Date.now() - 40 * 3600000).toISOString() },
    { id: uid(), type: 'lost', title: 'Car keys with a blue keychain', cat: 'Keys', place: 'Parking', date: isoDay(-3), desc: 'Toyota key and two house keys.', contact: 'Security office, gate 1', status: 'open', at: new Date(Date.now() - 70 * 3600000).toISOString() },
    { id: uid(), type: 'lost', title: 'Grey laptop backpack', cat: 'Bags', place: 'Engineering Building', date: isoDay(-6), desc: 'Has a Flutter sticker on the front pocket.', contact: 'Engineering reception', status: 'returned', at: new Date(Date.now() - 150 * 3600000).toISOString() },
    { id: uid(), type: 'found', title: '“Database System Concepts” textbook', cat: 'Books', place: 'IT Building', date: isoDay(-1), desc: 'Left in lecture hall 3. Has notes in pencil.', contact: 'IT Building reception', status: 'open', at: new Date(Date.now() - 26 * 3600000).toISOString() }
  ] });

  let state = db.get('state', null) || seed();
  let type = 'all', cat = 'All', showReturned = false, query = '';
  const save = () => db.set('state', state);

  // Possible matches: opposite type, same category, same place or within 3 days, open
  const matchesFor = (it) => state.items.filter((o) => o.type !== it.type && o.status === 'open' && it.status === 'open' && o.cat === it.cat &&
    (o.place === it.place || Math.abs(new Date(o.date) - new Date(it.date)) <= 3 * 86400000));

  async function report(kind) {
    const v = await formModal({ title: kind === 'lost' ? 'Report a lost item' : 'Report a found item', submit: 'Post report', values: { date: isoDay(0) }, fields: [
      { name: 'title', label: 'What is it?', required: true, max: 80, placeholder: 'e.g. Black wallet' },
      { name: 'cat', label: 'Category', type: 'select', options: CATS, half: true },
      { name: 'place', label: 'Where', type: 'select', options: PLACES, half: true },
      { name: 'date', label: kind === 'lost' ? 'Date lost' : 'Date found', type: 'date', required: true, half: true },
      { name: 'contact', label: 'Contact (phone or office)', required: true, max: 60, half: true },
      { name: 'desc', label: 'Description', type: 'textarea', max: 300, placeholder: 'Colour, brand, marks — anything that helps identify it' }] });
    if (!v) return;
    const it = { id: uid(), type: kind, status: 'open', at: new Date().toISOString(), ...v };
    state.items.push(it); save(); render();
    const m = matchesFor(it).length;
    toast(m ? `Posted — ${m} possible match${m > 1 ? 'es' : ''} found!` : 'Report posted.');
  }

  function contactLink(c) {
    const digits = c.replace(/[^0-9]/g, '');
    return /^0?7\d{8}$/.test(digits) ? el('a', { class: 'btn btn-sm', href: `https://wa.me/962${digits.replace(/^0/, '')}`, target: '_blank', rel: 'noopener noreferrer' }, 'WhatsApp') : el('span', { class: 'small muted', text: c });
  }

  function card(it) {
    const m = matchesFor(it);
    return el('article', { class: `card item ${it.type}${it.status === 'returned' ? ' returned' : ''}` },
      el('div', { class: 'item-top' },
        el('span', { class: `badge ${it.type === 'lost' ? 'bad' : 'ok'}`, text: it.type === 'lost' ? 'Lost' : 'Found' }),
        el('span', { class: 'badge', text: it.cat }),
        it.status === 'returned' ? el('span', { class: 'badge accent' }, icon('check'), 'Returned') : null),
      el('h3', { text: it.title }),
      el('p', { class: 'muted small', text: `${it.place} · ${fmtDate(it.date)} · posted ${timeAgo(it.at)}` }),
      it.desc ? el('p', { class: 'desc', text: it.desc }) : null,
      m.length ? el('div', { class: 'match' }, el('b', { text: `Possible match${m.length > 1 ? 'es' : ''}:` }), m.map((o) => el('span', { text: `${o.type === 'lost' ? 'Lost' : 'Found'} — ${o.title} (${o.place})` }))) : null,
      el('div', { class: 'item-foot' },
        contactLink(it.contact),
        el('div', { class: 'acts' },
          it.status === 'open' ? el('button', { class: 'btn btn-sm btn-primary', type: 'button', onclick: () => { it.status = 'returned'; save(); render(); toast('Marked as returned to its owner.'); } }, 'Mark returned') : null,
          el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Delete report', onclick: async () => {
            if (!await confirmModal('Delete this report?', `“${it.title}” will be removed from the board.`)) return;
            state.items = state.items.filter((x) => x !== it); save(); render(); toast('Report deleted.');
          } }, icon('trash')))));
  }

  function render() {
    const q = query.toLowerCase();
    const list = state.items.filter((it) => (type === 'all' || it.type === type) && (cat === 'All' || it.cat === cat) && (showReturned || it.status === 'open') &&
      (!q || `${it.title} ${it.desc} ${it.place}`.toLowerCase().includes(q))).sort((a, b) => b.at.localeCompare(a.at));
    const open = state.items.filter((i) => i.status === 'open');
    const s = el('input', { class: 'input', type: 'search', placeholder: 'Search items or places', value: query, 'aria-label': 'Search' });
    s.addEventListener('input', (e) => { query = e.target.value; render(); const n = $('#app input[type=search]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    const ret = el('input', { type: 'checkbox', checked: showReturned });
    ret.addEventListener('change', () => { showReturned = ret.checked; render(); });

    $('#app').replaceChildren(
      el('div', { class: 'page-head' },
        el('div', {}, el('h1', { text: 'Lost & found' }), el('p', { text: 'Lost something on campus — or found something? Post it here.' })),
        el('div', { class: 'chips' }, el('button', { class: 'btn', type: 'button', onclick: () => report('lost') }, 'I lost something'), el('button', { class: 'btn btn-primary', type: 'button', onclick: () => report('found') }, 'I found something'))),
      el('div', { class: 'grid grid-3 stats' },
        el('div', { class: 'card stat' }, el('b', { text: String(open.filter((i) => i.type === 'lost').length) }), el('span', { text: 'Open lost reports' })),
        el('div', { class: 'card stat' }, el('b', { text: String(open.filter((i) => i.type === 'found').length) }), el('span', { text: 'Items waiting for owners' })),
        el('div', { class: 'card stat' }, el('b', { text: String(state.items.filter((i) => i.status === 'returned').length) }), el('span', { text: 'Returned to owners' }))),
      el('div', { class: 'toolbar' },
        el('div', { class: 'chips' }, [['all', 'All'], ['lost', 'Lost'], ['found', 'Found']].map(([id, l]) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(id === type), onclick: () => { type = id; render(); } }, l))),
        el('label', { class: 'search' }, icon('search'), s),
        el('select', { class: 'select cat', 'aria-label': 'Category', onchange: (e) => { cat = e.target.value; render(); } }, ['All', ...CATS].map((c) => el('option', { value: c, text: c === 'All' ? 'All categories' : c, selected: c === cat }))),
        el('label', { class: 'small check' }, ret, 'Show returned')),
      list.length ? el('div', { class: 'grid grid-auto items' }, list.map(card)) : el('div', { class: 'empty' }, el('b', { text: 'Nothing here' }), 'No reports match these filters.'));
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#reset-demo').addEventListener('click', async () => {
      if (!await confirmModal('Reset demo data?', 'Reports in this app will be replaced with the sample data.', 'Reset')) return;
      state = seed(); save(); render(); toast('Demo data restored.');
    });
    render();
  });
})();
