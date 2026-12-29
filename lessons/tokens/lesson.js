{
const here = document.currentScript.src;
// The words. The Arabic page loads its own from ar/lessons/tokens/text.js
const T = window.lessonText || {
  start: ['You type one word', 'To you, “overbooked” is a single word.'],
  letters: ['It starts as ten letters', 'The tokenizer begins with the smallest pieces and looks at every pair of neighbours.'],
  merge: (a, b) => `${a} + ${b} becomes ${a + b}`,
  first: r => `Of all the pairs here, this one is highest on the ranked list, at number ${r}.`,
  later: (n, r) => `Merge ${n} of 7. Number ${r} on the list is the best pair left.`,
  stop: ['No listed pair is left, so it stops', 'One word is now three tokens: over, book and ed.'],
  number: ['Each token gets its number', 'The number is the token’s place in the vocabulary.'],
  gone: ['The model sees only the numbers', 'From here on, the letters are gone.'],
  count: n => n + (n === 1 ? ' token' : ' tokens'),
  loading: 'Loading the vocabulary, 2.3 MB…',
  failed: 'The vocabulary did not load. Check your connection and try again.',
  quiz: [
    { q: 'You send the same text to a model that has a different tokenizer. What can change?',
      o: ['The meaning of the text', 'The number of tokens, and so the cost', 'Nothing, because a token is always one word'],
      y: 'Each tokenizer has its own vocabulary, so the same text can be cut into fewer or more pieces. The Arabic message above went from 37 tokens to 20.' },
    { q: 'Why can a model get the number of r’s in “ strawberry” wrong?',
      o: ['It gets one number for the whole word, not its letters', 'It reads the letters but skips the repeated ones', 'The word is not in its vocabulary'],
      y: 'The word is in the vocabulary, as a single token. The model never receives the letters, so it has to have learned the spelling.' }] };

// 1. The two messages, cut exactly as the tokenizer cuts them
chips($('en'), ['I',' was',' charged',' twice',' for',' my',' order','.',' Please',' send',' me',' a',' refund','.']);
chips($('ar'), ['تم',' خص','م',' الم','بلغ',' مرت','ين',' على',' طل','بي','.',' من',' فض','لك',' أ','عد',' لي',' الم','بلغ','.']);
$('old').innerHTML = '<u></u>'.repeat(37);

// 2. The animation. Each merge is [left piece, right piece, its rank in the vocabulary, groups after the merge]
const merges = [
  ['e','r',259,'o v er b o o k e d'], ['e','d',295,'o v er b o o k ed'], ['v','er',445,'o ver b o o k ed'],
  ['o','k',525,'o ver b o ok ed'], ['o','ok',762,'o ver b ook ed'], ['o','ver',2898,'over b ook ed'], ['b','ook',3092,'over book ed']];
const word = 'overbooked', ids = { over: 2898, book: 3092, ed: 295 };
const steps = [
  { g: word, say: T.start },
  { g: [...word].join(' '), say: T.letters },
  ...merges.map(([a, b, r, g], n) => ({ g, hot: a + b, say: [T.merge(a, b), n === 0 ? T.first(r) : T.later(n + 1, r)] })),
  { g: 'over book ed', done: 1, say: T.stop },
  { g: 'over book ed', done: 1, num: 1, say: T.number },
  { g: 'over book ed', done: 1, num: 1, gone: 1, say: T.gone }];

const fig = $('fig'), W = 44, GAP = 14, svg = (n, a, p) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
const boxes = [...word].map(() => svg('rect', { y: 40, height: 72, rx: 10, width: W, x: 0 }, fig));
const letters = [...word].map(c => { const g = svg('g', {}, fig); svg('text', { y: 89, 'font-size': 36 }, g).textContent = c; return g; });
const nums = [...word].map(() => { const g = svg('g', {}, fig); svg('text', { y: 168, 'font-size': 32, style: 'fill:var(--green)' }, g); return g; });

function draw(at) {
  const s = steps[at], groups = s.g.split(' '), total = word.length * W + (groups.length - 1) * GAP;
  let x = (640 - total) / 2, k = 0;
  groups.forEach((g, gi) => {
    [...g].forEach((_, j) => {
      const i = k + j, first = j === 0, w = g.length * W;
      boxes[i].style.x = x + (first ? 0 : j * W) + 'px'; boxes[i].style.width = (first ? w : W) + 'px';
      boxes[i].style.opacity = first ? 1 : 0;
      boxes[i].style.fill = s.gone ? '#14214a' : g === s.hot ? '#a8660a' : s.done ? (gi % 2 ? '#5b46ad' : '#284a94') : '#202e5c';
      letters[i].style.transform = `translate(${x + (j + .5) * W}px,0)`; letters[i].style.opacity = s.gone ? 0 : 1;
      nums[i].style.transform = `translate(${x + w / 2}px,${s.gone ? -80 : s.num ? 0 : -20}px)`;
      nums[i].style.opacity = first && s.num ? 1 : 0;
      if (first) nums[i].firstChild.textContent = ids[g] || '';
    });
    x += g.length * W + GAP; k += g.length;
  });
  [$('st').textContent, $('sd').textContent] = s.say;
}
makePlayer(steps.length, draw, n => n < 2 || n > 8 ? 3200 : 2600, fig);

// 3. Live tokenizer
let encode;
const show = () => {
  const t = encode($('mine').value); $('out').textContent = '';
  chips($('out'), t.slice(0, 2000).map(x => x.text)); $('ids').textContent = t.slice(0, 2000).map(x => x.id).join(' ');
  $('cnt').textContent = T.count(t.length);
};
$('load').onclick = async () => {
  $('load').disabled = true; $('cnt').textContent = T.loading;
  try { encode = await (await import(new URL('../../assets/bpe.js', here))).loadTokenizer(); $('load').hidden = true; show(); $('mine').addEventListener('input', show); }
  catch { $('cnt').textContent = T.failed; $('load').disabled = false; }
};

// 4. Questions
makeQuiz(T.quiz.map((z, i) => ({ ...z, a: [1, 0][i] })));
}
