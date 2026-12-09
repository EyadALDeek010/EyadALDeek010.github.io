/* Quiz Master — timed multiple-choice quizzes with review and best-score history */
(() => {
  'use strict';
  const { store, el, $, icon, toast, confirmModal } = Kit;
  const db = store('quiz-master');
  const Q = (q, options, answer, why) => ({ q, options, answer, why });
  const QUIZZES = [
    { id: 'web', title: 'Web Fundamentals', minutes: 3, color: 'c0', questions: [
      Q('Which HTTP status code means “Not Found”?', ['200', '301', '404', '500'], 2, '404 means the server could not find the requested resource.'),
      Q('Which HTML element is the most appropriate for the main navigation?', ['<div>', '<nav>', '<menu>', '<section>'], 1, '<nav> marks a block of navigation links and helps assistive technology.'),
      Q('What does CSS “box-sizing: border-box” do?', ['Adds a border to every box', 'Includes padding and border in the element’s width', 'Removes margins', 'Makes the element a flex container'], 1, 'With border-box the declared width already includes padding and border.'),
      Q('Which header tells the browser which sources scripts may load from?', ['X-Frame-Options', 'Content-Security-Policy', 'Referrer-Policy', 'Cache-Control'], 1, 'CSP controls where scripts, styles, images and connections may come from.'),
      Q('Which method is idempotent?', ['POST', 'PUT', 'Both', 'Neither'], 1, 'Repeating the same PUT gives the same result; POST may create duplicates.')] },
    { id: 'db', title: 'Databases & SQL', minutes: 3, color: 'c1', questions: [
      Q('Which clause filters groups after aggregation?', ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'], 1, 'WHERE filters rows before grouping; HAVING filters the groups.'),
      Q('A primary key must be…', ['Unique only', 'Not null only', 'Unique and not null', 'An integer'], 2, 'A primary key uniquely identifies each row and cannot be NULL.'),
      Q('What is the safest way to put user input into a SQL query?', ['String concatenation', 'Escaping quotes manually', 'Prepared statements with parameters', 'Base64-encoding it'], 2, 'Parameters are sent separately from the SQL text, which prevents injection.'),
      Q('Which JOIN returns all rows from the left table even without a match?', ['INNER JOIN', 'LEFT JOIN', 'CROSS JOIN', 'SELF JOIN'], 1, 'LEFT JOIN keeps every left row and fills missing right columns with NULL.'),
      Q('Third Normal Form removes…', ['Repeating groups', 'Partial dependencies', 'Transitive dependencies', 'All NULL values'], 2, '3NF removes non-key attributes that depend on other non-key attributes.')] },
    { id: 'sec', title: 'Security Basics', minutes: 3, color: 'c2', questions: [
      Q('How should passwords be stored?', ['Plain text', 'Encrypted with a shared key', 'Hashed with a slow algorithm like bcrypt', 'Base64-encoded'], 2, 'Slow, salted hashes (bcrypt, Argon2) make stolen hashes expensive to crack.'),
      Q('XSS is mainly prevented by…', ['Using HTTPS', 'Escaping output and a strict CSP', 'Strong passwords', 'Rate limiting'], 1, 'Untrusted data must be encoded for its context; CSP adds defence in depth.'),
      Q('What does CSRF abuse?', ['Weak passwords', 'The browser automatically sending cookies', 'Open ports', 'Unpatched servers'], 1, 'A forged cross-site request rides on the victim’s existing session cookies.'),
      Q('Uploading “shell.php” is dangerous when the server…', ['Uses HTTPS', 'Keeps the original extension in a web-served folder', 'Resizes images', 'Limits file size'], 1, 'If the file is executable and reachable, the attacker can run code.'),
      Q('Principle of least privilege means…', ['Give every user admin rights', 'Grant only the access a task needs', 'Use one password everywhere', 'Disable logging'], 1, 'Minimal permissions limit the damage of any compromise.')] },
    { id: 'flutter', title: 'Flutter & Dart', minutes: 3, color: 'c3', questions: [
      Q('Which widget rebuilds when its state changes?', ['StatelessWidget', 'StatefulWidget', 'InheritedWidget', 'Container'], 1, 'A StatefulWidget’s State calls setState to trigger a rebuild.'),
      Q('What does “hot reload” do?', ['Restarts the device', 'Injects code changes and keeps app state', 'Clears the cache', 'Builds a release APK'], 1, 'Hot reload swaps code into the running app while preserving state.'),
      Q('Which widget lays children out vertically?', ['Row', 'Column', 'Stack', 'Wrap'], 1, 'Column arranges its children vertically; Row horizontally.'),
      Q('In Dart, “final” means…', ['Compile-time constant', 'Can be assigned only once', 'Private to the file', 'Nullable'], 1, 'A final variable is set once at runtime; const is compile-time.'),
      Q('Which file declares a Flutter project’s dependencies?', ['package.json', 'build.gradle', 'pubspec.yaml', 'main.dart'], 2, 'Packages are listed under dependencies in pubspec.yaml.')] }
  ];

  let history = db.get('history', {});
  let run = null, timer = null;
  const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  function start(quiz) {
    const questions = shuffle(quiz.questions).map((q) => {
      const order = shuffle(q.options.map((_, i) => i));
      return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
    });
    run = { quiz, questions, i: 0, picks: Array(questions.length).fill(null), ends: Date.now() + quiz.minutes * 60000, done: false };
    clearInterval(timer);
    timer = setInterval(() => { if (!run || run.done) return; if (Date.now() >= run.ends) { finish(true); } else { const t = $('#timer'); if (t) t.textContent = left(); } }, 1000);
    render();
  }
  const left = () => { const s = Math.max(0, Math.ceil((run.ends - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  function finish(timeUp) {
    clearInterval(timer);
    run.done = true;
    run.score = run.questions.reduce((n, q, i) => n + (run.picks[i] === q.answer ? 1 : 0), 0);
    const h = history[run.quiz.id] || { best: 0, attempts: 0 };
    history[run.quiz.id] = { best: Math.max(h.best, run.score), attempts: h.attempts + 1, last: run.score };
    db.set('history', history);
    if (timeUp) toast('Time is up — your answers were submitted.', 'error');
    render();
  }

  function home() {
    return [
      el('div', { class: 'page-head' }, el('div', {}, el('h1', { text: 'Choose a quiz' }), el('p', { text: '5 questions each · shuffled every attempt · timed.' }))),
      el('div', { class: 'grid grid-2' }, QUIZZES.map((qz) => {
        const h = history[qz.id];
        return el('article', { class: `card quiz ${qz.color}` },
          el('div', { class: 'quiz-band' }),
          el('div', { class: 'quiz-body' },
            el('h2', { text: qz.title }),
            el('p', { class: 'muted small', text: `${qz.questions.length} questions · ${qz.minutes} minutes` }),
            el('div', { class: 'quiz-foot' },
              h ? el('span', { class: `badge ${h.best === qz.questions.length ? 'ok' : 'accent'}`, text: `Best ${h.best}/${qz.questions.length} · ${h.attempts} attempt${h.attempts > 1 ? 's' : ''}` }) : el('span', { class: 'badge', text: 'Not attempted' }),
              el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => start(qz) }, h ? 'Try again' : 'Start'))));
      }))];
  }

  function questionView() {
    const q = run.questions[run.i], n = run.questions.length;
    return [
      el('div', { class: 'qhead' },
        el('div', {}, el('span', { class: 'muted small', text: run.quiz.title }), el('h1', { text: `Question ${run.i + 1} of ${n}` })),
        el('span', { class: 'clock' }, icon('clock'), el('b', { id: 'timer', text: left() }))),
      el('div', { class: 'progress steps' }, Object.assign(el('span'), { style: `width:${((run.i + 1) / n) * 100}%` })),
      el('section', { class: 'card card-pad qcard' },
        el('p', { class: 'qtext', text: q.q }),
        el('div', { class: 'opts', role: 'radiogroup', 'aria-label': 'Answers' }, q.options.map((o, oi) =>
          el('button', { class: 'opt', type: 'button', role: 'radio', 'aria-checked': String(run.picks[run.i] === oi), onclick: () => { run.picks[run.i] = oi; render(); } },
            el('span', { class: 'key', text: 'ABCD'[oi] }), el('span', { text: o }))))),
      el('div', { class: 'qnav' },
        el('button', { class: 'btn', type: 'button', disabled: run.i === 0, onclick: () => { run.i -= 1; render(); } }, 'Previous'),
        el('div', { class: 'dots' }, run.questions.map((_, i) => el('button', { class: `dot${i === run.i ? ' cur' : ''}${run.picks[i] != null ? ' ans' : ''}`, type: 'button', 'aria-label': `Go to question ${i + 1}`, onclick: () => { run.i = i; render(); } }))),
        run.i < n - 1 ? el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { run.i += 1; render(); } }, 'Next')
          : el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => {
            const blank = run.picks.filter((p) => p == null).length;
            if (blank && !await confirmModal('Submit quiz?', `${blank} question${blank > 1 ? 's are' : ' is'} unanswered.`, 'Submit')) return;
            finish(false);
          } }, 'Submit'))];
  }

  function resultView() {
    const n = run.questions.length, pct = Math.round((run.score / n) * 100);
    return [
      el('section', { class: 'card card-pad result' },
        el('div', { class: `ring ${pct >= 80 ? 'ok' : pct >= 50 ? 'warn' : 'bad'}` }, el('b', { text: `${run.score}/${n}` }), el('span', { text: `${pct}%` })),
        el('div', {}, el('h1', { text: pct === 100 ? 'Perfect score!' : pct >= 80 ? 'Great job!' : pct >= 50 ? 'Good effort' : 'Keep practising' }),
          el('p', { class: 'muted', text: `${run.quiz.title} · best score ${history[run.quiz.id].best}/${n}` }),
          el('div', { class: 'chips' }, el('button', { class: 'btn btn-primary', type: 'button', onclick: () => start(run.quiz) }, 'Retry'), el('button', { class: 'btn', type: 'button', onclick: () => { run = null; render(); } }, 'All quizzes')))),
      el('h2', { class: 'rev-h', text: 'Review' }),
      run.questions.map((q, i) => {
        const ok = run.picks[i] === q.answer;
        return el('article', { class: `card review ${ok ? 'r-ok' : 'r-bad'}` },
          el('div', { class: 'rev-top' }, el('b', { text: `${i + 1}. ${q.q}` }), el('span', { class: `badge ${ok ? 'ok' : 'bad'}`, text: ok ? 'Correct' : run.picks[i] == null ? 'Unanswered' : 'Incorrect' })),
          !ok && run.picks[i] != null ? el('p', { class: 'small', text: `Your answer: ${q.options[run.picks[i]]}` }) : null,
          el('p', { class: 'small right-ans', text: `Correct answer: ${q.options[q.answer]}` }),
          el('p', { class: 'small muted', text: q.why }));
      })];
  }

  function render() { $('#app').replaceChildren(...(!run ? home() : run.done ? resultView() : questionView()).flat()); }

  document.addEventListener('DOMContentLoaded', () => {
    $('#reset-demo').addEventListener('click', async () => {
      if (!await confirmModal('Reset demo data?', 'Your quiz history in this app will be cleared.', 'Reset')) return;
      clearInterval(timer); run = null; history = {}; db.set('history', history); render(); toast('History cleared.');
    });
    document.addEventListener('keydown', (e) => {
      if (!run || run.done || document.querySelector('dialog[open]')) return;
      const k = e.key.toUpperCase();
      if ('ABCD'.includes(k) && k.length === 1 && run.questions[run.i].options['ABCD'.indexOf(k)] != null) { run.picks[run.i] = 'ABCD'.indexOf(k); render(); }
      if (e.key === 'ArrowRight' && run.i < run.questions.length - 1) { run.i += 1; render(); }
      if (e.key === 'ArrowLeft' && run.i > 0) { run.i -= 1; render(); }
    });
    render();
  });
})();
