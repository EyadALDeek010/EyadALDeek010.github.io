/* Campus Library — catalogue, borrowing, returns and overdue fines */
(() => {
  'use strict';
  const { store, el, $, uid, icon, toast, formModal, confirmModal, fmtDate, daysBetween, isoDay } = Kit;
  const db = store('campus-library');
  const LOAN_DAYS = 14, FINE_PER_DAY = 0.10;
  const GENRES = ['Computer Science', 'Mathematics', 'Engineering', 'Literature', 'Business'];
  const seed = () => {
    const b = (title, author, genre, isbn, copies) => ({ id: uid(), title, author, genre, isbn, copies });
    const books = [
      b('Clean Code', 'Robert C. Martin', 'Computer Science', '978-0132350884', 3),
      b('Introduction to Algorithms', 'Cormen, Leiserson, Rivest, Stein', 'Computer Science', '978-0262046305', 2),
      b('Database System Concepts', 'Silberschatz, Korth, Sudarshan', 'Computer Science', '978-0078022159', 2),
      b('Flutter in Action', 'Eric Windmill', 'Computer Science', '978-1617296147', 2),
      b('Computer Networking: A Top-Down Approach', 'Kurose, Ross', 'Engineering', '978-0136681557', 1),
      b('Discrete Mathematics and Its Applications', 'Kenneth H. Rosen', 'Mathematics', '978-1259676512', 2),
      b('Season of Migration to the North', 'Tayeb Salih', 'Literature', '978-0435908218', 1),
      b('The Lean Startup', 'Eric Ries', 'Business', '978-0307887894', 1)
    ];
    const loans = [
      { id: uid(), bookId: books[0].id, student: 'Ahmad Saleh · 20211045', out: isoDay(-20), due: isoDay(-6), returned: null, fine: 0 },
      { id: uid(), bookId: books[3].id, student: 'Lina Haddad · 20220311', out: isoDay(-5), due: isoDay(9), returned: null, fine: 0 },
      { id: uid(), bookId: books[2].id, student: 'Omar Khalil · 20201777', out: isoDay(-13), due: isoDay(1), returned: null, fine: 0 },
      { id: uid(), bookId: books[5].id, student: 'Sara Odeh · 20230092', out: isoDay(-30), due: isoDay(-16), returned: isoDay(-14), fine: 0.2 }
    ];
    return { books, loans };
  };

  let state = db.get('state', null) || seed();
  let tab = 'catalogue', query = '', genre = 'All';
  const save = () => db.set('state', state);
  const book = (id) => state.books.find((b) => b.id === id);
  const activeLoans = () => state.loans.filter((l) => !l.returned);
  const available = (b) => b.copies - activeLoans().filter((l) => l.bookId === b.id).length;
  const lateDays = (l) => Math.max(0, daysBetween(l.due, l.returned || new Date()));
  const jd = (n) => `${n.toFixed(2)} JD`;

  async function borrow(b) {
    const v = await formModal({ title: `Borrow “${b.title}”`, submit: 'Confirm loan', fields: [
      { name: 'name', label: 'Student name', required: true, max: 60, half: true },
      { name: 'sid', label: 'Student ID', required: true, max: 12, half: true, placeholder: 'e.g. 20231234' }] });
    if (!v) return;
    state.loans.push({ id: uid(), bookId: b.id, student: `${v.name} · ${v.sid}`, out: isoDay(0), due: isoDay(LOAN_DAYS), returned: null, fine: 0 });
    save(); render(); toast(`Loaned until ${fmtDate(isoDay(LOAN_DAYS))}.`);
  }

  function giveBack(l) {
    l.returned = isoDay(0); l.fine = +(lateDays(l) * FINE_PER_DAY).toFixed(2);
    save(); render(); toast(l.fine ? `Returned late — fine ${jd(l.fine)}.` : 'Returned on time. Thank you!');
  }

  async function addBook() {
    const v = await formModal({ title: 'Add book', submit: 'Add to catalogue', fields: [
      { name: 'title', label: 'Title', required: true, max: 120 },
      { name: 'author', label: 'Author', required: true, max: 80 },
      { name: 'genre', label: 'Subject', type: 'select', options: GENRES, half: true },
      { name: 'copies', label: 'Copies', type: 'number', min: 1, maxValue: 50, value: 1, half: true },
      { name: 'isbn', label: 'ISBN', max: 20 }] });
    if (!v) return;
    state.books.push({ id: uid(), title: v.title, author: v.author, genre: v.genre, isbn: v.isbn, copies: Math.max(1, parseInt(v.copies, 10) || 1) });
    save(); render(); toast('Book added.');
  }

  function catalogue() {
    const q = query.toLowerCase();
    const list = state.books.filter((b) => (genre === 'All' || b.genre === genre) && (!q || `${b.title} ${b.author} ${b.isbn}`.toLowerCase().includes(q)));
    const s = el('input', { class: 'input', type: 'search', placeholder: 'Search title, author or ISBN', value: query, 'aria-label': 'Search books' });
    s.addEventListener('input', (e) => { query = e.target.value; render(); const n = $('#app input[type=search]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    return [
      el('div', { class: 'toolbar' }, el('label', { class: 'search' }, icon('search'), s),
        el('div', { class: 'chips' }, ['All', ...GENRES].map((g) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(g === genre), onclick: () => { genre = g; render(); } }, g)))),
      list.length ? el('div', { class: 'grid grid-auto' }, list.map((b) => {
        const av = available(b);
        return el('article', { class: 'book card' },
          el('div', { class: `spine g${GENRES.indexOf(b.genre)}` }, el('span', { text: b.title.split(' ').slice(0, 3).join(' ') })),
          el('div', { class: 'book-body' },
            el('h3', { text: b.title }), el('p', { class: 'muted small', text: b.author }),
            el('p', { class: 'small isbn', text: `ISBN ${b.isbn || '—'}` }),
            el('div', { class: 'book-foot' },
              el('span', { class: `badge ${av ? 'ok' : 'bad'}`, text: av ? `${av} of ${b.copies} available` : 'All copies on loan' }),
              el('button', { class: 'btn btn-sm btn-primary', type: 'button', disabled: !av, onclick: () => borrow(b) }, 'Borrow'))));
      })) : el('div', { class: 'empty' }, el('b', { text: 'No books found' }), 'Try a different search or subject.')];
  }

  function loansView(returned) {
    const rows = state.loans.filter((l) => (returned ? l.returned : !l.returned)).sort((a, b) => (returned ? b.returned.localeCompare(a.returned) : a.due.localeCompare(b.due)));
    if (!rows.length) return el('div', { class: 'empty' }, el('b', { text: returned ? 'No returns yet' : 'No active loans' }), returned ? '' : 'Borrow a book from the catalogue.');
    return el('div', { class: 'card table-wrap' }, el('table', { class: 'table' },
      el('thead', {}, el('tr', {}, ['Book', 'Student', 'Borrowed', 'Due', 'Status', ''].map((h) => el('th', { text: h })))),
      el('tbody', {}, rows.map((l) => {
        const late = lateDays(l);
        const status = returned ? (l.fine ? el('span', { class: 'badge warn', text: `Late · ${jd(l.fine)}` }) : el('span', { class: 'badge ok', text: 'On time' }))
          : late ? el('span', { class: 'badge bad', text: `${late} d overdue · ${jd(late * FINE_PER_DAY)}` })
            : el('span', { class: `badge ${daysBetween(new Date(), l.due) <= 2 ? 'warn' : ''}`, text: `${daysBetween(new Date(), l.due)} d left` });
        return el('tr', {},
          el('td', { 'data-label': 'Book' }, el('b', { text: book(l.bookId)?.title || 'Removed book' })),
          el('td', { 'data-label': 'Student', text: l.student }),
          el('td', { 'data-label': 'Borrowed', text: fmtDate(l.out) }),
          el('td', { 'data-label': 'Due', text: fmtDate(returned ? l.returned : l.due) }),
          el('td', { 'data-label': 'Status' }, status),
          el('td', { class: 'actions' }, returned ? null : el('button', { class: 'btn btn-sm', type: 'button', onclick: () => giveBack(l) }, icon('check'), 'Return')));
      }))));
  }

  function render() {
    const overdue = activeLoans().filter((l) => lateDays(l) > 0);
    const fines = state.loans.reduce((s, l) => s + (l.returned ? l.fine : lateDays(l) * FINE_PER_DAY), 0);
    const tabs = [['catalogue', 'Catalogue'], ['loans', `Active loans (${activeLoans().length})`], ['history', 'Returns']];
    $('#app').replaceChildren(
      el('div', { class: 'page-head' },
        el('div', {}, el('h1', { text: 'Library desk' }), el('p', { text: `Loans run ${LOAN_DAYS} days · late returns cost ${jd(FINE_PER_DAY)} per day.` })),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: addBook }, icon('plus'), 'Add book')),
      el('div', { class: 'grid grid-4 stats' },
        el('div', { class: 'card stat' }, el('b', { text: String(state.books.reduce((s, b) => s + b.copies, 0)) }), el('span', { text: `Copies · ${state.books.length} titles` })),
        el('div', { class: 'card stat' }, el('b', { text: String(activeLoans().length) }), el('span', { text: 'On loan' })),
        el('div', { class: 'card stat' }, el('b', { class: overdue.length ? 'bad-txt' : '', text: String(overdue.length) }), el('span', { text: 'Overdue' })),
        el('div', { class: 'card stat' }, el('b', { text: jd(fines) }), el('span', { text: 'Fines (due + collected)' }))),
      el('div', { class: 'tabs', role: 'tablist' }, tabs.map(([id, label]) => el('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(id === tab), onclick: () => { tab = id; render(); } }, label))),
      ...(tab === 'catalogue' ? catalogue() : [loansView(tab === 'history')]));
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#reset-demo').addEventListener('click', async () => {
      if (!await confirmModal('Reset demo data?', 'Books and loans in this app will be replaced with the sample data.', 'Reset')) return;
      state = seed(); save(); render(); toast('Demo data restored.');
    });
    render();
  });
})();
