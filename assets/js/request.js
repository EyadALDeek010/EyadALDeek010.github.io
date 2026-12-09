/* Inquiry form: client-side validation (mirrors DB constraints) + submit via submit_inquiry() RPC. */
(() => {
  'use strict';
  const { t, sb } = window.Site;
  const SERVICES = ['website', 'store', 'consulting', 'hosting', 'other'];
  const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
  const PHONE_RE = /^\+?[0-9 ()-]{6,20}$/;

  const $ = (id) => document.getElementById(id);
  const val = (id) => ($(id) ? $(id).value.trim() : '');

  function setErr(id, key) {
    const input = $(id);
    const box = $(`err-${id}`);
    if (input && input.type !== 'radio') input.setAttribute('aria-invalid', key ? 'true' : 'false');
    if (box) { box.textContent = key ? t(key) : ''; box.dataset.key = key || ''; }
  }

  function validate() {
    let first = null;
    const mark = (id, key, focusEl) => { setErr(id, key); if (key && !first) first = focusEl || $(id); };
    const service = document.querySelector('input[name="service"]:checked');
    mark('service', service ? '' : 'e.service', $('s-website'));
    const name = val('full_name');
    mark('full_name', name.length >= 2 ? '' : 'e.required');
    const email = val('email');
    mark('email', !email ? 'e.required' : (EMAIL_RE.test(email) && email.length <= 254 ? '' : 'e.email'));
    const phone = val('phone');
    mark('phone', !phone || PHONE_RE.test(phone) ? '' : 'e.phone');
    const msg = val('message');
    mark('message', msg.length >= 10 ? '' : (msg ? 'e.message' : 'e.required'));
    mark('consent', $('consent').checked ? '' : 'e.consent');
    if (first) first.focus();
    return !first;
  }

  function showFormError(key) {
    const box = $('form-error');
    box.dataset.key = key;
    box.textContent = t(key);
    box.hidden = false;
  }

  async function onSubmit(e) {
    e.preventDefault();
    $('form-error').hidden = true;
    if (!validate()) return;

    const btn = $('submit-btn');
    btn.disabled = true;
    btn.firstElementChild.textContent = t('f.sending');

    const payload = {
      p_service: document.querySelector('input[name="service"]:checked').value,
      p_full_name: val('full_name'),
      p_email: val('email'),
      p_message: val('message'),
      p_phone: val('phone') || null,
      p_country: val('country') || null,
      p_project_name: val('project_name') || null,
      p_budget: val('budget') || null,
      p_timeline: val('timeline') || null,
      p_website: $('website').value || null
    };

    try {
      await sb('rpc/submit_inquiry', { method: 'POST', body: payload });
      $('inquiry').hidden = true;
      $('success').hidden = false;
      $('success').focus();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const m = String(err && err.message || '');
      showFormError(m.includes('rate_limited') ? 'e.rate' : m.includes('invalid_input') ? 'e.invalid' : 'e.network');
    } finally {
      btn.disabled = false;
      btn.firstElementChild.textContent = t('f.submit');
    }
  }

  function prefillService() {
    const s = new URLSearchParams(location.search).get('service');
    if (SERVICES.includes(s)) { const r = $(`s-${s}`); if (r) r.checked = true; }
  }

  document.addEventListener('DOMContentLoaded', () => {
    prefillService();
    $('inquiry').addEventListener('submit', onSubmit);
    ['full_name', 'email', 'phone', 'message'].forEach((id) => $(id).addEventListener('input', () => setErr(id, '')));
    document.querySelectorAll('input[name="service"]').forEach((r) => r.addEventListener('change', () => setErr('service', '')));
    $('consent').addEventListener('change', () => setErr('consent', ''));
  });

  // Re-translate visible error messages when the language changes
  document.addEventListener('langchange', () => {
    document.querySelectorAll('.err[data-key]').forEach((el) => { el.textContent = el.dataset.key ? t(el.dataset.key) : ''; });
    const fe = $('form-error');
    if (fe && !fe.hidden && fe.dataset.key) fe.textContent = t(fe.dataset.key);
  });
})();
