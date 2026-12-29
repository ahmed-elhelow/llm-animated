{
// The words. The Arabic page loads its own from ar/lessons/embeddings/text.js
const T = window.lessonText || {
  steps: [
    ['By words, nothing matches', 'The question and the five page titles have no word in common, so a word search has nothing to go on.'],
    ['Each title becomes numbers', 'An embedding model reads each title and gives back 384 numbers. Only the first two are shown.'],
    ['The numbers work like a position', 'Titles with similar numbers sit close together, and different ones sit far apart.'],
    ['The question gets a position too', 'It goes through the same model, and lands somewhere on the same map.'],
    ['Now compare', 'Each title gets a score. A higher score means its numbers are closer to the question’s.'],
    ['Refund policy is the closest', 'It wins with 0.52, and it has no word in common with the question.']],
  none: '0 shared words',
  asks: [
    'No shared word, and the right page comes first.',
    'The question never says “cancel” or “subscription”. The model connects them anyway.',
    'Three words are enough here to land on the page about damaged items.',
    'The page about refunds comes first again. The score shows what the question is about, and mostly misses the “not”.',
    'This is “I want my money back” in Egyptian Arabic. The English model picks a wrong page and gives no warning.'],
  askMulti: 'This is “I want my money back” in Egyptian Arabic. The multilingual model gets it right.',
  models: ['English model', 'Multilingual model'],
  head: ['Page', 'Shared words', 'Similarity'],
  high: ' With this model every page scores above 0.75, so only the order helps, not the number itself.',
  bars: ['By words', 'By meaning'],
  quiz: [
    { q: 'A customer searches for “order 48213” and gets the page for order 48231. What should you add?',
      o: ['A rule that hides scores under 0.80', 'A word search for exact numbers', 'More numbers in each embedding'],
      y: 'To an embedding model, two order numbers look almost the same. A word search matches the exact digits.' },
    { q: 'You change to a new embedding model, and the top score rises from 0.52 to 0.84. What do you know?',
      o: ['The new model is more accurate', 'The page is now a better match', 'Nothing yet, since each model has its own scale'],
      y: 'In the tool above, the multilingual model gave every page more than 0.75. Compare models by how often the right page comes first.' }] };

// 1. The animation. Numbers, scores and map positions come from all-MiniLM-L6-v2.
// x and y are the first two principal components of the six vectors
const Q = 'I want my money back', QN = '-0.059, 0.072 …';
const pages = [
  { t: 'Refund policy', n: '-0.095, 0.041 …', s: 0.52, x: -0.46, y: 0.04, l: 'd' },
  { t: 'Track your delivery', n: '0.005, -0.034 …', s: 0.06, x: 0.45, y: -0.51, l: 'ar' },
  { t: 'Reset your password', n: '-0.059, -0.068 …', s: 0.32, x: -0.09, y: 0.48, l: 'r' },
  { t: 'Opening hours', n: '-0.001, -0.028 …', s: -0.01, x: 0.74, y: 0.44, l: 'dr' },
  { t: 'Report a damaged item', n: '-0.026, 0.104 …', s: 0.20, x: -0.11, y: -0.62, l: 'd' }];
const q = { x: -0.53, y: 0.18 }, W = 1.5, H = 1.55, px = p => p.x + 0.64, py = p => 0.66 - p.y;
const steps = [
  {},
  { num: 1 },
  { num: 1, map: 1 },
  { num: 1, map: 1, q: 1 },
  { num: 1, map: 1, q: 1, score: 1 },
  { num: 1, map: 1, q: 1, score: 1, win: 1 }];
$('rows').innerHTML = `<div class="q">${Q}<span></span></div>` + pages.map(p => `<div>${p.t}<span dir="auto"></span></div>`).join('');
$('map').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${pages.map(p => `<line x1="${px(q)}" y1="${py(q)}" x2="${px(p)}" y2="${py(p)}"/>`).join('')}</svg>` +
  [...pages, { ...q, t: Q, l: 'a', q: 1 }].map(p => `<div class="pt${p.q ? ' q' : ''}" style="left:${px(p) / W * 100}%;top:${py(p) / H * 100}%"><i></i><b class="${p.l}">${p.t}<em></em></b></div>`).join('');
const rows = [...$('rows').children], lines = [...$('map').querySelectorAll('line')], pts = [...$('map').querySelectorAll('.pt')];
function draw(at) {
  const s = steps[at];
  $('scene').classList.toggle('on', !!s.map);
  rows[0].children[0].textContent = s.q ? QN : '';
  pages.forEach((p, i) => {
    const win = s.win && i === 0;
    rows[i + 1].children[0].textContent = s.score ? p.s.toFixed(2) : s.num ? p.n : T.none;
    rows[i + 1].className = win ? 'win' : s.win ? 'dim' : '';
    pts[i].className = 'pt' + (s.map ? '' : ' off') + (win ? ' win' : ''); pts[i].querySelector('em').textContent = s.score ? p.s.toFixed(2) : '';
    lines[i].style.opacity = s.score ? (s.win && i ? .25 : 1) : 0; lines[i].setAttribute('class', win ? 'win' : '');
  });
  pts[5].className = 'pt q' + (s.q ? '' : ' off');
  [$('st').textContent, $('sd').textContent] = T.steps[at];
}
makePlayer(steps.length, draw, n => n === 5 ? 6000 : 4600, $('scene'));

// 2. Scores for other questions, calculated with both models. s = English model, m = multilingual model
const P = ['Refund policy', 'Track your delivery', 'Reset your password', 'Cancel your subscription', 'Opening hours', 'Change your address', 'Report a damaged item', 'Contact support'];
const asks = [
  { q: 'I want my money back', s: [.52, .06, .32, .37, -.01, .27, .20, .38], m: [.844, .784, .821, .795, .785, .806, .786, .808] },
  { q: 'Stop charging me every month', s: [.24, .20, .25, .49, .08, .22, -.01, .18], m: [.821, .789, .813, .844, .776, .805, .792, .809] },
  { q: 'It arrived broken', s: [.09, .28, .16, .07, .18, .07, .54, .37], m: [.805, .793, .816, .810, .766, .800, .831, .796] },
  { q: 'I do not want a refund', s: [.70, .16, .28, .42, .03, .27, .20, .36], m: [.842, .772, .804, .806, .755, .791, .780, .796] },
  { q: 'عايز فلوسي ترجع', ar: 1, s: [.10, .12, .09, .08, .10, .21, .08, .18], m: [.845, .816, .826, .823, .803, .822, .810, .835] }];
const models = T.models;
const words = t => new Set(t.toLowerCase().match(/[a-z]+/g) || []);
let ask = 0, mod = 0;
$('qs').innerHTML = asks.map((a, i) => `<button id="a${i}"${a.ar ? ' lang="ar" dir="rtl"' : ''}>${a.q}</button>`).join('');
$('ms').innerHTML = models.map((m, i) => `<button id="m${i}">${m}</button>`).join('');
$('tb').innerHTML = `<div class="h"><span>${T.head[0]}</span><span>${T.head[1]}</span><span>${T.head[2]}</span><span></span></div>` + P.map(p => `<div><span>${p}</span><u></u><span><i></i></span><b dir="ltr"></b></div>`).join('');
function table() {
  const a = asks[ask], v = mod ? a.m : a.s, top = Math.max(...v), mine = words(a.q);
  [...$('tb').children].slice(1).forEach((r, i) => {
    const n = [...words(P[i])].filter(w => mine.has(w)).length;
    r.className = v[i] === top ? 'best' : ''; r.children[1].textContent = n; r.children[1].className = n ? 'on' : '';
    r.children[2].firstChild.style.width = Math.max(0, v[i]) * 100 + '%'; r.children[3].textContent = v[i].toFixed(2);
  });
  $('tn').textContent = (mod && a.ar ? T.askMulti : T.asks[ask]) + (mod ? T.high : '');
  asks.forEach((_, i) => $('a' + i).setAttribute('aria-pressed', i === ask)); models.forEach((_, i) => $('m' + i).setAttribute('aria-pressed', i === mod));
}
asks.forEach((_, i) => $('a' + i).onclick = () => { ask = i; table(); }); models.forEach((_, i) => $('m' + i).onclick = () => { mod = i; table(); });
table();

// 3. Measured on BANKING77 with search_test.py
const bars = (id, all, list) => $(id).innerHTML = list.map(([t, n, c]) => `<div class="${c}"><p>${t}</p><span><i style="width:${n / all * 100}%"></i><b>${n.toLocaleString('en')}</b></span></div>`).join('');
bars('r1', 3080, [[T.bars[0], 1218, 'w'], [T.bars[1], 1921, '']]);
bars('r2', 375, [[T.bars[0], 0, 'w'], [T.bars[1], 82, '']]);

// 4. Questions
makeQuiz(T.quiz.map((z, i) => ({ ...z, a: [1, 2][i] })));
}
