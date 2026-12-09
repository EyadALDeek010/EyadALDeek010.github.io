/* Shared: i18n (EN/AR + RTL), theme, header, reveal, Supabase REST helper.
   No third-party scripts. All DOM writes use textContent / createElement (no innerHTML with data). */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://obotclzyijhvpjzyserk.supabase.co';
  // Publishable key: safe in the browser. Access is enforced by Row Level Security.
  const SUPABASE_KEY = 'sb_publishable_7xGvOnc_KZaeVOhzweNK8g_H2JXS3rM';
  const I18N = {
    en: {
      'skip': 'Skip to content',
      'title.home': 'Eyad Al-Deek — Full-stack Developer · Web & Flutter', 'title.request': 'Start a project — Eyad Al-Deek', 'title.404': 'Page not found — Eyad Al-Deek',
      'nav.about': 'About', 'nav.work': 'Work', 'nav.services': 'Services', 'nav.process': 'Process', 'nav.contact': 'Contact',
      'cta.start': 'Start a project', 'cta.work': 'View my work',
      'hero.eyebrow': 'Available for new projects',
      'hero.title.a': 'I design and build ', 'hero.title.em': 'secure, fast websites', 'hero.title.b': ' that businesses can rely on.',
      'hero.lead': 'I’m Eyad Al-Deek, a full-stack developer from Jordan. I turn ideas into clean, reliable websites, online stores, web apps and Flutter mobile apps — from the database to the final pixel.',
      'stat.years': 'Years building for the web', 'stat.projects': 'Projects shipped', 'stat.lang': 'Arabic & English',
      'portrait.name': 'Eyad Al-Deek', 'portrait.role': 'Web & Flutter developer · Jordan',
      'about.eyebrow': 'About me', 'about.title': 'Engineering-minded, design-aware, security-first.',
      'about.p1': 'I’m a Computer Science graduate of Al-Zaytoonah University with 4+ years of hands-on experience building for the web.',
      'about.p2': 'I work end-to-end: I plan the data model, write the backend, build the web or Flutter mobile interface and deploy it. My background in secure coding means every project ships with proper validation, access control and sensible defaults — not as an afterthought.',
      'about.p3': 'I work with students, small businesses and start-ups across the region, in Arabic or English, and I care about clear communication as much as clean code.',
      'fact.edu': 'Education', 'fact.edu.v': 'B.Sc. Computer Science — Al-Zaytoonah University',
      'fact.focus': 'Focus', 'fact.focus.v': 'Web & Flutter apps, e-commerce, secure backends',
      'fact.base': 'Based in', 'fact.base.v': 'Jordan · working remotely',
      'fact.lang': 'Languages', 'fact.lang.v': 'Arabic, English',
      'about.cv': 'Download CV',
      'work.eyebrow': 'Selected work', 'work.title': 'Projects I’ve designed, built and shipped.',
      'filter.all': 'All', 'filter.web-app': 'Web apps', 'filter.e-commerce': 'E-commerce', 'filter.website': 'Websites',
      'cat.web-app': 'Web app', 'cat.e-commerce': 'E-commerce', 'cat.website': 'Website',
      'work.visit': 'Visit live site', 'work.empty': 'No projects in this category yet.',
      'services.eyebrow': 'Services', 'services.title': 'How I can help.',
      'services.lead': 'Pick a service and send a short brief — I’ll reply with questions, a plan and a clear quote.',
      'svc.website.t': 'Web & mobile development', 'svc.website.d': 'Custom websites, web apps and cross-platform mobile apps built with Flutter — from landing pages to full systems with dashboards. Fast, responsive and secure.',
      'svc.store.t': 'E-commerce', 'svc.store.d': 'Online stores with product catalogues, carts, order management and payment integration.',
      'svc.consulting.t': 'Technical consulting', 'svc.consulting.d': 'Architecture reviews, security hardening and a practical roadmap for your product.',
      'svc.hosting.t': 'Hosting & maintenance', 'svc.hosting.d': 'Deployment, domains, SSL, backups and ongoing care so your site stays fast and online.',
      'svc.request': 'Request this',
      'process.eyebrow': 'Process', 'process.title': 'A simple, transparent way of working.',
      'step1.t': 'Discover', 'step1.d': 'We clarify goals, audience, content and budget. You get a written scope and timeline.',
      'step2.t': 'Design', 'step2.d': 'Structure and visual direction first, so you see the result before code is written.',
      'step3.t': 'Build', 'step3.d': 'Clean, tested code with regular previews you can click through and comment on.',
      'step4.t': 'Launch & support', 'step4.d': 'Secure deployment, hand-over and support after launch.',
      'cta.title': 'Have a project in mind?', 'cta.lead': 'Tell me what you need. I usually reply within one business day.',
      'cta.whatsapp': 'Message on WhatsApp',
      'footer.rights': 'All rights reserved.',
      'footer.tag': 'Full-stack developer building secure, fast websites and apps for businesses across the region.', 'footer.nav': 'Navigate',
      'stack.label': 'Technologies I work with',
      'skills.title': 'Toolkit', 'skills.fe': 'Frontend', 'skills.mobile': 'Mobile', 'skills.be': 'Backend & data', 'skills.ops': 'Security & ops',
      'theme': 'Toggle dark mode', 'menu': 'Menu', 'lang': 'العربية',
      // request page
      'req.eyebrow': 'Project inquiry', 'req.title': 'Tell me about your project.',
      'req.lead': 'A few details help me give you an accurate plan and quote. Required fields are marked; everything else is optional.',
      'req.service': 'What do you need?',
      'opt.website': 'Website / app', 'opt.website.s': 'Web or Flutter mobile app',
      'opt.store': 'Online store', 'opt.store.s': 'Sell products online',
      'opt.consulting': 'Consulting', 'opt.consulting.s': 'Advice or review',
      'opt.hosting': 'Hosting & care', 'opt.hosting.s': 'Deploy or maintain',
      'opt.other': 'Something else', 'opt.other.s': 'Let’s talk',
      'req.about': 'About you',
      'f.name': 'Full name', 'f.email': 'Email', 'f.phone': 'Phone / WhatsApp', 'f.country': 'Country',
      'req.project': 'About the project',
      'f.pname': 'Project or business name', 'f.budget': 'Estimated budget (USD)', 'f.timeline': 'Timeline',
      'f.message': 'Project details', 'f.message.ph': 'What are you building, who is it for, and what should it do? Links to examples you like are helpful.',
      'f.optional': '(optional)', 'f.select': 'Select…',
      'b.lt-300': 'Under $300', 'b.300-1000': '$300 – $1,000', 'b.1000-3000': '$1,000 – $3,000', 'b.gt-3000': 'Over $3,000', 'b.unsure': 'Not sure yet',
      't.asap': 'As soon as possible', 't.1-month': 'Within a month', 't.1-3-months': '1 – 3 months', 't.flexible': 'Flexible',
      'f.consent': 'I agree that my details are used only to reply to this inquiry.',
      'f.submit': 'Send inquiry', 'f.sending': 'Sending…',
      'e.required': 'This field is required.', 'e.email': 'Enter a valid email address.', 'e.phone': 'Enter a valid phone number.',
      'e.message': 'Please write at least 10 characters.', 'e.service': 'Choose a service.', 'e.consent': 'Please confirm to continue.',
      'e.rate': 'Too many requests. Please try again in an hour or message me on WhatsApp.',
      'e.invalid': 'Some details look invalid. Please check the form.', 'e.network': 'Couldn’t send right now. Please try again or message me on WhatsApp.',
      'ok.title': 'Thank you — inquiry received.', 'ok.text': 'I’ll review your details and reply by email within one business day.',
      'ok.home': 'Back to home',
      'aside.title': 'What happens next', 'aside.1': 'I read your brief and reply within 1 business day.', 'aside.2': 'A short call or chat to clarify the details.', 'aside.3': 'You receive a written scope, timeline and quote.',
      'aside.direct': 'Prefer to talk directly?',
      'nf.title': 'Page not found', 'nf.text': 'The page you’re looking for doesn’t exist or has moved.'
    },
    ar: {
      'skip': 'تخطَّ إلى المحتوى',
      'title.home': 'إياد الديك — مطوّر متكامل · ويب وFlutter', 'title.request': 'ابدأ مشروعك — إياد الديك', 'title.404': 'الصفحة غير موجودة — إياد الديك',
      'nav.about': 'نبذة', 'nav.work': 'أعمالي', 'nav.services': 'الخدمات', 'nav.process': 'آلية العمل', 'nav.contact': 'تواصل',
      'cta.start': 'ابدأ مشروعك', 'cta.work': 'شاهد أعمالي',
      'hero.eyebrow': 'متاح لمشاريع جديدة',
      'hero.title.a': 'أصمّم وأبني ', 'hero.title.em': 'مواقع آمنة وسريعة', 'hero.title.b': ' يمكن لعملك الاعتماد عليها.',
      'hero.lead': 'أنا إياد الديك، مطوّر متكامل من الأردن. أحوّل الأفكار إلى مواقع ومتاجر وتطبيقات ويب وتطبيقات جوال بـFlutter نظيفة وموثوقة — من قاعدة البيانات حتى آخر تفصيل في التصميم.',
      'stat.years': 'سنوات في تطوير الويب', 'stat.projects': 'مشاريع منجزة', 'stat.lang': 'العربية والإنجليزية',
      'portrait.name': 'إياد الديك', 'portrait.role': 'مطوّر ويب وتطبيقات Flutter · الأردن',
      'about.eyebrow': 'نبذة عني', 'about.title': 'عقلية هندسية، حسّ تصميمي، والأمان أولاً.',
      'about.p1': 'خرّيج علوم الحاسوب من جامعة الزيتونة، ولدي أكثر من 4 سنوات من الخبرة العملية في تطوير الويب.',
      'about.p2': 'أعمل على المشروع من البداية للنهاية: أخطط لبنية البيانات، أكتب الواجهة الخلفية، أبني واجهة الويب أو تطبيق الجوال بـFlutter وأنشرها. خلفيتي في البرمجة الآمنة تعني أن كل مشروع يُسلَّم مع تحقق صحيح من المدخلات وصلاحيات وصول مضبوطة منذ البداية.',
      'about.p3': 'أعمل مع الطلاب والشركات الصغيرة والناشئة في المنطقة، بالعربية أو الإنجليزية، وأهتم بوضوح التواصل بقدر اهتمامي بجودة الكود.',
      'fact.edu': 'التعليم', 'fact.edu.v': 'بكالوريوس علوم الحاسوب — جامعة الزيتونة',
      'fact.focus': 'التخصص', 'fact.focus.v': 'تطبيقات الويب وFlutter، المتاجر، الأنظمة الآمنة',
      'fact.base': 'الموقع', 'fact.base.v': 'الأردن · عمل عن بُعد',
      'fact.lang': 'اللغات', 'fact.lang.v': 'العربية، الإنجليزية',
      'about.cv': 'تحميل السيرة الذاتية',
      'work.eyebrow': 'أعمال مختارة', 'work.title': 'مشاريع صمّمتها وبنيتها وأطلقتها.',
      'filter.all': 'الكل', 'filter.web-app': 'تطبيقات ويب', 'filter.e-commerce': 'متاجر', 'filter.website': 'مواقع',
      'cat.web-app': 'تطبيق ويب', 'cat.e-commerce': 'متجر إلكتروني', 'cat.website': 'موقع',
      'work.visit': 'زيارة الموقع', 'work.empty': 'لا توجد مشاريع في هذا التصنيف بعد.',
      'services.eyebrow': 'الخدمات', 'services.title': 'كيف يمكنني مساعدتك.',
      'services.lead': 'اختر الخدمة وأرسل وصفاً مختصراً — سأرد بالأسئلة وخطة العمل وعرض سعر واضح.',
      'svc.website.t': 'تطوير المواقع والتطبيقات', 'svc.website.d': 'مواقع وتطبيقات ويب مخصّصة وتطبيقات جوال متعددة المنصات بـFlutter — من الصفحات التعريفية إلى الأنظمة الكاملة بلوحات تحكم. سريعة ومتجاوبة وآمنة.',
      'svc.store.t': 'المتاجر الإلكترونية', 'svc.store.d': 'متاجر بكتالوج منتجات وسلة مشتريات وإدارة طلبات وربط بوابات الدفع.',
      'svc.consulting.t': 'الاستشارات التقنية', 'svc.consulting.d': 'مراجعة البنية التقنية وتحصين الأمان وخطة عملية لتطوير منتجك.',
      'svc.hosting.t': 'الاستضافة والصيانة', 'svc.hosting.d': 'النشر والنطاقات وشهادات SSL والنسخ الاحتياطي والصيانة ليبقى موقعك سريعاً ومتاحاً.',
      'svc.request': 'اطلب الخدمة',
      'process.eyebrow': 'آلية العمل', 'process.title': 'طريقة عمل بسيطة وواضحة.',
      'step1.t': 'الاكتشاف', 'step1.d': 'نحدّد الأهداف والجمهور والمحتوى والميزانية، وتحصل على نطاق عمل وجدول زمني مكتوب.',
      'step2.t': 'التصميم', 'step2.d': 'الهيكل والاتجاه البصري أولاً، لترى النتيجة قبل كتابة الكود.',
      'step3.t': 'التطوير', 'step3.d': 'كود نظيف ومختبَر مع معاينات دورية يمكنك تجربتها والتعليق عليها.',
      'step4.t': 'الإطلاق والدعم', 'step4.d': 'نشر آمن وتسليم كامل ودعم بعد الإطلاق.',
      'cta.title': 'لديك مشروع في بالك؟', 'cta.lead': 'أخبرني بما تحتاجه، وعادةً أرد خلال يوم عمل واحد.',
      'cta.whatsapp': 'راسلني على واتساب',
      'footer.rights': 'جميع الحقوق محفوظة.',
      'footer.tag': 'مطوّر متكامل يبني مواقع وتطبيقات آمنة وسريعة للشركات في المنطقة.', 'footer.nav': 'تصفّح',
      'stack.label': 'تقنيات أعمل بها',
      'skills.title': 'أدواتي', 'skills.fe': 'الواجهات الأمامية', 'skills.mobile': 'تطبيقات الجوال', 'skills.be': 'الخلفية وقواعد البيانات', 'skills.ops': 'الأمان والتشغيل',
      'theme': 'تبديل الوضع الداكن', 'menu': 'القائمة', 'lang': 'English',
      'req.eyebrow': 'طلب مشروع', 'req.title': 'أخبرني عن مشروعك.',
      'req.lead': 'بعض التفاصيل تساعدني على تقديم خطة وعرض سعر دقيق. الحقول المطلوبة محددة، والباقي اختياري.',
      'req.service': 'ما الذي تحتاجه؟',
      'opt.website': 'موقع / تطبيق', 'opt.website.s': 'ويب أو تطبيق جوال Flutter',
      'opt.store': 'متجر إلكتروني', 'opt.store.s': 'بيع المنتجات أونلاين',
      'opt.consulting': 'استشارة', 'opt.consulting.s': 'نصيحة أو مراجعة',
      'opt.hosting': 'استضافة وصيانة', 'opt.hosting.s': 'نشر أو صيانة',
      'opt.other': 'شيء آخر', 'opt.other.s': 'لنتحدث',
      'req.about': 'معلوماتك',
      'f.name': 'الاسم الكامل', 'f.email': 'البريد الإلكتروني', 'f.phone': 'الهاتف / واتساب', 'f.country': 'الدولة',
      'req.project': 'عن المشروع',
      'f.pname': 'اسم المشروع أو النشاط', 'f.budget': 'الميزانية التقديرية (دولار)', 'f.timeline': 'المدة الزمنية',
      'f.message': 'تفاصيل المشروع', 'f.message.ph': 'ما الذي تريد بناءه؟ لمن؟ وما الذي يجب أن يفعله؟ روابط لأمثلة تعجبك مفيدة جداً.',
      'f.optional': '(اختياري)', 'f.select': 'اختر…',
      'b.lt-300': 'أقل من 300$', 'b.300-1000': '300$ – 1,000$', 'b.1000-3000': '1,000$ – 3,000$', 'b.gt-3000': 'أكثر من 3,000$', 'b.unsure': 'غير متأكد بعد',
      't.asap': 'في أقرب وقت', 't.1-month': 'خلال شهر', 't.1-3-months': 'من 1 إلى 3 أشهر', 't.flexible': 'مرن',
      'f.consent': 'أوافق على استخدام بياناتي فقط للرد على هذا الطلب.',
      'f.submit': 'إرسال الطلب', 'f.sending': 'جارٍ الإرسال…',
      'e.required': 'هذا الحقل مطلوب.', 'e.email': 'أدخل بريداً إلكترونياً صحيحاً.', 'e.phone': 'أدخل رقم هاتف صحيحاً.',
      'e.message': 'يرجى كتابة 10 أحرف على الأقل.', 'e.service': 'اختر الخدمة.', 'e.consent': 'يرجى التأكيد للمتابعة.',
      'e.rate': 'طلبات كثيرة. حاول بعد ساعة أو راسلني على واتساب.',
      'e.invalid': 'بعض البيانات غير صحيحة. يرجى مراجعة النموذج.', 'e.network': 'تعذّر الإرسال حالياً. حاول مرة أخرى أو راسلني على واتساب.',
      'ok.title': 'شكراً لك — تم استلام طلبك.', 'ok.text': 'سأراجع التفاصيل وأرد عليك عبر البريد الإلكتروني خلال يوم عمل واحد.',
      'ok.home': 'العودة للرئيسية',
      'aside.title': 'ماذا يحدث بعد ذلك', 'aside.1': 'أقرأ طلبك وأرد خلال يوم عمل واحد.', 'aside.2': 'مكالمة أو محادثة قصيرة لتوضيح التفاصيل.', 'aside.3': 'تستلم نطاق العمل والجدول الزمني وعرض السعر مكتوباً.',
      'aside.direct': 'تفضّل التواصل المباشر؟',
      'nf.title': 'الصفحة غير موجودة', 'nf.text': 'الصفحة التي تبحث عنها غير موجودة أو تم نقلها.'
    }
  };

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } }
  };

  const fromQuery = new URLSearchParams(location.search).get('lang');
  let lang = ['en', 'ar'].includes(fromQuery) ? fromQuery : (['en', 'ar'].includes(store.get('lang')) ? store.get('lang') : 'en');

  const t = (key) => (I18N[lang] && I18N[lang][key]) ?? I18N.en[key] ?? key;

  function applyLang() {
    if (document.body.classList.contains('admin')) return; // admin panel stays English / LTR
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      el.dataset.i18nAttr.split(';').forEach((pair) => {
        const [attr, key] = pair.split(':');
        if (attr && key) el.setAttribute(attr.trim(), t(key.trim()));
      });
    });
    const titleKey = document.body.dataset.titleKey;
    if (titleKey) document.title = t(titleKey);
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
  }

  function setLang(next) { lang = next; store.set('lang', next); applyLang(); }

  function initTheme() {
    const saved = store.get('theme');
    if (saved === 'dark' || saved === 'light') document.documentElement.dataset.theme = saved;
    const btn = document.getElementById('theme-btn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const isDark = document.documentElement.dataset.theme
        ? document.documentElement.dataset.theme === 'dark'
        : matchMedia('(prefers-color-scheme: dark)').matches;
      const next = isDark ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      store.set('theme', next);
    });
  }

  function initHeader() {
    const header = document.querySelector('.header');
    const onScroll = () => header && header.classList.toggle('scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const menuBtn = document.getElementById('menu-btn');
    const nav = document.getElementById('nav');
    if (menuBtn && nav) {
      menuBtn.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(open));
      });
      nav.addEventListener('click', (e) => {
        if (e.target.closest('a')) { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
      });
    }
    const langBtn = document.getElementById('lang-btn');
    if (langBtn) langBtn.addEventListener('click', () => setLang(lang === 'en' ? 'ar' : 'en'));
    document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
  }

  function initReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    els.forEach((el) => io.observe(el));
  }

  async function sb(path, { method = 'GET', body, timeout = 10000 } = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
        method,
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl.signal,
        credentials: 'omit',
        referrerPolicy: 'strict-origin-when-cross-origin'
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) { const err = new Error((data && data.message) || `HTTP ${res.status}`); err.status = res.status; throw err; }
      return data;
    } finally { clearTimeout(timer); }
  }

  document.documentElement.classList.remove('no-js');
  initTheme();
  document.addEventListener('DOMContentLoaded', () => { initHeader(); applyLang(); initReveal(); });

  window.Site = { t, sb, url: SUPABASE_URL, key: SUPABASE_KEY, get lang() { return lang; } };
})();
