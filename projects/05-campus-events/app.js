/* Campus Events — events board with categories, RSVP, capacity and countdowns */
(() => {
  'use strict';
  const { store, el, $, uid, icon, toast, formModal, confirmModal, fmtDate, isoDay } = Kit;
  const db = store('campus-events');
  const CATS = ['Workshop', 'Tech talk', 'Hackathon', 'Career', 'Sports', 'Culture'];
  const seed = () => ({ events: [
    { id: uid(), title: 'Flutter Workshop: Your First App', cat: 'Workshop', date: isoDay(3), time: '11:00', place: 'IT Building · Lab 204', capacity: 30, going: 27, mine: false, desc: 'Hands-on session: build and run a Flutter app on Android and the web in two hours.' },
    { id: uid(), title: 'Cybersecurity Career Panel', cat: 'Career', date: isoDay(6), time: '13:00', place: 'Main Auditorium', capacity: 200, going: 143, mine: true, desc: 'Security engineers from regional companies talk about roles, certifications and internships.' },
    { id: uid(), title: 'ZUJ Hackathon 2026', cat: 'Hackathon', date: isoDay(14), time: '09:00', place: 'Innovation Hub', capacity: 80, going: 80, mine: false, desc: '24-hour hackathon on smart-campus solutions. Teams of 3–4. Prizes for the top three projects.' },
    { id: uid(), title: 'Tech Talk: Postgres Row Level Security', cat: 'Tech talk', date: isoDay(1), time: '12:30', place: 'Room B-110', capacity: 60, going: 18, mine: false, desc: 'How to lock down a database so each user only reaches their own rows.' },
    { id: uid(), title: 'Inter-Faculty Football Final', cat: 'Sports', date: isoDay(9), time: '16:00', place: 'University Stadium', capacity: 500, going: 312, mine: false, desc: 'IT vs. Engineering — the final match of the season.' },
    { id: uid(), title: 'Arabic Calligraphy Evening', cat: 'Culture', date: isoDay(-4), time: '18:00', place: 'Student Center', capacity: 40, going: 40, mine: true, desc: 'An evening with local calligraphers and a live demo.' }
  ] });

  let state = db.get('state', null) || seed();
  let cat = 'All', when = 'upcoming', query = '';
  const save = () => db.set('state', state);
  const at = (e) => new Date(`${e.date}T${e.time}`);

  function countdown(e) {
    const ms = at(e) - Date.now();
    if (ms <= 0) return 'Finished';
    const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000);
    return d ? `Starts in ${d} d ${h} h` : `Starts in ${h} h ${Math.floor((ms % 3600000) / 60000)} min`;
  }

  function rsvp(e) {
    if (e.mine) { e.mine = false; e.going -= 1; toast('RSVP cancelled.'); }
    else if (e.going >= e.capacity) { toast('This event is full.', 'error'); return; }
    else { e.mine = true; e.going += 1; toast(`You're going to “${e.title}”.`); }
    save(); render();
  }

  async function create() {
    const v = await formModal({ title: 'Create event', submit: 'Publish event', values: { date: isoDay(7), time: '12:00', capacity: 50 }, fields: [
      { name: 'title', label: 'Title', required: true, max: 90 },
      { name: 'cat', label: 'Category', type: 'select', options: CATS, half: true },
      { name: 'capacity', label: 'Seats', type: 'number', min: 1, maxValue: 5000, half: true },
      { name: 'date', label: 'Date', type: 'date', required: true, half: true },
      { name: 'time', label: 'Time', type: 'time', required: true, half: true },
      { name: 'place', label: 'Location', required: true, max: 80 },
      { name: 'desc', label: 'Description', type: 'textarea', max: 400 }] });
    if (!v) return;
    state.events.push({ id: uid(), ...v, capacity: Math.max(1, parseInt(v.capacity, 10) || 1), going: 0, mine: false });
    save(); render(); toast('Event published.');
  }

  function card(e) {
    const past = at(e) < new Date();
    const full = e.going >= e.capacity;
    const pct = Math.min(100, Math.round((e.going / e.capacity) * 100));
    const d = new Date(e.date);
    return el('article', { class: `event card${past ? ' past' : ''}` },
      el('div', { class: 'ev-date' }, el('b', { text: String(d.getDate()) }), el('span', { text: d.toLocaleDateString('en-GB', { month: 'short' }) })),
      el('div', { class: 'ev-body' },
        el('div', { class: 'ev-tags' }, el('span', { class: `badge c${CATS.indexOf(e.cat)}`, text: e.cat }),
          e.mine ? el('span', { class: 'badge ok', text: past ? 'Attended' : 'Going' }) : null,
          !past && full && !e.mine ? el('span', { class: 'badge bad', text: 'Full' }) : null),
        el('h3', { text: e.title }),
        el('p', { class: 'muted small', text: `${fmtDate(e.date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${e.time} · ${e.place}` }),
        e.desc ? el('p', { class: 'desc', text: e.desc }) : null,
        el('div', { class: 'cap' }, el('div', { class: 'progress' }, Object.assign(el('span'), { style: `width:${pct}%` })), el('span', { class: 'small muted', text: `${e.going} / ${e.capacity} seats` })),
        el('div', { class: 'ev-foot' },
          el('span', { class: 'small countdown' }, icon('clock'), countdown(e)),
          past ? null : el('button', { class: `btn btn-sm ${e.mine ? '' : 'btn-primary'}`, type: 'button', disabled: full && !e.mine, onclick: () => rsvp(e) }, e.mine ? 'Cancel RSVP' : full ? 'Full' : 'RSVP'))));
  }

  function render() {
    const now = new Date();
    const q = query.toLowerCase();
    const list = state.events
      .filter((e) => (when === 'mine' ? e.mine : when === 'past' ? at(e) < now : at(e) >= now))
      .filter((e) => (cat === 'All' || e.cat === cat) && (!q || `${e.title} ${e.place} ${e.desc}`.toLowerCase().includes(q)))
      .sort((a, b) => (when === 'past' ? at(b) - at(a) : at(a) - at(b)));
    const s = el('input', { class: 'input', type: 'search', placeholder: 'Search events', value: query, 'aria-label': 'Search events' });
    s.addEventListener('input', (ev) => { query = ev.target.value; render(); const n = $('#app input[type=search]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    const next = state.events.filter((e) => e.mine && at(e) >= now).sort((a, b) => at(a) - at(b))[0];

    $('#app').replaceChildren(
      el('div', { class: 'page-head' },
        el('div', {}, el('h1', { text: 'Campus events' }), el('p', { text: next ? `Your next event: ${next.title} — ${countdown(next).toLowerCase()}.` : 'Find something worth going to this week.' })),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: create }, icon('plus'), 'Create event')),
      el('div', { class: 'toolbar' },
        el('div', { class: 'seg', role: 'group', 'aria-label': 'When' }, [['upcoming', 'Upcoming'], ['mine', 'My RSVPs'], ['past', 'Past']].map(([id, label]) =>
          el('button', { class: 'chip', type: 'button', 'aria-pressed': String(id === when), onclick: () => { when = id; render(); } }, label))),
        el('label', { class: 'search' }, icon('search'), s)),
      el('div', { class: 'chips cats' }, ['All', ...CATS].map((c) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(c === cat), onclick: () => { cat = c; render(); } }, c))),
      list.length ? el('div', { class: 'events' }, list.map(card)) : el('div', { class: 'empty' }, el('b', { text: 'No events here' }), when === 'mine' ? 'RSVP to an event to see it here.' : 'Try another filter.'));
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#reset-demo').addEventListener('click', async () => {
      if (!await confirmModal('Reset demo data?', 'Events and RSVPs in this app will be replaced with the sample data.', 'Reset')) return;
      state = seed(); save(); render(); toast('Demo data restored.');
    });
    render();
    setInterval(() => { if (!document.querySelector('dialog[open]') && document.activeElement?.type !== 'search') render(); }, 60000);
  });
})();
