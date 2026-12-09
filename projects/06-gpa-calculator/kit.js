/* Eyad Al-Deek — shared UI kit (no dependencies). Data stays in this browser via localStorage. */
(() => {
  'use strict';
  const store = (ns) => ({
    get(key, fallback) { try { const v = localStorage.getItem(`${ns}:${key}`); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(`${ns}:${key}`, JSON.stringify(value)); } catch { /* storage full or blocked */ } },
    clear() { try { Object.keys(localStorage).filter((k) => k.startsWith(`${ns}:`)).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ } }
  });

  // Safe element builder: text is always set with textContent (never innerHTML)
  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
      else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach((c) => { if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c))); });
    return n;
  }
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const ICONS = {
    plus: 'M12 5v14M5 12h14', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5', x: 'M6 6l12 12M18 6 6 18',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', edit: 'M4 20h4L19 9l-4-4L4 16v4z', moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z',
    check: 'M5 12l5 5 9-10', back: 'M15 18l-6-6 6-6', up: 'M12 19V5M5 12l7-7 7 7', clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    reset: 'M4 4v6h6M20 20v-6h-6M5 13a7 7 0 0 0 12.9 3M19 11A7 7 0 0 0 6.1 8'
  };
  function icon(name) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', ICONS[name] || ''); s.append(p);
    return s;
  }

  function toast(msg, type) {
    let box = $('.toasts');
    if (!box) { box = el('div', { class: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
    const t = el('div', { class: `toast${type === 'error' ? ' error' : ''}`, role: 'status', text: msg });
    box.append(t); setTimeout(() => t.remove(), type === 'error' ? 6000 : 2800);
  }

  // Modal built from a form spec; resolves with the form values, or null on cancel
  function formModal({ title, fields, submit = 'Save', values = {} }) {
    return new Promise((resolve) => {
      const form = el('form', { method: 'dialog', novalidate: true });
      const inputs = {};
      const body = el('div', { class: 'modal-body' });
      const rows = [];
      fields.forEach((f) => {
        const id = `f-${f.name}-${uid()}`;
        let input;
        if (f.type === 'select') input = el('select', { class: 'select', id }, f.options.map((o) => el('option', { value: o.value ?? o, text: o.label ?? o })));
        else if (f.type === 'textarea') input = el('textarea', { class: 'textarea', id, rows: '4', maxlength: f.max || 1000, placeholder: f.placeholder || '' });
        else input = el('input', { class: 'input', id, type: f.type || 'text', maxlength: f.max || 200, min: f.min, max: f.maxValue, step: f.step, placeholder: f.placeholder || '' });
        if (f.required) input.required = true;
        const v = values[f.name] ?? f.value;
        if (v != null) input.value = v;
        inputs[f.name] = input;
        const field = el('div', { class: 'field' }, el('label', { for: id, text: f.label + (f.required ? ' *' : '') }), input);
        if (f.half) { rows.push(field); if (rows.length === 2) { body.append(el('div', { class: 'row' }, rows.splice(0))); } }
        else { if (rows.length) body.append(el('div', { class: 'row' }, rows.splice(0))); body.append(field); }
      });
      if (rows.length) body.append(el('div', { class: 'row' }, rows.splice(0)));
      const err = el('p', { class: 'badge bad', hidden: true, role: 'alert' });
      body.append(err);
      const dlg = el('dialog', { class: 'modal' },
        el('div', { class: 'modal-head' }, el('h2', { text: title }), el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => done(false) }, icon('x'))),
        form);
      form.append(body, el('div', { class: 'modal-foot' },
        el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => done(false) }),
        el('button', { class: 'btn btn-primary', type: 'submit', value: 'ok', text: submit })));
      // Resolve directly from user actions (not only the 'close' event, which some environments delay)
      let settled = false;
      const done = (ok) => {
        if (settled) return; settled = true;
        const out = {}; Object.entries(inputs).forEach(([k, i]) => { out[k] = typeof i.value === 'string' ? i.value.trim() : i.value; });
        if (dlg.open) dlg.close(); dlg.remove(); resolve(ok ? out : null);
      };
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const missing = fields.find((f) => f.required && !String(inputs[f.name].value).trim());
        if (missing) { err.textContent = `${missing.label} is required.`; err.hidden = false; inputs[missing.name].focus(); return; }
        done(true);
      });
      dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
      dlg.addEventListener('close', () => done(false));
      document.body.append(dlg); dlg.showModal();
      const first = Object.values(inputs)[0]; if (first) first.focus();
    });
  }

  function confirmModal(title, text, okLabel = 'Delete') {
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => { if (settled) return; settled = true; if (dlg.open) dlg.close(); dlg.remove(); resolve(ok); };
      const dlg = el('dialog', { class: 'modal', role: 'alertdialog' },
        el('div', { class: 'modal-body' }, el('h2', { text: title }), el('p', { class: 'muted', text })),
        el('div', { class: 'modal-foot' },
          el('button', { class: 'btn', type: 'button', text: 'Cancel', autofocus: true, onclick: () => done(false) }),
          el('button', { class: 'btn btn-danger', type: 'button', text: okLabel, onclick: () => done(true) })));
      dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
      dlg.addEventListener('close', () => done(false));
      document.body.append(dlg); dlg.showModal();
    });
  }

  function initTheme() {
    const saved = (() => { try { return localStorage.getItem('kit:theme'); } catch { return null; } })();
    if (saved) document.documentElement.dataset.theme = saved;
    $$('[data-theme-toggle]').forEach((b) => b.addEventListener('click', () => {
      const r = document.documentElement;
      const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      r.dataset.theme = dark ? 'light' : 'dark';
      try { localStorage.setItem('kit:theme', r.dataset.theme); } catch { /* ignore */ }
    }));
  }

  const fmtDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(d).toLocaleDateString('en-GB', opts);
  function timeAgo(d) {
    const s = (Date.now() - new Date(d).getTime()) / 1000;
    if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`; if (s < 604800) return `${Math.floor(s / 86400)} d ago`;
    return fmtDate(d);
  }
  const daysBetween = (a, b) => Math.round((new Date(b).setHours(0, 0, 0, 0) - new Date(a).setHours(0, 0, 0, 0)) / 86400000);
  const isoDay = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toISOString().slice(0, 10); };

  document.addEventListener('DOMContentLoaded', initTheme);
  window.Kit = { store, el, $, $$, uid, icon, toast, formModal, confirmModal, fmtDate, timeAgo, daysBetween, isoDay };
})();
