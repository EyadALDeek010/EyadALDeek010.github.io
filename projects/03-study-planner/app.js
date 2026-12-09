/* Study Planner — Kanban board with deadlines, priorities and per-course progress */
(() => {
  'use strict';
  const { store, el, $, uid, icon, toast, formModal, confirmModal, fmtDate, daysBetween, isoDay } = Kit;
  const db = store('study-planner');
  const COLS = [{ id: 'todo', name: 'To do' }, { id: 'doing', name: 'In progress' }, { id: 'done', name: 'Done' }];
  const PRIOS = { high: 'High', medium: 'Medium', low: 'Low' };
  const COURSES = ['Web Development', 'Databases', 'Flutter', 'Network Security', 'Graduation Project'];
  const seed = () => ({ tasks: [
    { id: uid(), title: 'Build REST API for the forum', course: 'Web Development', prio: 'high', due: isoDay(2), col: 'doing' },
    { id: uid(), title: 'Normalize the library schema to 3NF', course: 'Databases', prio: 'medium', due: isoDay(5), col: 'todo' },
    { id: uid(), title: 'Flutter: state management with Provider', course: 'Flutter', prio: 'high', due: isoDay(-1), col: 'todo' },
    { id: uid(), title: 'Lab 4 — Wireshark packet analysis', course: 'Network Security', prio: 'medium', due: isoDay(1), col: 'todo' },
    { id: uid(), title: 'Write chapter 2 (literature review)', course: 'Graduation Project', prio: 'low', due: isoDay(12), col: 'todo' },
    { id: uid(), title: 'ER diagram for the project database', course: 'Databases', prio: 'medium', due: isoDay(-3), col: 'done' },
    { id: uid(), title: 'Flutter: login screen UI', course: 'Flutter', prio: 'medium', due: isoDay(-2), col: 'done' }
  ] });

  let state = db.get('state', null) || seed();
  let filter = 'All';
  const save = () => db.set('state', state);

  function dueInfo(t) {
    if (t.col === 'done') return { cls: 'ok', text: 'Completed' };
    const d = daysBetween(new Date(), t.due);
    if (d < 0) return { cls: 'bad', text: `Overdue by ${-d} d` };
    if (d === 0) return { cls: 'warn', text: 'Due today' };
    if (d <= 2) return { cls: 'warn', text: `Due in ${d} d` };
    return { cls: '', text: `Due ${fmtDate(t.due, { day: 'numeric', month: 'short' })}` };
  }

  function move(t, dir) {
    const i = COLS.findIndex((c) => c.id === t.col) + dir;
    if (i < 0 || i >= COLS.length) return;
    t.col = COLS[i].id; save(); render();
    if (t.col === 'done') toast(`Nice work — “${t.title}” is done.`);
  }

  async function edit(t) {
    const v = await formModal({
      title: t ? 'Edit task' : 'New task', submit: t ? 'Save' : 'Add task', values: t || { due: isoDay(3), prio: 'medium' },
      fields: [
        { name: 'title', label: 'Task', required: true, max: 120 },
        { name: 'course', label: 'Course', type: 'select', options: COURSES, half: true },
        { name: 'prio', label: 'Priority', type: 'select', options: Object.entries(PRIOS).map(([value, label]) => ({ value, label })), half: true },
        { name: 'due', label: 'Due date', type: 'date', required: true }
      ]
    });
    if (!v) return;
    if (t) Object.assign(t, v); else state.tasks.push({ id: uid(), col: 'todo', ...v });
    save(); render(); toast(t ? 'Task updated.' : 'Task added.');
  }

  function card(t) {
    const info = dueInfo(t);
    const ci = COLS.findIndex((c) => c.id === t.col);
    const node = el('article', { class: `task prio-${t.prio}`, draggable: 'true', 'data-id': t.id },
      el('div', { class: 'task-top' }, el('span', { class: 'badge', text: t.course }), el('span', { class: `prio p-${t.prio}`, text: PRIOS[t.prio] })),
      el('h3', { text: t.title }),
      el('div', { class: 'task-foot' },
        el('span', { class: `badge ${info.cls}` }, icon('clock'), info.text),
        el('div', { class: 'task-actions' },
          el('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Move left', disabled: ci === 0, onclick: () => move(t, -1) }, icon('back')),
          el('button', { class: 'icon-btn sm flip', type: 'button', 'aria-label': 'Move right', disabled: ci === COLS.length - 1, onclick: () => move(t, 1) }, icon('back')),
          el('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Edit task', onclick: () => edit(t) }, icon('edit')),
          el('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Delete task', onclick: async () => {
            if (!await confirmModal('Delete task?', `“${t.title}” will be removed.`)) return;
            state.tasks = state.tasks.filter((x) => x !== t); save(); render(); toast('Task deleted.');
          } }, icon('trash')))));
    node.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', t.id); node.classList.add('dragging'); });
    node.addEventListener('dragend', () => node.classList.remove('dragging'));
    return node;
  }

  function column(c, tasks) {
    const body = el('div', { class: 'col-body' }, tasks.length ? tasks.map(card) : el('p', { class: 'col-empty', text: 'Drop tasks here' }));
    const col = el('section', { class: `col col-${c.id}`, 'aria-label': c.name },
      el('div', { class: 'col-head' }, el('h2', { text: c.name }), el('span', { class: 'badge', text: String(tasks.length) })), body);
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', () => col.classList.remove('over'));
    col.addEventListener('drop', (e) => {
      e.preventDefault(); col.classList.remove('over');
      const t = state.tasks.find((x) => x.id === e.dataTransfer.getData('text/plain'));
      if (t && t.col !== c.id) { t.col = c.id; save(); render(); if (c.id === 'done') toast(`Nice work — “${t.title}” is done.`); }
    });
    return col;
  }

  function render() {
    const tasks = state.tasks.filter((t) => filter === 'All' || t.course === filter)
      .sort((a, b) => a.due.localeCompare(b.due) || ['high', 'medium', 'low'].indexOf(a.prio) - ['high', 'medium', 'low'].indexOf(b.prio));
    const overdue = state.tasks.filter((t) => t.col !== 'done' && daysBetween(new Date(), t.due) < 0).length;
    const doneAll = state.tasks.filter((t) => t.col === 'done').length;
    const progress = COURSES.map((c) => { const ts = state.tasks.filter((t) => t.course === c); return { c, n: ts.length, d: ts.filter((t) => t.col === 'done').length }; }).filter((x) => x.n);

    $('#app').replaceChildren(
      el('div', { class: 'page-head' },
        el('div', {}, el('h1', { text: 'Study board' }), el('p', { text: 'Plan coursework, track deadlines and keep momentum.' })),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => edit(null) }, icon('plus'), 'New task')),
      el('div', { class: 'grid grid-4 stats' },
        el('div', { class: 'card stat' }, el('b', { text: String(state.tasks.length) }), el('span', { text: 'Total tasks' })),
        el('div', { class: 'card stat' }, el('b', { text: String(state.tasks.filter((t) => t.col === 'doing').length) }), el('span', { text: 'In progress' })),
        el('div', { class: 'card stat' }, el('b', { class: overdue ? 'bad-txt' : '', text: String(overdue) }), el('span', { text: 'Overdue' })),
        el('div', { class: 'card stat' }, el('b', { text: `${state.tasks.length ? Math.round((doneAll / state.tasks.length) * 100) : 0}%` }), el('span', { text: 'Completed' }))),
      el('div', { class: 'toolbar' }, el('div', { class: 'chips', role: 'group', 'aria-label': 'Filter by course' },
        ['All', ...COURSES].map((c) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(c === filter), onclick: () => { filter = c; render(); } }, c)))),
      el('div', { class: 'board' }, COLS.map((c) => column(c, tasks.filter((t) => t.col === c.id)))),
      el('section', { class: 'card card-pad progress-card' }, el('h2', { text: 'Progress by course' }),
        progress.map((p) => el('div', { class: 'prow' },
          el('div', { class: 'prow-top' }, el('b', { text: p.c }), el('span', { class: 'muted small', text: `${p.d} of ${p.n} done` })),
          el('div', { class: 'progress' }, Object.assign(el('span'), { style: `width:${(p.d / p.n) * 100}%` }))))));
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#reset-demo').addEventListener('click', async () => {
      if (!await confirmModal('Reset demo data?', 'Your tasks in this app will be replaced with the sample board.', 'Reset')) return;
      state = seed(); save(); render(); toast('Demo data restored.');
    });
    render();
  });
})();
