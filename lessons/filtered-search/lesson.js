{
// 1. The animation. 300 made-up points: 30 match the filter, and 4 of those are among the closest 40
const random = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const next = random(182), dots = [], CX = 50, CY = 40;
while (dots.length < 300) {
  const x = 2 + next() * 96, y = 2 + next() * 76;
  if (dots.every(p => (p.x - x) ** 2 + (p.y - y) ** 2 > 9) && (x - CX) ** 2 + (y - CY) ** 2 > 9) dots.push({ x, y, match: next() < .1, d: Math.hypot(x - CX, y - CY) });
}
dots.sort((a, b) => a.d - b.d);
const last = (() => { let k = 0, i = 0; while (k < 10) k += dots[i++].match; return i; })();   // rows read to get 10 matches
const steps = [
  { read: 0, t: 'Find the 10 closest pages', d: 'Each dot is a page, placed by its embedding. The orange dot is the question.' },
  { read: 10, got: 10, any: 1, t: 'Without a filter, it is easy', d: 'The search takes the 10 closest dots and stops.' },
  { read: 0, filter: 1, t: 'Now add a filter: only pages in Arabic', d: 'The green dots match. There are 30 of them, so finding 10 should be no problem.' },
  { read: 40, filter: 1, t: 'The index takes the closest 40 first', d: 'It works with distance only, and knows nothing about language. These 40 are the candidates.' },
  { read: 40, filter: 1, got: 4, cut: 1, t: 'The filter comes after', d: 'It removes 36 of the 40. You asked for 10 and got 4, and 26 matching pages were never looked at.' },
  { read: last, filter: 1, got: 10, cut: 1, t: 'One fix: keep reading', d: tr('The search goes on to the next closest dots until it has 10 matches. Here that takes {0} dots instead of 40.', last) },
  { read: 0, filter: 1, only: 1, got: 10, t: 'Another fix: filter first', d: 'If few pages match, take only those, compare every one of them with the question, and keep the closest 10.' }];
$('map').innerHTML = `<svg viewBox="0 0 100 80" aria-hidden="true"><circle id="ring" cx="${CX}" cy="${CY}" r="0"/>${dots.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="1.05"/>`).join('')}<circle class="q" cx="${CX}" cy="${CY}" r="1.9"/></svg>`;
const marks = [...$('map').querySelectorAll('svg circle')].slice(1, -1);
$('slots').innerHTML = '<i></i>'.repeat(10);
function draw(at) {
  const s = steps[at], r = s.read ? (dots[s.read - 1].d + (dots[s.read] ? dots[s.read].d : 60)) / 2 : 0;
  $('ring').style.r = r; let taken = 0;
  marks.forEach((m, i) => {
    const p = dots[i], inside = i < s.read, ok = s.any || p.match, pickable = s.got && ok && (s.only || inside) && taken < 10;
    if (pickable) taken++;
    m.setAttribute('class', [s.filter && p.match ? 'm' : '', pickable ? 'got' : '', (s.only && !p.match) || (s.cut && inside && !p.match) ? 'gone' : ''].join(' '));
  });
  [...$('slots').children].forEach((e, i) => e.className = s.got && i < s.got ? 'on' : s.got ? 'miss' : '');
  $('nr').textContent = s.only ? 30 : s.read; $('ng').textContent = s.got || 0; $('ng').style.color = s.got && s.got < 10 ? '#ff9d9d' : '#fff';
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n > 3 ? 6400 : 4800, $('scene'));

// 2. How many of 40 candidates survive. Plain arithmetic: each candidate matches with chance p
const shares = [.5, .3, .2, .1, .05, .02, .01, .005, .002, .001], ROWS = 88932;
const chance = (n, k, p) => { let c = 1; for (let i = 0; i < k; i++) c = c * (n - i) / (i + 1); return c * p ** k * (1 - p) ** (n - k); };
$('forty').innerHTML = '<i></i>'.repeat(40);
function plan() {
  const p = shares[$('n').value], left = 40 * p; let mean = 0; for (let k = 0; k <= 40; k++) mean += Math.min(k, 10) * chance(40, k, p);
  $('nv').textContent = tr('{0}% of the pages', p >= .01 ? Math.round(p * 100) : +(p * 100).toFixed(1));
  [...$('forty').children].forEach((e, i) => e.style.setProperty('--f', Math.max(0, Math.min(1, left - i)) * 100 + '%'));
  $('o1').textContent = mean.toFixed(1); $('o2').textContent = Math.round((1 - p) ** 40 * 100) + '%'; $('o3').textContent = Math.round(10 / p).toLocaleString('en');
  $('on').textContent = tr('With {0} pages, about {1} match this filter. ', ROWS.toLocaleString('en'), Math.round(ROWS * p).toLocaleString('en')) +
    tr(p >= .3 ? 'Enough of the 40 candidates match, so nothing looks wrong.' : p >= .05 ? 'You ask for 10 and get fewer, although plenty of pages match.' : p >= .01 ? 'Most searches now return one result or none.' : 'Almost every search comes back empty. This is where filtering first makes sense.');
}
$('n').oninput = plan; plan();

// 3. Measured with filter_test.py on pgvector 0.8.7 and 1.0.0
$('res').innerHTML = [['1 page in 2', 10, 10], ['1 page in 10', 4, 10], ['1 page in 100', .4, 10], ['1 page in 1,000', 0, 10]].map(([t, a, b]) =>
  `<div><p>${tr('Filter keeps ' + t)}</p><span class="w"><i style="width:${a * 10}%"></i><b>${a.toFixed(1)}</b></span><span><i style="width:${b * 10}%"></i><b>${b.toFixed(1)}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'You ask for 10 pages in Arabic and get 3. The table has thousands of Arabic pages. What happened?', a: 1,
    o: ['The other pages have no embedding', 'The index picked its candidates before the language was checked', 'The embedding model does not read Arabic'],
    y: 'Only 3 of the candidates were in Arabic. The rest of the Arabic pages were never looked at.' },
  { q: 'A filter keeps 50 rows out of a million. What is the simplest good plan?', a: 0,
    o: ['Find those 50 rows first, then compare the question with each one', 'Ask the vector index for more and more candidates', 'Remove the filter and let the model sort it out'],
    y: 'Comparing 50 vectors is very little work, and the result is exact. An ordinary index on the filter column finds the 50 rows.' }]);
}
