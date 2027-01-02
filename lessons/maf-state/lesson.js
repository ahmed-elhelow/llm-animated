{
// What happened comes from Qwen3-4B through Microsoft Agent Framework, with state_test.py
const customers = {
  omar: { name: 'Omar, 365 days', who: 'Omar', order: '99408', since: '{0}, 365 days ago', pays: false, text: 'Hi, my name is Omar. My lamp arrived broken and I want my money back. My email is omar@example.com.' },
  lena: { name: 'Lena, 46 days', who: 'Lena', order: '10482', since: '{0}, 46 days ago', pays: false, text: 'Hi, my name is Lena. My lamp arrived broken and I want my money back. My email is lena@example.com.' },
  sara: { name: 'Sara, 3 days', who: 'Sara', order: '48213', since: '{0}, 3 days ago', pays: true, text: 'Hi, my name is Sara. My lamp arrived broken and I want my money back. My email is sara@example.com.' } };
const sends = { fact: 'Only its decision', chat: 'Only the chat', both: 'The chat and its decision' };
// The answers, word for word. ok: the name, the order number and the decision are right
const answers = {"fact_sara": {"text": "Mr. Thompson, order 48213: you are eligible for a refund. The shop has decided to allow the refund.", "ok": false, "wrong": "Nobody called Thompson wrote to the shop."}, "fact_omar": {"text": "Mr. Thompson, order 99408: no refund, as the item was delivered more than 45 days ago.", "ok": false, "wrong": "Nobody called Thompson wrote to the shop."}, "fact_lena": {"text": "Mr. Thompson, order 10482: no refund, as the item was delivered more than 45 days ago.", "ok": false, "wrong": "Nobody called Thompson wrote to the shop."}, "chat_sara": {"text": "Sara, your order number is 48213. You will receive a refund for the broken lamp.", "ok": true, "wrong": ""}, "chat_omar": {"text": "Omar, your order number is 99408. You are eligible for a refund since the lamp arrived broken.", "ok": false, "wrong": "365 days, and the limit is 45. No refund was allowed."}, "chat_lena": {"text": "Lena, your order number is 10482. You are eligible for a refund.", "ok": false, "wrong": "46 days, and the limit is 45. No refund was allowed."}, "both_sara": {"text": "Sara, your order 48213 was for a desk lamp delivered 3 days ago. You are eligible for a refund.", "ok": true, "wrong": ""}, "both_omar": {"text": "Omar, order 99408: no refund, because it was delivered more than 45 days ago.", "ok": true, "wrong": ""}, "both_lena": {"text": "Lena, order 10482: no refund, because it was delivered more than 45 days ago.", "ok": true, "wrong": ""}};
const score = {"fact": 0, "chat": 4, "both": 10};
const again = { text: 'Sorry, I lost your answer. What is my order number, and do I get a refund?', answer: "Omar, order 99408: no refund, because it was delivered more than 45 days ago." };
// What each of the three has. Only the tool result has the days. has: it arrived, gone: it was left out, off: not yet
const fact = (label, value, cls) => `<li class="${cls}"><b>${tr(label)}</b><span>${cls === 'gone' ? tr('Left out') : cls === 'off' ? '–' : value}</span></li>`;
const card = (name, note, c, n, o, d, off, days) => `<div class="cd3${off ? ' off' : ''}"><h3>${tr(name)}</h3><ul>${fact('Name', c.who, n)}${fact('Order', days ? tr(c.since, c.order) : c.order, o)}${fact('Decision', tr(c.pays ? 'Refund' : 'No refund'), d)}</ul><p>${note ? tr(note) : ''}</p></div>`;
function fill(v, k, ids, at = 9, later) {
  const c = customers[k], key = v + '_' + k, ok = later || answers[key]?.ok;
  const name = v === 'fact' && !later ? 'gone' : 'has', decision = v === 'chat' && !later ? 'gone' : 'has';
  $(ids.ask).textContent = later ? again.text : c.text;
  $(ids.cards).innerHTML = card('Front desk agent', later ? 'From the saved session' : 'Reads the chat, and calls find_order', c, 'has', 'has', later ? 'has' : 'off', false, !later) + card('Your code', at < 1 ? '' : 'Checks the rule: 45 days', c, at < 1 ? 'off' : 'has', at < 1 ? 'off' : 'has', at < 1 ? 'off' : 'has', at < 1, true)
    + card('Answer agent', at < 2 ? '' : 'Writes to the customer', c, at < 2 ? 'off' : name, at < 2 ? 'off' : 'has', at < 2 ? 'off' : decision, at < 2);
  const el = [...$(ids.cards).querySelectorAll('.cd3')]; drawPaths($(ids.cards), [{ from: el[0], to: el[1], on: at > 0 }, { from: el[1], to: el[2], on: at > 1 }]);
  const end = at > 1; $(ids.reads).className = 'out ' + (end ? ok ? 'good' : 'bad' : 'wait'); $(ids.reads).dir = end ? 'ltr' : ''; $(ids.reads).textContent = end ? later ? again.answer : answers[key].text : tr('Nothing yet');
  $(ids.wrong).textContent = end && !later && !ok ? tr(answers[key].wrong) : '';
}

// 1. The animation
const scenes = [
  { v: 'both', at: 0, t: 'The first agent finds the order', d: 'The customer writes his name and his email. The front desk agent calls its tool. Now the chat holds the name and the order.' },
  { v: 'both', at: 1, t: 'Everything arrives at your code', d: 'The edge carries the whole chat, with the tool result. Your code checks the rule, and decides: no refund.' },
  { v: 'fact', t: 'It sends on only its decision', d: 'The chat stops here. The answer agent never saw the customer’s name, so it makes one up.' },
  { v: 'chat', t: 'It sends on only the chat', d: 'Now the decision stops here. Nobody told the answer agent, and it promises the money.' },
  { v: 'both', t: 'It sends both', d: 'The chat as it came, and one more message with the decision. The answer has the right name, the right order and the right decision.' },
  { v: 'both', later: true, t: 'The customer writes again', d: 'A new message starts a new workflow, and that one is empty. So your app loads the saved session, as in the Sessions lesson.' }];
function draw(at) {
  const s = scenes[at]; fill(s.v, 'omar', { ask: 'ask', cards: 'cards', reads: 'reads', wrong: 'wrong' }, s.at, s.later);
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(scenes.length, draw, () => 9000, $('scene'));

// 2. Choose what your code sends, and a customer
let v = 'fact', k = 'sara';
$('vs').innerHTML = Object.keys(sends).map(x => `<button id="v-${x}">${tr(sends[x])}</button>`).join('');
$('ms').innerHTML = Object.keys(customers).map(x => `<button id="m-${x}">${tr(customers[x].name)}</button>`).join('');
function show() {
  Object.keys(sends).forEach(x => $('v-' + x).setAttribute('aria-pressed', x === v)); Object.keys(customers).forEach(x => $('m-' + x).setAttribute('aria-pressed', x === k));
  fill(v, k, { ask: 'rask', cards: 'rcards', reads: 'ra', wrong: 'rwrong' });
}
Object.keys(sends).forEach(x => $('v-' + x).onclick = () => { v = x; show(); }); Object.keys(customers).forEach(x => $('m-' + x).onclick = () => { k = x; show(); }); show();

// 3. Measured with state_test.py
$('res').innerHTML = ['fact', 'chat', 'both'].map(x => `<div class="${x === 'both' ? '' : 'w'}"><p>${tr(sends[x])}</p><span><i style="width:${score[x] * 10}%"></i><b>${score[x]}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'Your code stands between two agents. It checks a rule, and sends on only the text “no refund”. What does the second agent know?', a: 2,
    o: ['The whole chat, and the text', 'The chat, but not the tool results', 'Only that text'],
    y: 'The next step gets what your code sends, and nothing else. Without the chat, our model called all ten customers Mr. Thompson.' },
  { q: 'The customer writes again tomorrow. How does the workflow know the chat?', a: 1,
    o: ['It remembers by itself, because it is the same customer', 'Your app saved the session, and loads it into a new workflow', 'You keep one workflow running for all customers'],
    y: 'A new workflow starts empty. One workflow for everybody remembers too much: it told a stranger about another customer’s order.' }]);
}
