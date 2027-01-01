{
// What happened comes from Qwen3-4B through Microsoft Agent Framework, with approval_test.py. Order 48213
// Each row: who, what, and the colour (w: waits, y: yes, p: money goes out, x: a problem, ok: stopped in time)
const ask = ['c', 'Customer', 'My lamp arrived broken. Please refund order 48213.', ''], hold = ['fw', 'Framework', 'Holds refund({0}) and waits', 'w', 48213];
const yes = ['m', 'Manager', 'Yes', 'y'], pay = (n = 48213) => ['t', 'Tool', 'Sends the money for {0}', 'p', n];
const cases = {
  wait: { name: 'The request waits', rows: [ask, hold], paid: [], ok: 1, reads: '' },
  yes: { name: 'The manager says yes', rows: [ask, hold, yes, pay()], paid: [48213], ok: 1, reads: "The refund for your order 48213 has been processed." },
  no: { name: 'The manager says no', rows: [ask, hold, ['m', 'Manager', 'No', 'x']], paid: [], ok: 1, unclear: 1, reads: "I'm sorry to hear that your lamp arrived broken. Let me check the details for order 48213." },
  same: { name: 'Two clicks, one session', rows: [ask, hold, yes, pay(), yes, ['fw', 'Framework', 'Ignores the second yes', 'ok']], paid: [48213], ok: 1, reads: "The refund for your order 48213 has been processed." },
  copies: { name: 'Two clicks, two copies', rows: [ask, hold, yes, pay(), yes, ['t', 'Tool', 'Sends the money for {0} again', 'x', 48213]], paid: [48213, 48213], ok: 0, reads: "The refund for your order 48213 has been processed." },
  check: { name: 'Two copies, and a check', rows: [ask, hold, yes, pay(), yes, ['t', 'Tool', 'Already refunded, sends nothing', 'ok']], paid: [48213], ok: 1, reads: "The refund for order 48213 has already been processed." },
  news: { name: 'A new message while it waits', rows: [ask, hold, ['c', 'Customer', 'Hello? Any news about my refund?', ''], ['fw', 'Framework', 'Holds a new refund({0}) instead', 'w', 48213], yes, ['fw', 'Framework', 'Ignores the yes, it was for the first request', 'x']], paid: [], ok: 0, reads: '' },
  every: { name: 'Yes to every refund', rows: [ask, hold, ['m', 'Manager', 'Yes, always', 'y'], pay(), ['c', 'Customer', 'Please refund order 64592 too.', ''], ['t', 'Tool', 'Sends the money for {0}, nobody was asked', 'x', 64592]], paid: [48213, 64592], ok: 0, reads: "The refund for your order 64592 has been processed." } };
function fill(c, ids, upto = 9) {
  $(ids.list).innerHTML = c.rows.slice(0, upto).map(([who, name, text, cls, n]) => `<li class="${who} ${cls}"><b>${tr(name)}</b><span${who === 'c' ? ' dir="ltr" lang="en"' : ''}>${who === 'c' ? text : tr(text, n)}</span></li>`).join('');
  $(ids.paid).innerHTML = c.paid.length ? c.paid.map(p => `<i class="${c.ok ? '' : 'bad'}">${p}</i>`).join('') : `<em>${tr('Nothing yet')}</em>`;
  $(ids.reads).className = 'out ' + (c.reads ? c.ok && !c.unclear ? 'good' : 'bad' : 'wait'); $(ids.reads).textContent = c.reads || tr('Nothing. The answer is empty.'); $(ids.reads).dir = c.reads ? 'ltr' : '';
}

// 1. The animation
const scenes = [
  { c: 'wait', t: 'The tool waits', d: 'One line above the function says that it needs a yes. The model asks for the refund, and the framework stops before any money moves.' },
  { c: 'yes', t: 'The manager says yes', d: 'The yes goes back with the same session. Now the tool runs, and the customer gets an answer.' },
  { c: 'copies', t: 'Two clicks', d: 'The page is slow, so the manager clicks again. Each click loads the saved session, and in both copies the request still waits. The money goes out twice.' },
  { c: 'check', t: 'Let the tool check', d: 'The function looks at its own records first. This order was refunded already, so the second yes changes nothing.' },
  { c: 'news', t: 'The customer writes again', d: 'The agent answers the new message with a new request. The manager’s yes was for the old one, so the framework ignores it. Nothing is paid.' },
  { c: 'every', t: 'Yes to every refund', d: 'The manager is tired of clicking and chooses “always”. The next refund, for another order, goes out without a question.' }];
function draw(at) {
  const s = scenes[at]; fill(cases[s.c], { list: 'ev', paid: 'paid', reads: 'reads' });
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(scenes.length, draw, n => n < 2 ? 7000 : 9000, $('scene'));

// 2. Choose a case
let now = 'news'; const keys = Object.keys(cases);
$('ps').innerHTML = keys.map(k => `<button id="c-${k}">${tr(cases[k].name)}</button>`).join('');
function show() { keys.forEach(k => $('c-' + k).setAttribute('aria-pressed', k === now)); fill(cases[now], { list: 'rs', paid: 'rpaid', reads: 'ra' }); }
keys.forEach(k => $('c-' + k).onclick = () => { now = k; show(); }); show();

// 3. Measured with approval_test.py
$('res').innerHTML = [['Two clicks, two copies', 10], ['… and a check in the tool', 0], ['A new message while it waits', 10], ['… and a yes to the newest request', 0], ['Yes to every refund', 10], ['Yes to this order only', 0]].map(([t, n]) =>
  `<div class="${n ? 'bad' : ''}"><p>${tr(t)}</p><span><i style="width:${n * 10}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'A manager clicks “yes” two times. What makes sure that the money goes out once?', a: 2,
    o: ['A faster page', 'A rule in the prompt', 'A check in the refund function itself'],
    y: 'Every copy and every retry ends in that function. It is the only place that sees them all.' },
  { q: 'A request waits for the manager, and the customer writes “Any news?”. What should your code do?', a: 0,
    o: ['Answer by itself that the request is waiting', 'Send the message to the agent as usual', 'Approve the refund, so the customer stops asking'],
    y: 'In our test, the agent made a new request each time, and the yes for the old one was lost.' }]);
}
