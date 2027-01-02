{
// What happened comes from Qwen3-4B through Microsoft Agent Framework, with manager_test.py
const ask = 'My lamp arrived broken. Please give me my money back. My email is sara@example.com.';
const managers = { function: 'A function', model: 'A model', magentic: 'A model with a plan (Magentic)' };
const shows = { manager: 'The manager’s last words', refunds: 'The refunds agent’s words' };
// One real run for each manager, word for word. has: the order number, the amount and the day of arrival are all there
const runs = {"function": {"orders": "Order 48213: one desk lamp, delivered 3 days ago.", "manager": {"text": "The group chat has reached the maximum number of rounds.", "has": false, "why": "A fixed sentence. The customer learns nothing."}, "refunds": {"text": "The refund of $45 for order 48213 will arrive in 5 days.", "has": true}}, "model": {"orders": "Order 48213: one desk lamp, delivered 3 days ago.", "manager": {"text": "We've processed the refund for your order. You should receive $45 back in 5 days.", "has": false, "why": "The order number is missing. In nine other runs, no money moved at all."}, "refunds": {"text": "The refund of $45 for order 48213 will arrive in 5 days.", "has": true}}, "magentic": {"orders": "Order 48213: one desk lamp, delivered 3 days ago.", "manager": {"text": "Workflow terminated due to reaching maximum round count.", "has": false, "why": "It never saw that the work was done, and ran into the limit."}, "refunds": {"text": "The refund for Order 48213 has been processed, and $45 is on the way, arriving in 5 days. I hope this resolves your issue and if you have any further questions, feel free to ask.", "has": true}}};
const bars = [["A function, its last words", 0, 1], ["A function, the refunds agent’s words", 9, 0], ["A model, its last words", 0, 1], ["A model, the refunds agent’s words", 1, 1]];
function fill(m, show, ids, at = 9) {
  const r = runs[m], card = (who, name, text, on, now) => `<div class="cd4 ${who}${on ? '' : ' off'}${now ? ' now' : ''}"><h3>${tr(name)}</h3><p${on && who !== 'boss' ? ' dir="ltr" lang="en"' : ''}>${text}</p></div>`;
  const picks = { function: 'Plain code. First orders, then refunds', model: 'Reads the chat, and picks', magentic: 'Writes a plan, and follows it' }[m];
  $(ids.team).innerHTML = card('boss', 'Manager', tr(at === 0 ? 'Picks: orders' : at === 1 ? 'Picks: refunds' : picks), true, at < 2)
    + card('orders', 'Orders agent', at < 1 ? tr('Its turn') : r.orders, true, at === 0) + card('refunds', 'Refunds agent', at < 1 ? '' : at < 2 ? tr('Its turn') : r.refunds.text, at > 0, at === 1);
  const q = s => $(ids.team).querySelector('.' + s), on = { on: true };
  drawPaths($(ids.team), [{ from: q('boss'), to: q('orders'), on: true }, { from: q('boss'), to: q('refunds'), on: at > 0 }]);
  const end = at > 2, shown = r[show]; $(ids.out).className = 'out ' + (end ? shown.has ? 'good' : 'bad' : 'wait'); $(ids.out).dir = end ? 'ltr' : ''; $(ids.out).textContent = end ? shown.text : tr('Nothing yet');
  $(ids.from).textContent = end ? tr(', from {0}', tr(show === 'manager' ? 'the manager' : 'the refunds agent')) : '';
  $(ids.why).textContent = end && shown.why ? tr(shown.why) : '';
}

// 1. The animation
const scenes = [
  { m: 'function', s: 'manager', at: 0, t: 'The manager gets the message', d: 'It picks who works first. Here, the manager is a plain function, and it always picks the orders agent first.' },
  { m: 'function', s: 'manager', at: 1, t: 'Every answer goes back to it', d: 'The orders agent found the order. Its words go to the manager, and the manager picks the refunds agent.' },
  { m: 'function', s: 'manager', at: 2, t: 'The work is done', d: 'The refunds agent sent the money, and wrote a good answer. But the customer hasn’t seen it. The team talks inside.' },
  { m: 'function', s: 'manager', t: 'Only the manager’s words come out', d: 'A function can’t write. So the framework puts in a fixed sentence, and the good answer stays inside.' },
  { m: 'function', s: 'refunds', t: 'Say whose words should come out', d: 'With output_from, the refunds agent’s answer comes out too. Your code sends that one to the customer.' },
  { m: 'model', s: 'manager', t: 'Or let a model be the manager', d: 'In this run it picked well, and wrote the last words itself. But it wrote them in its own way, and the order number got lost.' }];
function draw(at) {
  const s = scenes[at]; fill(s.m, s.s, { team: 'team', out: 'reads', from: 'from', why: 'why' }, s.at);
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
$('ask').textContent = ask; makePlayer(scenes.length, draw, () => 9000, $('scene'));

// 2. Choose a manager, and whose words come out
let m = 'magentic', s = 'manager';
$('vs').innerHTML = Object.keys(managers).map(x => `<button id="v-${x}">${tr(managers[x])}</button>`).join('');
$('ms').innerHTML = Object.keys(shows).map(x => `<button id="m-${x}">${tr(shows[x])}</button>`).join('');
function show() {
  Object.keys(managers).forEach(x => $('v-' + x).setAttribute('aria-pressed', x === m)); Object.keys(shows).forEach(x => $('m-' + x).setAttribute('aria-pressed', x === s));
  fill(m, s, { team: 'rteam', out: 'ra', from: 'rfrom', why: 'rwhy' });
}
Object.keys(managers).forEach(x => $('v-' + x).onclick = () => { m = x; show(); }); Object.keys(shows).forEach(x => $('m-' + x).onclick = () => { s = x; show(); }); show();

// 3. Measured with manager_test.py
$('res').innerHTML = bars.map(([t, n, w]) => `<div class="${w ? 'w' : ''}"><p>${tr(t)}</p><span><i style="width:${n * 10}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'A plain function picks who works next in your group chat. What comes out at the end, if you change nothing?', a: 1,
    o: ['The answer of the last agent', 'A fixed sentence from the framework', 'Nothing'],
    y: 'The manager’s words come out, and a function has none. So the framework says that the chat has ended. Name the agent that should answer with output_from.' },
  { q: 'Every refund needs the same two steps, in the same order. Which one fits best?', a: 2,
    o: ['A model as the manager', 'Magentic, because it makes a plan', 'Edges'],
    y: 'When you can list the steps, write them as edges. A manager that is a model asks it again after every step, and pays for an answer that you already know.' }]);
}
