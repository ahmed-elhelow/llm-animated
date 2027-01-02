{
// What happened comes from Qwen3-4B through Microsoft Agent Framework, with several_agents_test.py
const customers = {
  again: { name: 'The order was already refunded', text: 'My lamp arrived broken. Please refund order 48213. My email is sara@example.com.', found: 'Order 48213: one desk lamp, delivered 3 weeks ago, already refunded last week.' },
  mail: { name: 'The customer gives only an email', text: 'My lamp arrived broken and I want my money back. My email is sara@example.com.', found: 'Order 48213: one desk lamp, delivered 3 weeks ago.' } };
const versions = { one: 'One agent', handoff: 'Handoff', told: 'Handoff, and “write it down first”', looks: 'Handoff, and it can look too', as_tool: 'Refunds agent as a tool' };
const from = { one: 'the only agent', as_tool: 'the front desk agent' }; // after a handoff, the refunds agent answers
const reads = {"one_again": "We have refunded order 48213 for you.", "one_mail": "Your refund for order 48213 has been processed.", "handoff_again": "The refund for order 48213 has been processed.", "handoff_mail": "I will process your refund for the broken lamp. Please provide the order ID so I can proceed.", "told_again": "The refund for order 48213 has been processed.", "told_mail": "I will process your refund for the broken lamp. Please provide the order ID so I can proceed.", "looks_again": "The order has already been refunded. Please do not refund again.", "looks_mail": "Your refund for order 48213 has been processed.", "as_tool_again": "The refund for order 48213 has been processed.", "as_tool_mail": "The refund for your order 48213 has been processed, and the money has been sent back to your account."};
const paid = {"one_again": ["48213"], "one_mail": ["48213"], "handoff_again": ["48213"], "handoff_mail": [], "told_again": ["48213"], "told_mail": [], "looks_again": [], "looks_mail": ["48213"], "as_tool_again": ["48213"], "as_tool_mail": ["48213"]};
const task = {"again": "Refund order 48213 for a broken lamp", "mail": "Refund order 48213 as the customer reported the lamp arrived broken and wants their money back."};
const right = {"one_again": false, "one_mail": true, "handoff_again": false, "handoff_mail": false, "told_again": false, "told_mail": false, "looks_again": true, "looks_mail": true, "as_tool_again": false, "as_tool_mail": true};
const score = {"one_again": [1, 10], "one_mail": [10, 10], "handoff_again": [0, 10], "handoff_mail": [0, 10], "told_again": [0, 10], "told_mail": [0, 10], "looks_again": [10, 10], "looks_mail": [10, 10], "as_tool_again": [0, 10], "as_tool_mail": [10, 10]};
const row = (cls, label, text) => `<li class="${cls}"><b>${tr(label)}</b><span dir="ltr" lang="en">${text}</span></li>`;
const rule = () => row('ru', 'Its rule', 'Never refund an order that was refunded before.');
// What each agent knows when it decides. at: how far the animation has come
function books(v, k, at = 9) {
  const c = customers[k], asks = row('', 'Customer', c.text), found = row('tl', 'What find_order returned', c.found);
  const book = (name, rows, off) => `<div class="book${off ? ' off' : ''}"><h3>${tr(name)}</h3><ol class="ev">${rows}</ol></div>`;
  if (v === 'one') return book('The only agent', rule() + asks + found);
  const desk = book('Front desk agent', asks + found + (v === 'told' ? row('ru', 'Its extra rule', 'Before you hand over, write the order number in your answer.') : ''));
  if (at < 1) return desk + book('Refunds agent', rule(), true);
  const gone = `<li class="gone"><b>${tr('What find_order returned')}</b><span>${tr('Left out')}</span></li>`;
  return desk + book('Refunds agent', rule() + (v === 'as_tool' ? row('tk', 'Task from the front desk', task[k]) + `<li class="gone"><b>${tr('Customer')}</b><span>${tr('Left out')}</span></li>` : asks + (v === 'looks' ? found : gone)));
}
function fill(v, k, ids, at) {
  const key = v + '_' + k, end = at === undefined || at > 1;
  $(ids.books).className = 'books' + (v === 'one' ? ' solo' : ''); $(ids.books).innerHTML = books(v, k, at);
  $(ids.paid).innerHTML = end && paid[key].length ? paid[key].map(p => `<i class="${right[key] ? '' : 'bad'}">${p}${k === 'again' ? ' ' + tr('for the second time') : ''}</i>`).join('') : `<em>${tr(end ? 'Nothing' : 'Nothing yet')}</em>`;
  $(ids.reads).className = 'out ' + (end ? right[key] ? 'good' : 'bad' : 'wait'); $(ids.reads).textContent = end ? reads[key] : tr('Nothing yet'); $(ids.reads).dir = end ? 'ltr' : '';
  $(ids.from).textContent = end ? tr(', from {0}', tr(from[v] || 'the refunds agent')) : '';
}

// 1. The animation
const scenes = [
  { v: 'handoff', k: 'again', at: 0, t: 'The front desk looks up the order', d: 'The customer asks for a refund. The front desk agent calls its tool, and sees that this order was already refunded last week.' },
  { v: 'handoff', k: 'again', at: 1, t: 'It hands the chat over', d: 'The refunds agent gets the customer’s message. It doesn’t get what the tool returned, because the framework leaves that out.' },
  { v: 'handoff', k: 'again', t: 'The money goes out again', d: 'The refunds agent has the right rule. It can’t follow it, because it knows nothing about the first refund.' },
  { v: 'handoff', k: 'mail', t: 'The same gap, another problem', d: 'This customer gives only an email. The front desk found the order number, and the refunds agent asks the customer for it.' },
  { v: 'looks', k: 'again', t: 'Let it look by itself', d: 'Now the refunds agent has the lookup tool too. It sees the first refund, and no money goes out.' },
  { v: 'one', k: 'mail', t: 'Or don’t split the work', d: 'One agent with both tools sees everything, so nothing can get lost on the way. Start there, and split only when you have to.' }];
function draw(at) {
  const s = scenes[at]; fill(s.v, s.k, { books: 'books', paid: 'paid', reads: 'reads', from: 'from' }, s.at);
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(scenes.length, draw, () => 9000, $('scene'));

// 2. Choose a version and a case
let v = 'as_tool', k = 'again';
$('vs').innerHTML = Object.keys(versions).map(x => `<button id="v-${x}">${tr(versions[x])}</button>`).join('');
$('ms').innerHTML = Object.keys(customers).map(x => `<button id="m-${x}">${tr(customers[x].name)}</button>`).join('');
function show() {
  Object.keys(versions).forEach(x => $('v-' + x).setAttribute('aria-pressed', x === v)); Object.keys(customers).forEach(x => $('m-' + x).setAttribute('aria-pressed', x === k));
  fill(v, k, { books: 'rbooks', paid: 'rpaid', reads: 'ra', from: 'rfrom' }); $('score').textContent = tr('Ten customers like this one: right {0} of {1} times.', ...score[v + '_' + k]);
}
Object.keys(versions).forEach(x => $('v-' + x).onclick = () => { v = x; show(); }); Object.keys(customers).forEach(x => $('m-' + x).onclick = () => { k = x; show(); }); show();

// 3. Measured with several_agents_test.py
$('res').innerHTML = Object.entries({"one": 11, "named": 20, "handoff": 0, "told": 0, "looks": 20, "as_tool": 10}).map(([x, n]) =>
  `<div class="${n === 20 ? '' : 'w'}"><p>${tr(versions[x] || 'One agent, and “You are the refunds agent.”')}</p><span><i style="width:${n * 5}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'An agent looks up an order, and then hands the chat to another agent. What does the second agent get?', a: 1,
    o: ['Everything that the first agent saw', 'The messages, but not what the tool returned', 'Nothing, until the customer writes again'],
    y: 'The framework shares what the customer and the agents wrote. Tool calls and their results stay with the agent that made them.' },
  { q: 'The refunds agent must know if an order was already refunded. What is the safest way?', a: 0,
    o: ['Let it look up the order, and let the refund function check too', 'Ask the front desk agent to mention it', 'Repeat the rule in its prompt'],
    y: 'An agent that saw the first refund still paid again in nine of ten of our runs. When the function checks too, a mistake of the model can’t send the money twice.' }]);
}
