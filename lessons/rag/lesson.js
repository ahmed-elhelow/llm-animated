{
// 1. The animation. Scores come from all-MiniLM-L6-v2 and answers from SmolLM2-135M, both run with rag.py
const Q = 'How much does a repair cost after two years?';
const pages = [
  { n: 'Returns', s: 0.20, x: 'You can return a lamp within 45 days of delivery. Keep the box. We send the refund to the same card.' },
  { n: 'Delivery', s: 0.16, x: 'Standard delivery takes three working days. Express delivery takes one working day and costs 9 euros.' },
  { n: 'Repairs', s: 0.65, x: 'We repair lamps for free in the first two years. After that, a repair costs 25 euros.' },
  { n: 'Opening hours', s: 0.02, x: 'The shop is open from Monday to Saturday, from 10 in the morning to 7 in the evening.' }];
const steps = [
  { t: 'Ask the model alone', d: 'It never saw this shop’s prices, so it writes something that sounds likely.', a: 'A repair for a lamp shop can range from $20 to $50, …', bad: 1 },
  { t: 'Search the shop’s pages first', d: 'Before the model is called, the app compares the question with every page.', score: 1 },
  { t: 'Take the closest page', d: 'Repairs gets the highest score. This part is the search from the Embeddings lesson.', score: 1, pick: 2 },
  { t: 'Paste it above the question', d: 'The app copies the text of the page into the prompt. The model itself has not changed.', score: 1, pick: 2, put: 2 },
  { t: 'Now the answer is in front of the model', d: 'It reads the page and the question together, and writes the price from the page.', score: 1, pick: 2, put: 2, mark: 1, a: 'A repair costs 25 euros after two years.' },
  { t: 'Paste the wrong page, and it goes wrong', d: 'With the Delivery page, the same model makes up a price again. The search decides what it gets to read.', score: 1, pick: 1, put: 1, a: 'A repair can cost 20 euros, and a repair can take 2 years.', bad: 1 }];
$('pages').innerHTML = pages.map(p => `<div><b>${p.n}</b><span></span><p>${p.x}</p></div>`).join('');
const cards = [...$('pages').children];
function draw(at) {
  const s = steps[at];
  cards.forEach((c, i) => { c.className = s.pick === i ? (s.bad ? 'pick wrong' : 'pick') : s.pick !== undefined ? 'dim' : ''; c.children[1].textContent = s.score ? pages[i].s.toFixed(2) : ''; });
  $('put').className = 'part page' + (s.put === undefined ? ' off' : '') + (s.bad && s.put !== undefined ? ' wrong' : '');
  $('rule').textContent = 'You work for a lamp shop. Answer the question in one short sentence.' + (s.put === undefined ? '' : ' Use only the page.');
  $('put').innerHTML = s.put === undefined ? tr('No page yet') : pages[s.put].x.replace('25 euros', s.mark ? '<mark>25 euros</mark>' : '25 euros');
  $('ans').className = 'ans' + (s.a ? s.bad ? ' bad' : ' good' : ' off'); $('ans').textContent = s.a || tr('Not asked yet');
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n > 3 ? 6000 : 4600, $('scene'));

// 2. Real answers for five questions, each with no page and with each of the four pages
const asks = [
  { q: Q, s: [.20, .16, .65, .02], r: 2, a: ['A repair for a lamp shop can range from $20 to $50, depending on the quality of the work and the time of the repair.', 'You can return a lamp within 45 days of delivery. Keep the box. We send the refund to the same card.', 'A repair can cost 20 euros, and a repair can take 2 years.', 'A repair costs 25 euros after two years.', 'A repair can cost anywhere from 20 to 30 dollars, depending on the type of lamp and the type of repair you’re doing.'] },
  { q: 'How much does express delivery cost?', s: [.20, .69, .20, .17], r: 1, a: ['The price of express delivery varies greatly depending on the location and type of delivery.', 'You can return a lamp within 45 days of delivery. We send the refund to the same card.', 'The answer is 9 euros.', 'You work for a lamp shop. You repair lamps for free in the first two years. After that, a repair costs 25 euros.', 'The price of express delivery varies depending on the location and type of the shop.'] },
  { q: 'How many days do I have to return a lamp?', s: [.81, .24, .48, .21], r: 0, a: ['I’m sorry, I’m unable to provide a specific number of days.', 'You can return a lamp within 45 days of delivery.', 'A: 3 The answer is 3.', 'You can return a lamp in 2 days.', 'You can return a lamp in 10 days, not 10 days.'] },
  { q: 'Is the shop open on Sunday?', s: [.13, .20, .03, .81], r: 3, a: ['The lamp shop is open on Sunday, but I’m not sure if I can find the exact date.', 'The shop is open on Sunday.', 'No, the shop is not open on Sunday.', 'No, the shop is not open on Sunday.', 'No, the shop is not open on Sunday.'], lucky: [1, 2] },
  { q: 'How much does a new bulb cost?', s: [.31, .16, .60, .04], r: -1, a: ['A new bulb is a luxury item, but a new bulb is a luxury item, and a new bulb is a luxury item, …', 'You can return a lamp within 45 days of delivery. Keep the box. We send the refund to the same card.', 'A new bulb costs 9 euros.', 'A new lamp is 25 euros.', 'A new bulb costs 1.00 dollars.'] }];
let ask = 0, sent = 3;
$('qs').innerHTML = asks.map((a, i) => `<button id="a${i}" dir="auto">${a.q}</button>`).join('');
$('ps').innerHTML = ['No page', ...pages.map(p => p.n)].map((n, i) => `<button id="p${i}"></button>`).join('');
function show() {
  const a = asks[ask], best = a.s.indexOf(Math.max(...a.s)), ok = sent - 1 === a.r;
  asks.forEach((_, i) => $('a' + i).setAttribute('aria-pressed', i === ask));
  ['No page', ...pages.map(p => p.n)].forEach((n, i) => { $('p' + i).textContent = i ? `${n} ${a.s[i - 1].toFixed(2)}` : tr(n); $('p' + i).setAttribute('aria-pressed', i === sent); });
  $('sp').textContent = sent ? pages[sent - 1].x : tr('Nothing. The model only gets the question.');
  $('sa').textContent = a.a[sent];
  $('sn').textContent = tr(a.r < 0 ? (sent - 1 === best ? 'No page has this price, but the search still picks the closest one, and the model takes a number from it.' : 'No page has this price. The model should say so, and it doesn’t.')
    : ok ? 'This page has the answer, and the model used it. The search picks this page too.'
    : (a.lucky || []).includes(sent - 1) ? 'The right answer, by luck. Nothing in this page says when the shop is open.'
    : sent ? 'This page doesn’t have the answer. The model gives no sign that anything is missing.' : 'The model has nothing to read about this shop.');
}
asks.forEach((_, i) => $('a' + i).onclick = () => { ask = i; sent = asks[i].s.indexOf(Math.max(...asks[i].s)) + 1; show(); });
[0, 1, 2, 3, 4].forEach(i => $('p' + i).onclick = () => { sent = i; show(); });
show();

// 3. Measured on SQuAD 2.0 with rag_test.py
$('res').innerHTML = [['No passage', 15, 'w'], ['A passage from another article', 9, 'w'], ['The closest passage, found by search', 86, ''], ['The right passage', 116, '']].map(([t, n, c]) =>
  `<div class="${c}"><p>${tr(t)}</p><span><i style="width:${n / 300 * 100}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'The shop changes its repair price. What has to be updated for RAG to give the new price?', a: 1,
    o: ['The model has to be trained again', 'The page, and its saved embedding', 'The question the customer types'],
    y: 'The model reads the page at the moment of the question. We changed 25 to 40 in the page, and the same model answered 40 euros.' },
  { q: 'A RAG bot gives a wrong price. What do you check first?', a: 0,
    o: ['Which page was put in the prompt', 'How many tokens the answer has', 'Whether the temperature is high enough'],
    y: 'If the right page was not there, the problem is in the search, and a better model won’t fix it. If it was there, look at the prompt and the model.' }]);
}
