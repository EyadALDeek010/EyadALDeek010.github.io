/* GPA Calculator — semesters, cumulative GPA, standing and a target-GPA planner (4.0 scale) */
(() => {
  'use strict';
  const { store, el, $, uid, icon, toast, confirmModal } = Kit;
  const db = store('gpa-calculator');
  const GRADES = { 'A': 4.0, 'A-': 3.75, 'B+': 3.5, 'B': 3.0, 'B-': 2.75, 'C+': 2.5, 'C': 2.0, 'C-': 1.75, 'D+': 1.5, 'D': 1.0, 'F': 0 };
  const seed = () => ({
    target: 3.5, remaining: 30,
    semesters: [
      { id: uid(), name: 'First semester 2025/2026', courses: [
        { id: uid(), name: 'Programming I', credits: 3, grade: 'A' }, { id: uid(), name: 'Calculus I', credits: 3, grade: 'B+' },
        { id: uid(), name: 'Discrete Mathematics', credits: 3, grade: 'A-' }, { id: uid(), name: 'English Skills', credits: 3, grade: 'B' }] },
      { id: uid(), name: 'Second semester 2025/2026', courses: [
        { id: uid(), name: 'Data Structures', credits: 3, grade: 'A-' }, { id: uid(), name: 'Database Systems', credits: 3, grade: 'A' },
        { id: uid(), name: 'Web Development', credits: 3, grade: 'A' }, { id: uid(), name: 'Statistics', credits: 3, grade: 'C+' }] }
    ]
  });

  let state = db.get('state', null) || seed();
  const save = () => db.set('state', state);
  const calc = (courses) => {
    const valid = courses.filter((c) => c.credits > 0 && c.grade in GRADES);
    const credits = valid.reduce((s, c) => s + Number(c.credits), 0);
    const points = valid.reduce((s, c) => s + Number(c.credits) * GRADES[c.grade], 0);
    return { credits, points, gpa: credits ? points / credits : 0 };
  };
  const standing = (g) => (g >= 3.65 ? ['Excellent', 'ok'] : g >= 3.0 ? ['Very good', 'ok'] : g >= 2.5 ? ['Good', 'accent'] : g >= 2.0 ? ['Satisfactory', 'warn'] : ['Academic warning', 'bad']);
  const f2 = (n) => n.toFixed(2);

  function courseRow(sem, c) {
    const name = el('input', { class: 'input', value: c.name, maxlength: 60, 'aria-label': 'Course name', placeholder: 'Course name' });
    const cr = el('input', { class: 'input num', type: 'number', min: 0, max: 6, value: c.credits, 'aria-label': 'Credit hours' });
    const gr = el('select', { class: 'select', 'aria-label': 'Grade' }, Object.keys(GRADES).map((g) => el('option', { value: g, text: `${g}  (${GRADES[g].toFixed(2)})` })));
    gr.value = c.grade;
    name.addEventListener('change', () => { c.name = name.value.trim(); save(); });
    cr.addEventListener('change', () => { c.credits = Math.max(0, Math.min(6, parseInt(cr.value, 10) || 0)); save(); render(); });
    gr.addEventListener('change', () => { c.grade = gr.value; save(); render(); });
    return el('div', { class: 'crow' }, name, cr, gr,
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': `Remove ${c.name || 'course'}`, onclick: () => { sem.courses = sem.courses.filter((x) => x !== c); save(); render(); } }, icon('x')));
  }

  function semesterCard(sem) {
    const r = calc(sem.courses);
    const title = el('input', { class: 'sem-title', value: sem.name, maxlength: 60, 'aria-label': 'Semester name' });
    title.addEventListener('change', () => { sem.name = title.value.trim() || 'Semester'; save(); });
    return el('section', { class: 'card sem' },
      el('div', { class: 'sem-head' }, title,
        el('div', { class: 'sem-gpa' }, el('b', { text: f2(r.gpa) }), el('span', { text: `${r.credits} cr` })),
        el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Delete semester', onclick: async () => {
          if (!await confirmModal('Delete semester?', `“${sem.name}” and its courses will be removed.`)) return;
          state.semesters = state.semesters.filter((s) => s !== sem); save(); render();
        } }, icon('trash'))),
      el('div', { class: 'crow head' }, el('span', { text: 'Course' }), el('span', { text: 'Credits' }), el('span', { text: 'Grade' }), el('span')),
      sem.courses.map((c) => courseRow(sem, c)),
      el('button', { class: 'btn btn-sm btn-ghost add', type: 'button', onclick: () => { sem.courses.push({ id: uid(), name: '', credits: 3, grade: 'B' }); save(); render(); } }, icon('plus'), 'Add course'));
  }

  function planner(cum) {
    const t = el('input', { class: 'input', type: 'number', min: 0, max: 4, step: 0.05, value: state.target, 'aria-label': 'Target GPA' });
    const rem = el('input', { class: 'input', type: 'number', min: 1, max: 200, value: state.remaining, 'aria-label': 'Remaining credit hours' });
    t.addEventListener('change', () => { state.target = Math.max(0, Math.min(4, parseFloat(t.value) || 0)); save(); render(); });
    rem.addEventListener('change', () => { state.remaining = Math.max(1, parseInt(rem.value, 10) || 1); save(); render(); });
    const need = (state.target * (cum.credits + state.remaining) - cum.points) / state.remaining;
    let msg, cls;
    if (need > 4) { msg = `Not reachable: you would need ${f2(need)} — above the 4.00 maximum. Try more credits or a lower target.`; cls = 'bad'; }
    else if (need <= 0) { msg = 'Already secured — even all F grades keep you at or above this target.'; cls = 'ok'; }
    else {
      const letter = Object.entries(GRADES).filter(([, v]) => v >= need).sort((a, b) => a[1] - b[1])[0][0];
      msg = `You need an average of ${f2(need)} (about ${letter}) over your remaining ${state.remaining} credit hours.`; cls = need > 3.5 ? 'warn' : 'ok';
    }
    return el('section', { class: 'card card-pad planner' },
      el('h2', { text: 'Target GPA planner' }),
      el('div', { class: 'row' },
        el('div', { class: 'field' }, el('label', { text: 'Target cumulative GPA' }), t),
        el('div', { class: 'field' }, el('label', { text: 'Remaining credit hours' }), rem)),
      el('p', { class: `result badge ${cls}`, text: msg }));
  }

  function render() {
    const all = state.semesters.flatMap((s) => s.courses);
    const cum = calc(all);
    const [label, cls] = standing(cum.gpa);
    $('#app').replaceChildren(
      el('div', { class: 'page-head' },
        el('div', {}, el('h1', { text: 'GPA calculator' }), el('p', { text: 'Standard 4.0 scale · grades update your GPA instantly.' })),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { state.semesters.push({ id: uid(), name: `Semester ${state.semesters.length + 1}`, courses: [{ id: uid(), name: '', credits: 3, grade: 'B' }] }); save(); render(); } }, icon('plus'), 'Add semester')),
      el('div', { class: 'grid grid-4 stats' },
        el('div', { class: 'card stat big' }, el('b', { text: f2(cum.gpa) }), el('span', { text: 'Cumulative GPA' })),
        el('div', { class: 'card stat' }, el('b', {}, el('span', { class: `badge ${cls} standing`, text: label })), el('span', { text: 'Academic standing' })),
        el('div', { class: 'card stat' }, el('b', { text: String(cum.credits) }), el('span', { text: 'Credit hours completed' })),
        el('div', { class: 'card stat' }, el('b', { text: f2(cum.points) }), el('span', { text: 'Quality points' }))),
      el('div', { class: 'layout' },
        el('div', { class: 'sems' }, state.semesters.length ? state.semesters.map(semesterCard) : el('div', { class: 'empty' }, el('b', { text: 'No semesters yet' }), 'Add a semester to start.')),
        el('aside', { class: 'side' }, planner(cum),
          el('section', { class: 'card card-pad scale' }, el('h2', { text: 'Grade scale' }),
            el('div', { class: 'scale-grid' }, Object.entries(GRADES).map(([g, v]) => el('div', {}, el('b', { text: g }), el('span', { text: v.toFixed(2) }))))))));
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#reset-demo').addEventListener('click', async () => {
      if (!await confirmModal('Reset demo data?', 'Your semesters in this app will be replaced with the sample data.', 'Reset')) return;
      state = seed(); save(); render(); toast('Demo data restored.');
    });
    render();
  });
})();
