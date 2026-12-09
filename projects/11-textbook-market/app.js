/* Textbook Market — used-textbook marketplace with filters, saved items and own listings */
(() => {
  'use strict';
  const { store, el, $, uid, icon, toast, formModal, confirmModal, timeAgo } = Kit;
  const db = store('textbook-market');
  const CONDITIONS = ['Like new', 'Good', 'Fair', 'Heavily used'];
  const hrs = (h) => new Date(Date.now() - h * 3600000).toISOString();
  const seed = () => ({ saved: [], listings: [
    { id: uid(), title: 'Database System Concepts (7th ed.)', course: 'CS 232', price: 12, cond: 'Good', seller: 'Rana S.', faculty: 'IT', contact: null, mine: false, at: hrs(5), notes: 'A few highlighted chapters, no missing pages.' },
    { id: uid(), title: 'Introduction to Algorithms (CLRS)', course: 'CS 211', price: 20, cond: 'Like new', seller: 'Omar K.', faculty: 'IT', contact: null, mine: false, at: hrs(26), notes: 'Used for one semester only.' },
    { id: uid(), title: 'Calculus: Early Transcendentals', course: 'MA 101', price: 9, cond: 'Fair', seller: 'Lina H.', faculty: 'Science', contact: null, mine: false, at: hrs(50), notes: 'Cover is worn; content complete.' },
    { id: uid(), title: 'Computer Networking: A Top-Down Approach', course: 'CY 301', price: 15, cond: 'Good', seller: 'Hala M.', faculty: 'IT', contact: null, mine: false, at: hrs(8), notes: 'Comes with my printed lab notes.' },
    { id: uid(), title: 'Flutter Apprentice', course: 'CS 352', price: 11, cond: 'Like new', seller: 'Sara O.', faculty: 'IT', contact: null, mine: false, at: hrs(2), notes: 'Practically unused.' },
    { id: uid(), title: 'Discrete Mathematics and Its Applications', course: 'MA 201', price: 7, cond: 'Heavily used', seller: 'Ziad H.', faculty: 'Science', contact: null, mine: false, at: hrs(90), notes: 'Lots of notes in the margins — useful for revision.' },
    { id: uid(), title: 'Principles of Marketing', course: 'BA 210', price: 8, cond: 'Good', seller: 'Noor F.', faculty: 'Business', contact: null, mine: false, at: hrs(30), notes: '' }
  ] });

  let state = db.get('state', null) || seed();
  let query = '', course = 'All', sort = 'new', tab = 'all', maxPrice = 25;
  const save = () => db.set('state', state);
  const isSaved = (l) => state.saved.includes(l.id);

  async function sell() {
    const v = await formModal({ title: 'Sell a textbook', submit: 'Publish listing', values: { cond: 'Good', price: 10 }, fields: [
      { name: 'title', label: 'Book title', required: true, max: 100 },
      { name: 'course', label: 'Course code', required: true, max: 12, half: true, placeholder: 'e.g. CS 232' },
      { name: 'price', label: 'Price (JD)', type: 'number', min: 0, maxValue: 500, step: 0.5, required: true, half: true },
      { name: 'cond', label: 'Condition', type: 'select', options: CONDITIONS, half: true },
      { name: 'contact', label: 'Your WhatsApp (07XXXXXXXX)', type: 'tel', max: 10, required: true, half: true },
      { name: 'notes', label: 'Notes', type: 'textarea', max: 300 }] });
    if (!v) return;
    if (!/^07\d{8}$/.test(v.contact.replace(/\s/g, ''))) return toast('Enter a Jordanian mobile number like 0791234567.', 'error');
    state.listings.push({ id: uid(), title: v.title, course: v.course.toUpperCase(), price: Math.max(0, parseFloat(v.price) || 0), cond: v.cond, seller: 'You', faculty: '—', contact: v.contact.replace(/\s/g, ''), mine: true, at: new Date().toISOString(), notes: v.notes });
    save(); tab = 'mine'; render(); toast('Listing published.');
  }

  function card(l) {
    const saved = isSaved(l);
    return el('article', { class: 'card book' },
      el('div', { class: 'cover' }, el('span', { class: 'cc', text: l.course }), el('b', { text: l.title })),
      el('div', { class: 'book-body' },
        el('div', { class: 'top' }, el('span', { class: 'price', text: l.price ? `${l.price.toFixed(2)} JD` : 'Free' }),
          el('button', { class: `icon-btn heart${saved ? ' on' : ''}`, type: 'button', 'aria-pressed': String(saved), 'aria-label': saved ? 'Remove from saved' : 'Save', onclick: () => {
            state.saved = saved ? state.saved.filter((x) => x !== l.id) : [...state.saved, l.id]; save(); render(); toast(saved ? 'Removed from saved.' : 'Saved.');
          } }, icon('check'))),
        el('h3', { text: l.title }),
        el('div', { class: 'tags' }, el('span', { class: `badge cond c${CONDITIONS.indexOf(l.cond)}`, text: l.cond }), el('span', { class: 'badge', text: l.course })),
        l.notes ? el('p', { class: 'small notes', text: l.notes }) : null,
        el('div', { class: 'foot' }, el('span', { class: 'muted small', text: `${l.seller} · ${timeAgo(l.at)}` }),
          l.mine ? el('button', { class: 'btn btn-sm', type: 'button', onclick: async () => {
            if (!await confirmModal('Remove listing?', `“${l.title}” will be taken off the market.`, 'Remove')) return;
            state.listings = state.listings.filter((x) => x !== l); state.saved = state.saved.filter((x) => x !== l.id); save(); render(); toast('Listing removed.');
          } }, 'Remove')
            : l.contact ? el('a', { class: 'btn btn-sm btn-primary', href: `https://wa.me/962${l.contact.slice(1)}?text=${encodeURIComponent(`Hi, is “${l.title}” still available?`)}`, target: '_blank', rel: 'noopener noreferrer' }, 'Contact')
              : el('span', { class: 'badge', title: 'Sample listing — no real seller', text: 'Demo listing' }))));
  }

  function render() {
    const q = query.toLowerCase();
    let list = state.listings.filter((l) => (tab === 'all' || (tab === 'saved' ? isSaved(l) : l.mine)) && (course === 'All' || l.course === course) && l.price <= maxPrice &&
      (!q || `${l.title} ${l.course} ${l.notes}`.toLowerCase().includes(q)));
    list = list.sort((a, b) => (sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : b.at.localeCompare(a.at)));
    const courses = ['All', ...[...new Set(state.listings.map((l) => l.course))].sort()];
    const s = el('input', { class: 'input', type: 'search', placeholder: 'Search title, course or notes', value: query, 'aria-label': 'Search listings' });
    s.addEventListener('input', (e) => { query = e.target.value; render(); const n = $('#app input[type=search]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    const range = el('input', { type: 'range', min: 0, max: 25, step: 1, value: maxPrice, 'aria-label': 'Maximum price' });
    range.addEventListener('input', () => { maxPrice = Number(range.value); render(); $('#app input[type=range]').focus(); });
    const avg = state.listings.length ? state.listings.reduce((n, l) => n + l.price, 0) / state.listings.length : 0;

    $('#app').replaceChildren(
      el('div', { class: 'page-head' },
        el('div', {}, el('h1', { text: 'Textbook market' }), el('p', { text: `${state.listings.length} books for sale · average price ${avg.toFixed(2)} JD` })),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: sell }, icon('plus'), 'Sell a book')),
      el('div', { class: 'tabs' }, [['all', 'All listings'], ['saved', `Saved (${state.saved.length})`], ['mine', `My listings (${state.listings.filter((l) => l.mine).length})`]].map(([id, label]) =>
        el('button', { class: 'tab', type: 'button', 'aria-selected': String(id === tab), onclick: () => { tab = id; render(); } }, label))),
      el('div', { class: 'toolbar' },
        el('label', { class: 'search' }, icon('search'), s),
        el('select', { class: 'select narrow', 'aria-label': 'Course', onchange: (e) => { course = e.target.value; render(); } }, courses.map((c) => el('option', { value: c, text: c === 'All' ? 'All courses' : c, selected: c === course }))),
        el('select', { class: 'select narrow', 'aria-label': 'Sort', onchange: (e) => { sort = e.target.value; render(); } }, [['new', 'Newest'], ['low', 'Price: low to high'], ['high', 'Price: high to low']].map(([v, t]) => el('option', { value: v, text: t, selected: v === sort }))),
        el('label', { class: 'price-range small' }, `Up to ${maxPrice} JD`, range)),
      list.length ? el('div', { class: 'grid grid-auto' }, list.map(card))
        : el('div', { class: 'empty' }, el('b', { text: tab === 'saved' ? 'No saved books' : tab === 'mine' ? 'You have no listings' : 'No books match' }),
          tab === 'mine' ? 'Use “Sell a book” to list one.' : tab === 'saved' ? 'Tap the check button on a listing to save it.' : 'Try widening the price or course filter.'));
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#reset-demo').addEventListener('click', async () => {
      if (!await confirmModal('Reset demo data?', 'Listings and saved items in this app will be replaced with the sample data.', 'Reset')) return;
      state = seed(); tab = 'all'; save(); render(); toast('Demo data restored.');
    });
    render();
  });
})();
