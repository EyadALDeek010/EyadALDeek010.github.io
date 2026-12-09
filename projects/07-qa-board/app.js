/* Q&A Board — questions with tags, answers, voting and accepted answers */
(() => {
  'use strict';
  const { store, el, $, uid, icon, toast, formModal, confirmModal, timeAgo } = Kit;
  const db = store('qa-board');
  const ago = (h) => new Date(Date.now() - h * 3600000).toISOString();
  const seed = () => ({ me: 'You', votes: {}, questions: [
    { id: uid(), title: 'How do I prevent SQL injection in PHP with mysqli?', body: 'My login form builds the query with string concatenation. What is the correct way to pass user input?', tags: ['php', 'mysql', 'security'], author: 'Omar K.', at: ago(30), score: 7, answers: [
      { id: uid(), body: 'Use prepared statements: $stmt = $conn->prepare("SELECT * FROM users WHERE email = ?"); $stmt->bind_param("s", $email); $stmt->execute(); The value is sent separately from the SQL, so it can never change the query.', author: 'Lina H.', at: ago(28), score: 9, accepted: true },
      { id: uid(), body: 'Also validate input type and length, and give the DB user only the permissions it needs.', author: 'Sara O.', at: ago(20), score: 3, accepted: false }] },
    { id: uid(), title: 'Flutter: setState vs Provider — when should I switch?', body: 'My app has a cart shared by three screens. Passing callbacks is getting messy.', tags: ['flutter', 'dart'], author: 'Ahmad S.', at: ago(9), score: 4, answers: [
      { id: uid(), body: 'setState is fine for state local to one widget. Once several screens read and change the same data (like a cart), lift it into a ChangeNotifier and expose it with Provider.', author: 'Dana Q.', at: ago(7), score: 5, accepted: false }] },
    { id: uid(), title: 'Difference between 3NF and BCNF with a simple example?', body: 'The lecture slides confused me. A small example table would help.', tags: ['databases'], author: 'Noor F.', at: ago(3), score: 2, answers: [] },
    { id: uid(), title: 'Why does my CSS grid overflow on mobile?', body: 'I use grid-template-columns: repeat(3, 1fr) and long words push the page wider than the screen.', tags: ['css', 'html'], author: 'Yousef R.', at: ago(1), score: 1, answers: [] }
  ] });

  let state = db.get('state', null) || seed();
  let view = { page: 'list', id: null }, sort = 'newest', tag = null, query = '';
  const save = () => db.set('state', state);
  const q = (id) => state.questions.find((x) => x.id === id);

  function voteBox(item, key) {
    const mine = state.votes[key] || 0;
    const vote = (dir) => {
      const prev = state.votes[key] || 0, next = prev === dir ? 0 : dir;
      item.score += next - prev; state.votes[key] = next; save(); render();
    };
    return el('div', { class: 'vote' },
      el('button', { class: `vbtn${mine === 1 ? ' on' : ''}`, type: 'button', 'aria-label': 'Upvote', 'aria-pressed': String(mine === 1), onclick: () => vote(1) }, icon('up')),
      el('b', { text: String(item.score) }),
      el('button', { class: `vbtn down${mine === -1 ? ' on' : ''}`, type: 'button', 'aria-label': 'Downvote', 'aria-pressed': String(mine === -1), onclick: () => vote(-1) }, icon('up')));
  }

  const tagChip = (t) => el('button', { class: 'tag', type: 'button', onclick: () => { tag = t; view = { page: 'list' }; render(); } }, t);

  async function ask() {
    const v = await formModal({ title: 'Ask a question', submit: 'Post question', fields: [
      { name: 'title', label: 'Title', required: true, max: 140, placeholder: 'Be specific — what are you trying to do?' },
      { name: 'body', label: 'Details', type: 'textarea', required: true, max: 2000 },
      { name: 'tags', label: 'Tags (comma separated)', max: 80, placeholder: 'php, mysql' }] });
    if (!v) return;
    const tags = [...new Set(v.tags.split(',').map((t) => t.trim().toLowerCase().replace(/[^a-z0-9+#.-]/g, '')).filter(Boolean))].slice(0, 5);
    const nq = { id: uid(), title: v.title, body: v.body, tags, author: state.me, at: new Date().toISOString(), score: 0, answers: [] };
    state.questions.push(nq); save(); view = { page: 'q', id: nq.id }; render(); toast('Question posted.');
  }

  function listView() {
    const s = query.toLowerCase();
    let list = state.questions.filter((x) => (!tag || x.tags.includes(tag)) && (!s || `${x.title} ${x.body}`.toLowerCase().includes(s)));
    if (sort === 'unanswered') list = list.filter((x) => !x.answers.length);
    list.sort((a, b) => (sort === 'votes' ? b.score - a.score : b.at.localeCompare(a.at)));
    const allTags = [...new Set(state.questions.flatMap((x) => x.tags))].sort();
    const input = el('input', { class: 'input', type: 'search', placeholder: 'Search questions', value: query, 'aria-label': 'Search questions' });
    input.addEventListener('input', (e) => { query = e.target.value; render(); const n = $('#app input[type=search]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    return [
      el('div', { class: 'page-head' },
        el('div', {}, el('h1', { text: tag ? `Questions tagged “${tag}”` : 'All questions' }), el('p', { text: `${state.questions.length} questions · ${state.questions.reduce((n, x) => n + x.answers.length, 0)} answers` })),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: ask }, icon('plus'), 'Ask question')),
      el('div', { class: 'toolbar' }, el('label', { class: 'search' }, icon('search'), input),
        el('div', { class: 'chips' }, [['newest', 'Newest'], ['votes', 'Most votes'], ['unanswered', 'Unanswered']].map(([id, l]) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(id === sort), onclick: () => { sort = id; render(); } }, l)))),
      el('div', { class: 'tagbar' }, el('span', { class: 'muted small', text: 'Tags:' }), allTags.map((t) => el('button', { class: `tag${t === tag ? ' on' : ''}`, type: 'button', onclick: () => { tag = t === tag ? null : t; render(); } }, t))),
      list.length ? el('div', { class: 'card list qlist' }, list.map((x) => {
        const acc = x.answers.some((a) => a.accepted);
        return el('article', { class: 'qrow' },
          el('div', { class: 'qstats' },
            el('div', {}, el('b', { text: String(x.score) }), el('span', { text: 'votes' })),
            el('div', { class: acc ? 'acc' : x.answers.length ? 'has' : '' }, el('b', { text: String(x.answers.length) }), el('span', { text: 'answers' }))),
          el('div', { class: 'qmain' },
            el('h3', {}, el('a', { href: '#', onclick: (e) => { e.preventDefault(); view = { page: 'q', id: x.id }; render(); window.scrollTo(0, 0); } }, x.title)),
            el('p', { class: 'muted small clamp', text: x.body }),
            el('div', { class: 'qmeta' }, el('div', { class: 'tags' }, x.tags.map(tagChip)), el('span', { class: 'muted small', text: `${x.author} · ${timeAgo(x.at)}` }))));
      })) : el('div', { class: 'empty' }, el('b', { text: 'No questions found' }), 'Ask the first one!')];
  }

  function questionView(x) {
    const ans = [...x.answers].sort((a, b) => (b.accepted - a.accepted) || (b.score - a.score));
    const box = el('textarea', { class: 'textarea', placeholder: 'Write a clear, helpful answer…', maxlength: 3000, 'aria-label': 'Your answer' });
    return [
      el('button', { class: 'btn btn-ghost btn-sm back', type: 'button', onclick: () => { view = { page: 'list' }; render(); } }, icon('back'), 'All questions'),
      el('article', { class: 'card qfull' }, voteBox(x, `q:${x.id}`),
        el('div', { class: 'qbody' }, el('h1', { text: x.title }), el('p', { class: 'muted small', text: `Asked by ${x.author} · ${timeAgo(x.at)}` }),
          el('p', { class: 'text', text: x.body }), el('div', { class: 'tags' }, x.tags.map(tagChip)))),
      el('h2', { class: 'ans-h', text: `${x.answers.length} ${x.answers.length === 1 ? 'answer' : 'answers'}` }),
      ans.map((a) => el('article', { class: `card answer${a.accepted ? ' accepted' : ''}` }, voteBox(a, `a:${a.id}`),
        el('div', { class: 'qbody' },
          a.accepted ? el('span', { class: 'badge ok' }, icon('check'), 'Accepted answer') : null,
          el('p', { class: 'text', text: a.body }),
          el('div', { class: 'ans-foot' }, el('span', { class: 'muted small', text: `${a.author} · ${timeAgo(a.at)}` }),
            el('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: () => {
              const was = a.accepted; x.answers.forEach((o) => { o.accepted = false; }); a.accepted = !was; save(); render(); toast(a.accepted ? 'Marked as the accepted answer.' : 'Accepted mark removed.');
            } }, a.accepted ? 'Unaccept' : 'Accept answer'))))),
      el('section', { class: 'card card-pad your' }, el('h2', { text: 'Your answer' }), box,
        el('div', { class: 'your-foot' }, el('button', { class: 'btn btn-primary', type: 'button', onclick: () => {
          const body = box.value.trim();
          if (body.length < 15) return toast('Please write at least 15 characters.', 'error');
          x.answers.push({ id: uid(), body, author: state.me, at: new Date().toISOString(), score: 0, accepted: false }); save(); render(); toast('Answer posted.');
        } }, 'Post answer'))),
      el('div', { class: 'danger-zone' }, el('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: async () => {
        if (!await confirmModal('Delete question?', 'The question and all its answers will be removed.')) return;
        state.questions = state.questions.filter((o) => o !== x); save(); view = { page: 'list' }; render(); toast('Question deleted.');
      } }, icon('trash'), 'Delete question'))];
  }

  function render() {
    const x = view.page === 'q' && q(view.id);
    $('#app').replaceChildren(...(x ? questionView(x) : listView()).flat());
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#reset-demo').addEventListener('click', async () => {
      if (!await confirmModal('Reset demo data?', 'Questions, answers and votes in this app will be replaced with the sample data.', 'Reset')) return;
      state = seed(); view = { page: 'list' }; tag = null; save(); render(); toast('Demo data restored.');
    });
    render();
  });
})();
