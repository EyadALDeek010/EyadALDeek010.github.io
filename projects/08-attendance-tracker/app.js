/* Attendance Tracker — lectures, roll call and the 15% absence rule */
(() => {
  'use strict';
  const { store, el, $, uid, icon, toast, formModal, confirmModal, fmtDate, isoDay } = Kit;
  const db = store('attendance-tracker');
  const WARN = 0.10, DENY = 0.15;
  const MARK = { p: 'Present', l: 'Late', a: 'Absent' };
  const NAMES = ['Ahmad Saleh', 'Lina Haddad', 'Omar Khalil', 'Sara Odeh', 'Yousef Rami', 'Noor Fares', 'Dana Qasem', 'Khaled Amr', 'Rana Saleh', 'Ziad Hamdan', 'Hala Mansour', 'Reem Taha'];
  const seed = () => {
    const students = NAMES.map((n, i) => ({ id: uid(), name: n, sid: String(20230100 + i * 7) }));
    const make = (title, code, total, pattern) => {
      const lectures = [];
      for (let i = 0; i < 8; i++) {
        const marks = {};
        students.forEach((s, si) => { const r = pattern(si, i); marks[s.id] = r; });
        lectures.push({ id: uid(), date: isoDay(-(8 - i) * 3), topic: `Lecture ${i + 1}`, marks });
      }
      return { id: uid(), code, title, total, students: students.map((s) => s.id), lectures };
    };
    return {
      students,
      courses: [
        make('Web Application Development', 'CS 341', 32, (s, i) => (s === 4 && (i % 2 === 0 || i === 7) ? 'a' : s === 7 && i > 3 ? 'a' : s === 2 && i === 3 ? 'l' : 'p')),
        make('Mobile Development with Flutter', 'CS 352', 30, (s, i) => (s === 9 && i < 4 ? 'a' : s === 1 && i === 6 ? 'l' : 'p'))
      ]
    };
  };

  let state = db.get('state', null) || seed();
  let courseId = state.courses[0]?.id, taking = null;
  const save = () => db.set('state', state);
  const course = () => state.courses.find((c) => c.id === courseId);
  const student = (id) => state.students.find((s) => s.id === id);

  function stats(c, sid) {
    const marks = c.lectures.map((l) => l.marks[sid]).filter(Boolean);
    const absent = marks.filter((m) => m === 'a').length, late = marks.filter((m) => m === 'l').length;
    const pct = absent / c.total; // absence share of all scheduled lectures
    return { absent, late, attended: marks.length - absent, pct, level: pct >= DENY ? 'bad' : pct >= WARN ? 'warn' : 'ok' };
  }

  async function newLecture() {
    const c = course();
    const v = await formModal({ title: `New lecture — ${c.code}`, submit: 'Take attendance', values: { date: isoDay(0), topic: `Lecture ${c.lectures.length + 1}` }, fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, half: true }, { name: 'topic', label: 'Topic', required: true, max: 80, half: true }] });
    if (!v) return;
    const marks = {}; c.students.forEach((s) => { marks[s] = 'p'; });
    taking = { id: uid(), date: v.date, topic: v.topic, marks };
    render();
  }

  function rollCall() {
    const c = course();
    const setAll = (m) => { Object.keys(taking.marks).forEach((k) => { taking.marks[k] = m; }); render(); };
    return el('section', { class: 'card roll' },
      el('div', { class: 'roll-head' }, el('div', {}, el('h2', { text: `Roll call · ${taking.topic}` }), el('p', { class: 'muted small', text: `${c.code} · ${fmtDate(taking.date, { weekday: 'long', day: 'numeric', month: 'long' })}` })),
        el('div', { class: 'chips' }, el('button', { class: 'chip', type: 'button', onclick: () => setAll('p') }, 'All present'), el('button', { class: 'chip', type: 'button', onclick: () => setAll('a') }, 'All absent'))),
      el('div', { class: 'list' }, c.students.map((sid) => {
        const s = student(sid);
        return el('div', { class: 'roll-row' }, el('div', {}, el('b', { text: s.name }), el('span', { class: 'muted small', text: ` · ${s.sid}` })),
          el('div', { class: 'seg3', role: 'radiogroup', 'aria-label': `Attendance for ${s.name}` }, Object.entries(MARK).map(([k, label]) =>
            el('button', { class: `m-${k}`, type: 'button', role: 'radio', 'aria-checked': String(taking.marks[sid] === k), onclick: () => { taking.marks[sid] = k; render(); } }, label))));
      })),
      el('div', { class: 'roll-foot' },
        el('span', { class: 'muted small', text: `${Object.values(taking.marks).filter((m) => m === 'a').length} absent · ${Object.values(taking.marks).filter((m) => m === 'l').length} late` }),
        el('div', { class: 'chips' }, el('button', { class: 'btn', type: 'button', onclick: () => { taking = null; render(); } }, 'Cancel'),
          el('button', { class: 'btn btn-primary', type: 'button', onclick: () => {
            c.lectures.push(taking); taking = null; save(); render(); toast('Attendance saved.');
            const denied = c.students.filter((s) => stats(c, s).level === 'bad').map((s) => student(s).name);
            if (denied.length) toast(`Over 15% absence: ${denied.join(', ')}`, 'error');
          } }, icon('check'), 'Save attendance'))));
  }

  function exportCsv(c) {
    const head = ['Student ID', 'Name', ...c.lectures.map((l) => `${l.date} ${l.topic}`), 'Absences', 'Absence %'];
    const rows = c.students.map((sid) => { const s = student(sid), st = stats(c, sid); return [s.sid, s.name, ...c.lectures.map((l) => MARK[l.marks[sid]] || ''), st.absent, (st.pct * 100).toFixed(1)]; });
    const csv = [head, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = el('a', { href: URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })), download: `${c.code.replace(/\s/g, '')}-attendance.csv` });
    document.body.append(a); a.click(); a.remove(); toast('CSV exported.');
  }

  function render() {
    const c = course();
    const rows = c.students.map((sid) => ({ s: student(sid), st: stats(c, sid) })).sort((a, b) => b.st.pct - a.st.pct);
    const warned = rows.filter((r) => r.st.level === 'warn').length, denied = rows.filter((r) => r.st.level === 'bad').length;
    const avg = c.lectures.length ? rows.reduce((n, r) => n + r.st.attended, 0) / (rows.length * c.lectures.length) : 1;
    $('#app').replaceChildren(...[
      el('div', { class: 'page-head' },
        el('div', {}, el('h1', { text: 'Attendance' }), el('p', { text: 'Absence above 10% triggers a warning; 15% or more means denial from the final exam.' })),
        el('div', { class: 'chips' }, el('button', { class: 'btn', type: 'button', onclick: () => exportCsv(c) }, 'Export CSV'),
          el('button', { class: 'btn btn-primary', type: 'button', disabled: !!taking, onclick: newLecture }, icon('plus'), 'New lecture'))),
      el('div', { class: 'tabs' }, state.courses.map((x) => el('button', { class: 'tab', type: 'button', 'aria-selected': String(x.id === courseId), onclick: () => { courseId = x.id; taking = null; render(); } }, `${x.code} · ${x.title}`))),
      el('div', { class: 'grid grid-4 stats' },
        el('div', { class: 'card stat' }, el('b', { text: `${c.lectures.length} / ${c.total}` }), el('span', { text: 'Lectures held' })),
        el('div', { class: 'card stat' }, el('b', { text: `${Math.round(avg * 100)}%` }), el('span', { text: 'Average attendance' })),
        el('div', { class: 'card stat' }, el('b', { class: warned ? 'warn-txt' : '', text: String(warned) }), el('span', { text: 'Warnings (≥10%)' })),
        el('div', { class: 'card stat' }, el('b', { class: denied ? 'bad-txt' : '', text: String(denied) }), el('span', { text: 'Denied (≥15%)' }))),
      taking ? rollCall() : null,
      el('section', { class: 'card table-wrap' }, el('table', { class: 'table' },
        el('thead', {}, el('tr', {}, ['Student', 'Attended', 'Late', 'Absent', 'Absence of term', 'Status'].map((h) => el('th', { text: h })))),
        el('tbody', {}, rows.map(({ s, st }) => el('tr', {},
          el('td', {}, el('b', { text: s.name }), el('div', { class: 'muted small', text: s.sid })),
          el('td', { text: String(st.attended) }), el('td', { text: String(st.late) }), el('td', { text: String(st.absent) }),
          el('td', {}, el('div', { class: 'meter' }, el('div', { class: `progress p-${st.level}` }, Object.assign(el('span'), { style: `width:${Math.min(100, (st.pct / DENY) * 100)}%` })), el('span', { class: 'small', text: `${(st.pct * 100).toFixed(1)}%` }))),
          el('td', {}, el('span', { class: `badge ${st.level}`, text: st.level === 'bad' ? 'Denied' : st.level === 'warn' ? 'Warning' : 'Good' }))))))),
      el('section', { class: 'card card-pad history' }, el('h2', { text: 'Lecture history' }),
        el('div', { class: 'hist' }, [...c.lectures].reverse().map((l) => {
          const a = Object.values(l.marks).filter((m) => m === 'a').length;
          return el('div', { class: 'hrow' }, el('b', { text: l.topic }), el('span', { class: 'muted small', text: fmtDate(l.date) }), el('span', { class: `badge ${a ? 'warn' : 'ok'}`, text: a ? `${a} absent` : 'Full attendance' }));
        })))].filter(Boolean));
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#reset-demo').addEventListener('click', async () => {
      if (!await confirmModal('Reset demo data?', 'Courses and attendance records in this app will be replaced with the sample data.', 'Reset')) return;
      state = seed(); courseId = state.courses[0].id; taking = null; save(); render(); toast('Demo data restored.');
    });
    render();
  });
})();
