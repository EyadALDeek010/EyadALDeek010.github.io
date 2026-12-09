/* Course Hub — course registration with timetable, clash detection and credit limit */
(() => {
  'use strict';
  const { store, el, $, icon, toast, confirmModal } = Kit;
  const db = store('course-hub');
  const MAX_CREDITS = 18;
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
  const START_H = 8, END_H = 17;

  const CATALOG = [
    { code: 'CS 101', name: 'Introduction to Programming', dept: 'Computer Science', credits: 3, instructor: 'Dr. Lina Haddad', days: ['Sun', 'Tue', 'Thu'], start: '08:00', end: '09:00' },
    { code: 'CS 211', name: 'Data Structures', dept: 'Computer Science', credits: 3, instructor: 'Dr. Omar Khalil', days: ['Mon', 'Wed'], start: '09:30', end: '11:00' },
    { code: 'CS 232', name: 'Database Systems', dept: 'Computer Science', credits: 3, instructor: 'Dr. Rana Saleh', days: ['Sun', 'Tue', 'Thu'], start: '10:00', end: '11:00' },
    { code: 'CS 341', name: 'Web Application Development', dept: 'Computer Science', credits: 3, instructor: 'Dr. Ahmad Nasser', days: ['Mon', 'Wed'], start: '11:00', end: '12:30' },
    { code: 'CS 352', name: 'Mobile Development with Flutter', dept: 'Computer Science', credits: 3, instructor: 'Dr. Sara Odeh', days: ['Sun', 'Tue', 'Thu'], start: '12:00', end: '13:00' },
    { code: 'CS 361', name: 'Operating Systems', dept: 'Computer Science', credits: 3, instructor: 'Dr. Khaled Amr', days: ['Mon', 'Wed'], start: '13:00', end: '14:30' },
    { code: 'CY 301', name: 'Network Security', dept: 'Cybersecurity', credits: 3, instructor: 'Dr. Hala Mansour', days: ['Sun', 'Tue', 'Thu'], start: '09:00', end: '10:00' },
    { code: 'CY 320', name: 'Ethical Hacking Lab', dept: 'Cybersecurity', credits: 1, instructor: 'Eng. Yousef Rami', days: ['Wed'], start: '14:30', end: '16:30' },
    { code: 'SE 310', name: 'Software Engineering', dept: 'Software Engineering', credits: 3, instructor: 'Dr. Noor Fares', days: ['Sun', 'Tue', 'Thu'], start: '13:00', end: '14:00' },
    { code: 'SE 330', name: 'UI / UX Design', dept: 'Software Engineering', credits: 3, instructor: 'Dr. Dana Qasem', days: ['Mon', 'Wed'], start: '08:00', end: '09:30' },
    { code: 'MA 201', name: 'Discrete Mathematics', dept: 'Mathematics', credits: 3, instructor: 'Dr. Ziad Hamdan', days: ['Sun', 'Tue', 'Thu'], start: '10:00', end: '11:00' },
    { code: 'MA 231', name: 'Probability & Statistics', dept: 'Mathematics', credits: 3, instructor: 'Dr. Reem Taha', days: ['Mon', 'Wed'], start: '14:30', end: '16:00' }
  ];
  const SEED = { selected: ['CS 211', 'CS 232', 'CS 352'] };

  let state = db.get('state', null) || structuredClone(SEED);
  let query = '', dept = 'All';
  const save = () => db.set('state', state);
  const byCode = (c) => CATALOG.find((x) => x.code === c);
  const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const credits = () => state.selected.reduce((s, c) => s + byCode(c).credits, 0);

  function clashWith(course) {
    return state.selected.map(byCode).find((o) => o.code !== course.code &&
      o.days.some((d) => course.days.includes(d)) &&
      mins(course.start) < mins(o.end) && mins(o.start) < mins(course.end));
  }

  function toggle(course) {
    if (state.selected.includes(course.code)) {
      state.selected = state.selected.filter((c) => c !== course.code);
      save(); render(); toast(`Dropped ${course.code}.`); return;
    }
    const clash = clashWith(course);
    if (clash) return toast(`Time clash with ${clash.code} (${clash.days.join('/')} ${clash.start}–${clash.end}).`, 'error');
    if (credits() + course.credits > MAX_CREDITS) return toast(`That would exceed the ${MAX_CREDITS} credit-hour limit.`, 'error');
    state.selected.push(course.code); save(); render(); toast(`Registered ${course.code} — ${course.name}.`);
  }

  function catalogCard(c) {
    const taken = state.selected.includes(c.code);
    const clash = !taken && clashWith(c);
    return el('article', { class: `course card${taken ? ' is-taken' : ''}` },
      el('div', { class: 'course-top' },
        el('span', { class: 'code', text: c.code }),
        el('span', { class: 'badge', text: `${c.credits} cr` })),
      el('h3', { text: c.name }),
      el('p', { class: 'muted small', text: `${c.instructor} · ${c.days.join(' / ')} · ${c.start}–${c.end}` }),
      el('div', { class: 'course-foot' },
        taken ? el('span', { class: 'badge ok', text: 'Registered' }) : clash ? el('span', { class: 'badge warn', text: `Clashes with ${clash.code}` }) : el('span', { class: 'badge', text: c.dept }),
        el('button', { class: `btn btn-sm ${taken ? '' : 'btn-primary'}`, type: 'button', onclick: () => toggle(c), 'aria-label': `${taken ? 'Drop' : 'Add'} ${c.code}` }, taken ? 'Drop' : 'Add')));
  }

  function timetable() {
    const rows = (END_H - START_H) * 2; // 30-minute rows
    const grid = el('div', { class: 'tt', role: 'grid', 'aria-label': 'Weekly timetable' });
    grid.style.gridTemplateRows = `36px repeat(${rows}, 26px)`;
    grid.append(el('div', { class: 'tt-corner' }));
    DAYS.forEach((d, i) => { const h = el('div', { class: 'tt-day', text: d }); h.style.gridColumn = String(i + 2); grid.append(h); });
    for (let r = 0; r < rows; r += 2) {
      const t = el('div', { class: 'tt-time', text: `${String(START_H + r / 2).padStart(2, '0')}:00` });
      t.style.gridRow = `${r + 2} / span 2`; grid.append(t);
      DAYS.forEach((_, i) => { const c = el('div', { class: 'tt-cell' }); c.style.gridRow = `${r + 2} / span 2`; c.style.gridColumn = String(i + 2); grid.append(c); });
    }
    state.selected.map(byCode).forEach((c, idx) => {
      c.days.forEach((d) => {
        const b = el('div', { class: `tt-block c${idx % 6}`, title: `${c.code} ${c.name}` }, el('b', { text: c.code }), el('span', { text: `${c.start}–${c.end}` }));
        b.style.gridColumn = String(DAYS.indexOf(d) + 2);
        b.style.gridRow = `${(mins(c.start) - START_H * 60) / 30 + 2} / ${(mins(c.end) - START_H * 60) / 30 + 2}`;
        grid.append(b);
      });
    });
    return el('div', { class: 'tt-wrap' }, grid);
  }

  function render() {
    const app = $('#app');
    const cr = credits();
    const depts = ['All', ...new Set(CATALOG.map((c) => c.dept))];
    const q = query.toLowerCase();
    const list = CATALOG.filter((c) => (dept === 'All' || c.dept === dept) && (!q || `${c.code} ${c.name} ${c.instructor}`.toLowerCase().includes(q)));
    const searchInput = el('input', { class: 'input', type: 'search', placeholder: 'Search code, course or instructor', value: query, 'aria-label': 'Search courses' });
    searchInput.addEventListener('input', (e) => { query = e.target.value; render(); const s = $('#app input[type=search]'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); });

    app.replaceChildren(
      el('div', { class: 'page-head' },
        el('div', {}, el('h1', { text: 'Course registration' }), el('p', { text: 'Second semester 2026/2027 · pick courses and build your weekly timetable.' }))),
      el('div', { class: 'grid grid-3 stats' },
        el('div', { class: 'card stat' }, el('b', { text: String(state.selected.length) }), el('span', { text: 'Registered courses' })),
        el('div', { class: 'card stat' }, el('b', { text: `${cr} / ${MAX_CREDITS}` }), el('span', { text: 'Credit hours' }), el('div', { class: 'progress' }, Object.assign(el('span'), { style: `width:${(cr / MAX_CREDITS) * 100}%` }))),
        el('div', { class: 'card stat' }, el('b', { text: String(CATALOG.length - state.selected.length) }), el('span', { text: 'Courses available' }))),
      el('div', { class: 'layout' },
        el('section', { 'aria-labelledby': 'cat-h' },
          el('h2', { id: 'cat-h', text: 'Catalogue' }),
          el('div', { class: 'toolbar' },
            el('label', { class: 'search' }, icon('search'), searchInput),
            el('div', { class: 'chips', role: 'group', 'aria-label': 'Department' }, depts.map((d) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(d === dept), onclick: () => { dept = d; render(); } }, d)))),
          list.length ? el('div', { class: 'grid grid-auto' }, list.map(catalogCard)) : el('div', { class: 'empty' }, el('b', { text: 'No courses match' }), 'Try another search or department.')),
        el('section', { class: 'side', 'aria-labelledby': 'tt-h' },
          el('h2', { id: 'tt-h', text: 'My timetable' }),
          state.selected.length ? timetable() : el('div', { class: 'empty' }, el('b', { text: 'No courses yet' }), 'Add courses from the catalogue.'),
          state.selected.length ? el('div', { class: 'card list mine' }, state.selected.map(byCode).map((c) =>
            el('div', { class: 'mine-row' }, el('div', {}, el('b', { text: `${c.code} · ${c.name}` }), el('div', { class: 'muted small', text: `${c.days.join('/')} ${c.start}–${c.end} · ${c.credits} cr` })),
              el('button', { class: 'icon-btn', type: 'button', 'aria-label': `Drop ${c.code}`, onclick: () => toggle(c) }, icon('x'))))) : null)));
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#reset-demo').addEventListener('click', async () => {
      if (!await confirmModal('Reset demo data?', 'Your registration in this app will be replaced with the sample selection.', 'Reset')) return;
      state = structuredClone(SEED); save(); render(); toast('Demo data restored.');
    });
    render();
  });
})();
