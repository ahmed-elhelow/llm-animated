{
const here = document.currentScript.src;
const $ = id => document.getElementById(id);
const chips = (el, list) => list.forEach(t => { const i = document.createElement('i'); i.textContent = t; el.append(i); });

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
  { g: word, t: 'You type one word', d: 'To you, “overbooked” is a single word.' },
  { g: [...word].join(' '), t: 'It starts as ten letters', d: 'The tokenizer begins with the smallest pieces and looks at every pair of neighbours.' },
  ...merges.map(([a, b, r, g], n) => ({ g, hot: a + b, t: `${a} + ${b} becomes ${a + b}`,
    d: n === 0 ? `Of all the pairs here, this one is highest on the ranked list, at number ${r}.` : `Merge ${n + 1} of 7. Number ${r} on the list is the best pair left.` })),
  { g: 'over book ed', done: 1, t: 'No listed pair is left, so it stops', d: 'One word is now three tokens: over, book and ed.' },
  { g: 'over book ed', done: 1, num: 1, t: 'Each token gets its number', d: 'The number is the token’s place in the vocabulary.' },
  { g: 'over book ed', done: 1, num: 1, gone: 1, t: 'The model sees only the numbers', d: 'From here on, the letters are gone.' }];

const fig = $('fig'), W = 44, GAP = 14, svg = (n, a, p) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
const boxes = [...word].map(() => svg('rect', { y: 40, height: 72, rx: 10, width: W, x: 0 }, fig));
const letters = [...word].map(c => { const g = svg('g', {}, fig); svg('text', { y: 89, 'font-size': 36 }, g).textContent = c; return g; });
const nums = [...word].map(() => { const g = svg('g', {}, fig); svg('text', { y: 168, 'font-size': 32, style: 'fill:var(--green)' }, g); return g; });

let at = 0, timer = 0;
function draw() {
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
  $('st').textContent = s.t; $('sd').textContent = s.d; $('seek').value = at;
  $('prev').disabled = at === 0; $('next').disabled = at === steps.length - 1;
}
const stop = () => { clearTimeout(timer); timer = 0; $('play').textContent = at === steps.length - 1 ? 'Replay' : 'Play'; };
function tick() { timer = setTimeout(() => { if (at < steps.length - 1) { at++; draw(); tick(); } else stop(); }, at < 2 || at > 8 ? 3200 : 2600); }
const play = () => { if (at === steps.length - 1) { at = 0; draw(); } $('play').textContent = 'Pause'; tick(); };
$('seek').max = steps.length - 1;
$('play').onclick = () => timer ? stop() : play();
$('prev').onclick = () => { at = Math.max(0, at - 1); draw(); stop(); };
$('next').onclick = () => { at = Math.min(steps.length - 1, at + 1); draw(); stop(); };
$('seek').oninput = e => { at = Number(e.target.value); draw(); stop(); };
draw(); stop();
// Starts by itself the first time it is on screen, unless the reader asked for less motion
const seen = new IntersectionObserver(e => { if (e[0].isIntersecting) { seen.disconnect(); if (at === 0 && !matchMedia('(prefers-reduced-motion:reduce)').matches) play(); } }, { threshold: .8 });
seen.observe(fig);

// 3. Live tokenizer
let encode;
const show = () => {
  const t = encode($('mine').value); $('out').textContent = '';
  chips($('out'), t.slice(0, 2000).map(x => x.text)); $('ids').textContent = t.slice(0, 2000).map(x => x.id).join(' ');
  $('cnt').textContent = t.length + (t.length === 1 ? ' token' : ' tokens');
};
$('load').onclick = async () => {
  $('load').disabled = true; $('cnt').textContent = 'Loading the vocabulary, 2.3 MB…';
  try { encode = await (await import(new URL('../../assets/bpe.js', here))).loadTokenizer(); $('load').hidden = true; show(); $('mine').addEventListener('input', show); }
  catch { $('cnt').textContent = 'The vocabulary did not load. Check your connection and try again.'; $('load').disabled = false; }
};

// 4. Copy
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('py').textContent); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Select the code and copy it'; } setTimeout(() => $('copy').textContent = 'Copy the code', 2000); };

// 5. Questions
const quiz = [
  { q: 'You send the same text to a model that has a different tokenizer. What can change?', a: 1,
    o: ['The meaning of the text', 'The number of tokens, and so the cost', 'Nothing, because a token is always one word'],
    y: 'Each tokenizer has its own vocabulary, so the same text can be cut into fewer or more pieces. The Arabic message above went from 37 tokens to 20.' },
  { q: 'Why can a model get the number of r’s in “ strawberry” wrong?', a: 0,
    o: ['It gets one number for the whole word, not its letters', 'It reads the letters but skips the repeated ones', 'The word is not in its vocabulary'],
    y: 'The word is in the vocabulary, as a single token. The model never receives the letters, so it has to have learned the spelling.' }];
quiz.forEach((z, n) => {
  const f = document.createElement('fieldset'), l = document.createElement('legend'), fb = document.createElement('p');
  l.textContent = z.q; fb.className = 'fb'; fb.setAttribute('role', 'status'); f.append(l);
  z.o.forEach((o, i) => { const b = document.createElement('button'); b.className = 'opt'; b.id = `q${n}-${i}`; b.textContent = o;
    b.onclick = () => { f.querySelectorAll('.opt').forEach(x => x.classList.remove('ok', 'no')); b.classList.add(i === z.a ? 'ok' : 'no'); fb.textContent = i === z.a ? 'Correct. ' + z.y : 'Not this one. Look at the animation again and try another.'; }; f.append(b); });
  f.append(fb); $('quiz').append(f);
});
}
