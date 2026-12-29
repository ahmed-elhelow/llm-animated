{
// Real answers from SmolLM2-135M for every mix of the five chunks. Position k holds the mix whose bits are set in k
const SAVED = {
  two: ["", "A gift card is a type of credit card that can be redemitted, but it's not a credit card.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months, which is 1 year.", "A gift card is a type of credit card that can be used to pay for things, but it is not a credit …", "A gift card is valid for 6 months.", "A gift card is valid for 30 months, which is 1 year.", "A gift card is valid for 30 months, not 65 weeks.", "A gift card is a type of credit card that can be used for various purposes, including a gift card. It is …", "A gift card is a type of credit card that can be used for a wide range of activities, but it must be …", "A gift card is valid for 30 months.", "A gift card is valid for 23 months.", "A gift card is valid for 23 months.", "A gift card is valid for 23 months.", "A gift card is valid for 30 months, not 1 year.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months."],
  one: ["", "A gift card is a type of credit card that can be redemitted, but it's not a credit card.", "A gift card is a type of credit card that can be redemitted for a fee. A gift card is a type …", "A gift card is valid for 12 months.", "A gift card is a type of credit card that can be used to pay for things, but it is not a credit …", "A gift card is valid for 6 months.", "A gift card is valid for 80 days, and a tracking link is sent by email.", "A gift card is valid for 6 months.", "A gift card is a type of credit card that can be used for various purposes, including a gift card. It is …", "A gift card is a type of credit card that can be used for a wide range of activities, but it must be …", "A gift card is valid for 23 months.", "A gift card is valid for 23 months.", "A gift card is valid for 23 months.", "A gift card is valid for 23 months.", "A gift card is valid for 23 months.", "A gift card is valid for 23 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months.", "A gift card is valid for 30 months."] };
const FACT = 'A gift card is valid for 30 months.';
const chunks = [['Refunds', 'Customers have 53 days to ask for a refund.'], ['Delivery', 'Standard delivery takes 80 days.', 1], ['Repairs', 'A repair takes 65 weeks.'], ['Warranty', 'The lamp warranty lasts 23 months.'], ['Gift cards', 'Gift cards can be used online and in the shop.', 1]];
const wrong = a => a.includes('30 months');

// 1. The animation
const steps = [
  { mix: 31, t: 'The answer is wrong', d: 'The real rule is 12 months. Five chunks went into the prompt. Which one caused it?' },
  { mix: 30, cut: 0, seen: 1, t: 'Remove chunk 1 and ask again', d: 'Same answer. So chunk 1 looks innocent.' },
  { mix: 29, cut: 1, seen: 2, t: 'Remove chunk 2', d: 'Still the same, although chunk 2 has the wrong fact. Chunk 5 has it as well, and it is still there.' },
  { mix: 15, cut: 4, seen: 5, t: 'All five tried, and nothing changed', d: 'Each time, the other copy was still in the prompt. Removing one chunk can’t show you this.' },
  { mix: 1, keep: 0, seen: 1, alone: 1, t: 'Now turn it around: ask with one chunk alone', d: 'With only chunk 1, the model doesn’t say 30 months.' },
  { mix: 2, keep: 1, seen: 2, alone: 1, t: 'Chunk 2 alone gives the wrong answer', d: 'It does this without any help, so it is one of the sources.' },
  { mix: 16, keep: 4, seen: 5, alone: 1, done: 1, t: 'So does chunk 5', d: 'Two chunks carry the same wrong fact. If you fix only one, the wrong answer stays.' }];
$('cks').innerHTML = chunks.map((c, i) => `<div${c[2] ? ' class="f"' : ''}><b>Chunk ${i + 1}</b><p>${c[2] ? '<mark>' + FACT + '</mark> ' : ''}${c[1]}</p><small></small></div>`).join('');
const cards = [...$('cks').children];
function draw(at) {
  const s = steps[at], a = SAVED.two[s.mix];
  cards.forEach((e, i) => {
    e.className = (s.mix >> i & 1 || (s.done && chunks[i][2]) ? '' : 'gone ') + (s.done && chunks[i][2] ? 'src' : '');
    const r = i < (s.seen || 0) ? wrong(SAVED.two[s.alone ? 1 << i : 31 & ~(1 << i)]) : null;
    e.children[2].textContent = r === null ? '' : tr(s.alone ? r ? '30 months' : 'no match' : r ? 'same answer' : 'changed'); e.children[2].className = s.alone && r ? 'bad' : '';
  });
  $('md').textContent = tr(s.alone ? 'Ask with one chunk alone' : at ? 'Remove one chunk, ask again' : 'All five chunks in the prompt');
  $('ans').textContent = a; $('ans').className = 'ans ' + (wrong(a) ? 'bad' : 'no');
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n === 0 ? 5600 : 6000, $('scene'));

// 2. Choose the chunks yourself
let mix = 31, copies = 'two';
$('cs').innerHTML = `<button id="c2">${tr('In two chunks')}</button><button id="c1">${tr('In one chunk')}</button>`;
$('tg').innerHTML = chunks.map((c, i) => `<button id="t${i}"><b>${i + 1}. ${c[0]}</b><span></span></button>`).join('');
function show() {
  const has = i => i === 4 || (i === 1 && copies === 'two');
  chunks.forEach((c, i) => { const b = $('t' + i), on = mix >> i & 1; b.setAttribute('aria-pressed', !!on); b.children[1].innerHTML = (has(i) ? '<mark>' + FACT + '</mark> ' : '') + c[1]; });
  const a = SAVED[copies][mix], n = [0, 1, 2, 3, 4].filter(i => mix >> i & 1).length;
  $('ta').textContent = n ? a : tr('No chunks chosen.'); $('ta').className = 'ans ' + (n && wrong(a) ? 'bad' : 'no');
  const left = [0, 1, 2, 3, 4].filter(i => has(i) && mix >> i & 1).length;
  $('tn').textContent = tr(!n ? 'Turn on at least one chunk.' : wrong(a) ? left > 1 ? 'Both copies are in the prompt. Take one out and see if it helps.' : n === 1 ? 'This chunk gives the wrong answer alone. You found a source.' : 'One copy of the wrong fact is enough.'
    : left ? 'The wrong fact is in the prompt, and this time the model picked another number. One changed answer is not proof.' : a.includes('23 months') ? 'The wrong fact is gone, and the model took 23 months from the warranty instead. A changed answer is not a right answer.' : 'No chunk here says how long a gift card is valid.');
  $('c2').setAttribute('aria-pressed', copies === 'two'); $('c1').setAttribute('aria-pressed', copies === 'one');
}
chunks.forEach((_, i) => $('t' + i).onclick = () => { mix ^= 1 << i; show(); });
$('c2').onclick = () => { copies = 'two'; mix = 31; show(); }; $('c1').onclick = () => { copies = 'one'; mix = 31; show(); }; show();

// 3. Measured with trace_test.py
const bars = (id, list) => $(id).innerHTML = list.map(([t, n, c]) => `<div class="${c}"><p>${tr(t)}</p><span><i style="width:${n}%"></i><b>${n}</b></span></div>`).join('');
bars('r1', [['Remove one chunk', 70, 'w'], ['Ask with one alone', 90, '']]); bars('r2', [['Remove one chunk', 8, 'w'], ['Ask with one alone', 82, '']]);

// 4. Questions
makeQuiz([
  { q: 'You remove each chunk in turn, and the wrong answer never changes. What is the best next step?', a: 1,
    o: ['Blame the model, since no chunk matters', 'Ask again with each chunk alone', 'Raise the temperature and try again'],
    y: 'The fact may be in two chunks. Asking with one alone shows every chunk that can produce the answer.' },
  { q: 'Two chunks give the wrong answer alone. You correct one of them. What happens?', a: 2,
    o: ['The answer is fixed', 'The model forgets both', 'The other one can still give the wrong answer'],
    y: 'Fix the source document, and then every chunk that was cut from it.' }]);
}
