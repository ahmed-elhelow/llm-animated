{
// 1. The animation. Scores come from all-MiniLM-L6-v2 and answers from SmolLM2-135M, for each way to cut this page
const DOC = `# Lamp shop guide

## Returns
You can return a lamp within 45 days of delivery. Keep the box. We send the refund to the same card.

## Repairs
We repair lamps for free in the first two years. After that, a repair costs 25 euros. Bring the receipt, or a photo of it.

## Delivery
Standard delivery takes three working days. Express delivery takes one working day and costs 9 euros.

## Opening hours
The shop is open from Monday to Saturday, from 10 in the morning to 7 in the evening.`;
const every = (t, n, o = 0) => { const r = []; for (let i = 0; i < t.length; i += n - o) r.push([i, Math.min(i + n, t.length)]); return r; };
const byHeading = t => { const at = [0, ...[...t.matchAll(/\n\n(?=## )/g)].map(m => m.index + 2)]; return at.map((a, i) => [a, i < at.length - 1 ? at[i + 1] - 2 : t.length]); };
// Joins whole paragraphs until the next one would not fit
const byParagraph = (t, n) => { const r = []; let at = 0; t.split('\n\n').forEach(p => { const e = at + p.length, l = r[r.length - 1]; if (l && e - l[0] <= n) l[1] = e; else r.push([at, e]); at = e + 2; }); return r; };
const text = (t, c) => t.slice(c[0], c[1]);

const cut110 = every(DOC, 110), lap = every(DOC, 110, 30), heads = byHeading(DOC);
const steps = [
  { c: [[0, DOC.length]], t: 'One page of a shop’s guide', d: 'This page is short, and you could send all of it. A real manual has hundreds of pages, so a search needs smaller pieces.' },
  { c: cut110, t: 'Cut after every 110 characters', d: 'It is the simplest way: count, cut, repeat. Each color is one chunk. Look at where the repair price ends up.' },
  { c: cut110, pick: 1, s: 0.55, t: 'The search picks a chunk', d: 'It is the right part of the page, but the chunk stops in the middle of the price.' },
  { c: cut110, pick: 1, s: 0.55, a: 'A repair costs 2 dollars.', bad: 1, t: 'The model reads what it was given', d: 'The chunk says “a repair costs 2”. The rest of the number is in the next chunk, and the model never saw it.' },
  { c: lap, pick: 2, s: 0.70, a: 'A repair costs 2 euros.', bad: 1, t: 'Let the chunks overlap', d: 'Each chunk repeats the last 30 characters of the one before, in yellow. Now the price is whole, but the chunk still starts mid-sentence, and this small model still gets it wrong.' },
  { c: heads, t: 'Cut at the headings instead', d: 'The page already says where each topic starts. Now every chunk is about one thing.' },
  { c: heads, pick: 2, s: 0.58, a: 'A repair costs 25 euros after two years.', t: 'The same search, the same model', d: 'The chunk has its heading, the full rule and the full price.' }];
function paint(el, t, chunks, pick) {
  const edges = [...new Set(chunks.flat())].sort((a, b) => a - b); el.textContent = '';
  edges.slice(0, -1).forEach((a, i) => {
    const b = edges[i + 1], own = chunks.map((c, k) => c[0] <= a && b <= c[1] ? k : -1).filter(k => k >= 0), s = document.createElement('span');
    s.textContent = t.slice(a, b);
    s.className = !own.length ? '' : (own.length > 1 ? 'lap' : chunks.length > 1 ? 'c' + own[0] % 5 : 'one') + (pick === undefined ? '' : own.includes(pick) ? ' pick' : ' dim');
    el.append(s);
  });
}
function draw(at) {
  const s = steps[at];
  paint($('doc'), DOC, s.c, s.pick);
  $('n').textContent = s.c.length === 1 ? tr('Not cut yet') : tr('{0} chunks', s.c.length);
  $('got').className = 'out2' + (s.pick === undefined ? ' off' : ''); $('got').textContent = s.pick === undefined ? tr('Not searched yet') : text(DOC, s.c[s.pick]);
  $('sc').textContent = s.pick === undefined ? '' : s.s.toFixed(2);
  $('ans').className = 'ans' + (s.a ? s.bad ? ' bad' : ' good' : ' off'); $('ans').textContent = s.a || tr('Not asked yet');
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n === 4 ? 8000 : 5400, $('scene'));

// 2. Add one line and see which chunks change. This runs in the page
const LINE = 'We reviewed this page in December 2026.';
const ways = [{ n: 'Every 110 characters', f: t => every(t, 110) }, { n: 'By paragraph, up to 200', f: t => byParagraph(t, 200) }, { n: 'By heading', f: byHeading }];
const spots = [{ n: 'At the top', i: DOC.indexOf('\n\n## Returns') }, { n: 'In the middle', i: DOC.indexOf('\n\n## Delivery') }, { n: 'At the end', i: DOC.length }];
let way = 0, spot = 0;
$('ws').innerHTML = ways.map((w, i) => `<button id="w${i}">${tr(w.n)}</button>`).join(''); $('ls').innerHTML = spots.map((s, i) => `<button id="l${i}">${tr(s.n)}</button>`).join('');
function edit() {
  const old = new Set(ways[way].f(DOC).map(c => text(DOC, c))), i = spots[spot].i, t = DOC.slice(0, i) + '\n\n' + LINE + DOC.slice(i), now = ways[way].f(t);
  $('ed').innerHTML = now.map(() => '<div><b></b><p dir="ltr"></p></div>').join(''); let fresh = 0;
  now.forEach((c, k) => { const s = text(t, c), isNew = !old.has(s), d = $('ed').children[k]; fresh += isNew; d.className = isNew ? 'new' : ''; d.children[0].textContent = tr(isNew ? 'Changed' : 'Same'); d.children[1].textContent = s; });
  $('en').textContent = tr(fresh === 1 ? '{0} of {1} chunks changed, so it needs a new embedding.' : '{0} of {1} chunks changed, so {0} need a new embedding.', fresh, now.length) + (way === 0 && spot === 0 ? tr(' Every cut after the new line moved.') : '');
  ways.forEach((_, k) => $('w' + k).setAttribute('aria-pressed', k === way)); spots.forEach((_, k) => $('l' + k).setAttribute('aria-pressed', k === spot));
}
ways.forEach((_, k) => $('w' + k).onclick = () => { way = k; edit(); }); spots.forEach((_, k) => $('l' + k).onclick = () => { spot = k; edit(); });
edit();

// 3. Measured on SQuAD 2.0 with size_test.py
$('res').innerHTML = [[100, 654], [250, 818], [500, 822], [1000, 779], [2000, 504]].map(([s, n]) =>
  `<div class="${n > 800 ? '' : 'w'}"><p>${tr('Up to {0} characters', s.toLocaleString('en'))}</p><span><i style="width:${n / 10}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'A chunk ends with “After that, a repair costs 2”. What fixes the cause?', a: 2,
    o: ['A larger language model', 'A lower temperature', 'Cutting where the text has its own breaks'],
    y: 'The rest of the price is not in the chunk, so no model can read it there. Headings and paragraphs are natural places to cut.' },
  { q: 'You send 2,000 characters per question. Why can chunks of 2,000 characters do worse than chunks of 500?', a: 0,
    o: ['Only one chunk fits, so one wrong pick loses the answer', 'Longer chunks have no embedding', 'The model charges more for longer chunks'],
    y: 'With 500, about four chunks fit, so the search gets four tries for the same amount of text.' }]);
}
