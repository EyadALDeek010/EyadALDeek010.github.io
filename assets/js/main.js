/* Home page: projects gallery (Supabase with static fallback), filters, testimonial, CV button. */
(() => {
  'use strict';
  const { t, sb } = window.Site;
  let projects = [];
  let testimonials = [];
  let filter = 'all';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function arrowIcon() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2'); svg.setAttribute('aria-hidden', 'true'); svg.classList.add('flip');
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', 'M7 17 17 7M8 7h9v9'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p);
    return svg;
  }

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const safeUrl = (u) => { try { const url = new URL(u); return url.protocol === 'https:' ? url.href : null; } catch { return null; } };
  const safeImg = (p) => (typeof p === 'string' && (/^\/assets\/[a-z0-9/_.-]+$/.test(p) || /^https:\/\/obotclzyijhvpjzyserk\.supabase\.co\/storage\/v1\/object\/public\/projects\/[a-z0-9/_.-]+$/.test(p)) ? p : null);
  function card(p) {
    const ar = window.Site.lang === 'ar';
    const title = (ar && p.title_ar) || p.title;
    const summary = (ar && p.summary_ar) || p.summary;
    const article = el('article', 'card reveal in');

    const media = el('div', 'card-media');
    const src = safeImg(p.image_path);
    if (src) {
      const img = el('img');
      img.src = src; img.alt = title; img.loading = 'lazy'; img.decoding = 'async'; img.width = 1200; img.height = 675;
      media.appendChild(img);
    }
    media.appendChild(el('span', 'badge', t(`cat.${p.category}`)));
    article.appendChild(media);

    const body = el('div', 'card-body');
    body.appendChild(el('h3', null, title));
    body.appendChild(el('p', null, summary));
    if (Array.isArray(p.tech) && p.tech.length) {
      const ul = el('ul', 'tech');
      ul.setAttribute('aria-label', 'Tech stack');
      p.tech.forEach((x) => ul.appendChild(el('li', null, x)));
      body.appendChild(ul);
    }
    const href = safeUrl(p.live_url);
    if (href) {
      const a = el('a', 'card-link');
      a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow';
      a.appendChild(el('span', null, t('work.visit')));
      a.appendChild(arrowIcon());
      a.setAttribute('aria-label', `${t('work.visit')}: ${title}`);
      body.appendChild(a);
    }
    article.appendChild(body);
    return article;
  }

  function render() {
    const grid = document.getElementById('work-grid');
    if (!grid) return;
    grid.setAttribute('aria-busy', 'false');
    grid.replaceChildren();
    const list = filter === 'all' ? projects : projects.filter((p) => p.category === filter);
    if (!list.length) { grid.appendChild(el('p', 'empty', t('work.empty'))); return; }
    list.forEach((p) => grid.appendChild(card(p)));
  }

  function renderTestimonial() {
    const wrap = document.getElementById('testimonial');
    if (!wrap || !testimonials.length) return;
    const q = testimonials[0];
    const fig = el('figure', 'quote');
    fig.appendChild(el('blockquote', null, `“${q.quote}”`));
    fig.appendChild(el('figcaption', null, q.author_role ? `${q.author_name} — ${q.author_role}` : q.author_name));
    wrap.querySelector('.container').replaceChildren(fig);
    wrap.hidden = false;
  }

  function initFilters() {
    document.querySelectorAll('.filter').forEach((b) => {
      b.addEventListener('click', () => {
        filter = b.dataset.filter;
        document.querySelectorAll('.filter').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        render();
      });
    });
  }

  async function loadProjects() {
    try {
      projects = await sb('projects?select=slug,title,title_ar,summary,summary_ar,category,tech,live_url,image_path,featured&published=eq.true&order=sort_order.asc');
    } catch {
      try { projects = await (await fetch('/assets/data/projects.json', { credentials: 'omit' })).json(); } catch { projects = []; }
    }
    // Only offer category filters that actually have projects
    document.querySelectorAll('.filter').forEach((b) => {
      b.hidden = b.dataset.filter !== 'all' && !projects.some((p) => p.category === b.dataset.filter);
    });
    if (filter !== 'all' && !projects.some((p) => p.category === filter)) filter = 'all';
    render();
  }

  async function loadTestimonials() {
    try { testimonials = await sb('testimonials?select=author_name,author_role,quote&approved=eq.true&order=created_at.desc&limit=1'); }
    catch { testimonials = []; }
    renderTestimonial();
  }

  async function checkCv() {
    const btn = document.getElementById('cv-btn');
    if (!btn) return;
    try {
      const r = await fetch('/cv.pdf', { method: 'HEAD', credentials: 'omit', cache: 'no-store' });
      if (r.ok && (r.headers.get('content-type') || '').includes('pdf')) btn.hidden = false;
    } catch { /* no CV published */ }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initFilters(); loadProjects(); loadTestimonials(); checkCv();
  });
  document.addEventListener('langchange', () => { if (projects.length) render(); });
})();
