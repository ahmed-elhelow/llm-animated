{
// 1. The animation. Requests and answers come from SmolLM2-1.7B, run with tool_test.py
const orders = [['48213', 'shipped on Monday'], ['77120', 'still being packed'], ['30954', 'delivered yesterday']];
const checks = ['Is it one of our tools?', 'Is the input in the customer’s message?', 'Is it the right kind of input?'];
const steps = [
  { t: 'Ask the model alone', d: 'It can’t see the orders, so it writes something that sounds likely. It is wrong.', a: 'Your order 77120 has been shipped and is on its way to you.', bad: 1 },
  { t: 'Tell it which tools it can ask for', d: 'Your code adds a description and an example of each tool. This is only text. The model still can’t open anything.', tool: 1 },
  { t: 'The model writes a request', d: 'It picks a tool and copies the number from the message. Nothing has run yet.', tool: 1, m: '77120' },
  { t: 'Your code checks it, then runs it', d: 'The request passes three checks. Then the code looks up the order.', tool: 1, m: '77120', ck: 3, row: 1 },
  { t: 'The result goes into the prompt', d: 'The code calls the model a second time, with the question and what it found.', tool: 1, m: '77120', ck: 3, row: 1, r: 1 },
  { t: 'Now it can answer', d: 'The model turns the result into a sentence for the customer.', tool: 1, m: '77120', ck: 3, row: 1, r: 1, a: 'Your order 77120 is still being packed.' },
  { t: 'Leave out the number, and it makes one up', d: 'It doesn’t ask for the number. It copies 11111 from the example. The check stops it, so your code can ask the customer.', tool: 1, short: 1, m: '11111', ck: 1 }];
$('db').innerHTML = orders.map(o => `<div dir="ltr"><b>${o[0]}</b><span>${o[1]}</span></div>`).join('');
$('ck').innerHTML = checks.map(c => `<li><i></i><span>${tr(c)}</span></li>`).join('');
const rows = [...$('db').children], marks = [...$('ck').children];
function draw(at) {
  const s = steps[at], bad = s.short, hit = x => bad ? `<mark>${x}</mark>` : x;
  const part = (id, cls, html, empty) => { $(id).className = 'part ' + (html ? cls : 'off'); $(id).innerHTML = html || tr(empty); };
  const en = x => `<span dir="ltr" lang="en">${x}</span>`;
  part('pt', 't', s.tool && en(`order_status: Get the status of an order. Input: order_id<small>Example: “Is order ${hit('11111')} on its way?” → order_status, ${hit('11111')}</small>`), 'No tools yet');
  part('pq', 'q', en(s.short ? 'Where is my order?' : 'Where is my order 77120?'));
  part('pm', 'm', s.m && `<code dir="ltr">{"tool": "order_status", "input": "${hit(s.m)}"}</code>`, 'No request yet');
  part('pr', 'r', s.r && en('Tool result: still being packed'), 'No result yet');
  part('pa', s.bad ? 'bad' : 'good', s.a && en(s.a), 'No answer yet');
  ['pt', 'pm'].forEach(id => $(id).classList.toggle('old', !!s.r)); // the second call doesn’t need these two
  rows.forEach((r, i) => r.className = s.row === undefined ? '' : s.row === i ? 'on' : 'dim');
  marks.forEach((m, i) => { const y = s.ck > i, n = bad && i === 1; m.className = n ? 'n' : y ? 'y' : ''; m.firstChild.textContent = n ? '✗' : y ? '✓' : '·'; });
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n > 5 ? 7000 : 5000, $('scene'));

// 2. Real requests for six messages, with two sets of examples in the prompt
const none = '{"tool": "none", "input": ""}', req = (t, i) => `{"tool": "${t}", "input": "${i}"}`;
const run = 'Passes. Run it.', nothing = 'Nothing to run.';
const asks = [
  { q: 'Where is my order 77120?', r: [[req('order_status', '77120'), run, 'The right tool, with the customer’s own number.'], [none, nothing, 'Wrong. The number is right there. One example in the prompt taught it to refuse order questions.']] },
  { q: 'Where is my order?', r: [[req('order_status', '11111'), 'Stopped: the input is not in the message.', 'The number comes from an example in the prompt. Without the check, the customer could hear about someone else’s order.'], [none, nothing, 'Right. Now your code can ask for the order number.']] },
  { q: 'Is the Nova bulb available?', r: [[req('check_stock', 'Nova bulb'), run, 'The right tool and the right product.'], [req('check_stock', 'Nova bulb'), run, 'The right tool and the right product.']] },
  { q: 'Can I bring my broken lamp on March 21?', r: [[req('opening_hours', 'March 21'), 'Stopped: this tool needs a day of the week.', 'The wrong tool. It should be a repair booking. The input is in the message, so only the third check stops it.'], [none, nothing, 'Wrong. This message has all that a repair booking needs.']] },
  { q: 'My lamp stopped working.', r: [[req('order_status', '11111'), 'Stopped: the input is not in the message.', 'The customer wants a repair and gave no date. The model asks about an order from the example.'], [req('book_repair', 'stopped working'), 'Stopped: this tool needs a date.', 'The right tool, but “stopped working” is not a date. The third check stops it.']] },
  { q: 'Tell me a joke.', r: [[req('random_joke', 'true'), 'Stopped: we have no such tool.', 'The model made up a tool.'], ['{"tool": "none", "input": "Tell me a joke."}', nothing, 'Right. No tool is needed here.']] }];
const sets = ['One for each tool', 'Plus two of “none”'];
let ask = 1, set = 0;
$('qs').innerHTML = asks.map((a, i) => `<button id="a${i}" dir="auto">${a.q}</button>`).join('');
$('ps').innerHTML = sets.map((n, i) => `<button id="p${i}">${tr(n)}</button>`).join('');
function show() {
  const r = asks[ask].r[set];
  asks.forEach((_, i) => $('a' + i).setAttribute('aria-pressed', i === ask)); sets.forEach((_, i) => $('p' + i).setAttribute('aria-pressed', i === set));
  $('sa').textContent = r[0]; $('sc').textContent = tr(r[1]); $('sn').textContent = tr(r[2]);
}
asks.forEach((_, i) => $('a' + i).onclick = () => { ask = i; show(); }); sets.forEach((_, i) => $('p' + i).onclick = () => { set = i; show(); });
show();

// 3. Measured with tool_test.py
$('res').innerHTML = [['Complete messages: right tool and right input', 57, ''], ['Nothing to run: it asked for a tool anyway', 59, 'w'], ['Nothing to run: got past the check in code', 0, 'w']].map(([t, n, c]) =>
  `<div class="${c}"><p>${tr(t)}</p><span><i style="width:${n / 60 * 100}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'The model writes a request to look up order 77120. What has happened in the database so far?', a: 1,
    o: ['The order was found', 'Nothing', 'The order was marked as read'],
    y: 'The request is only text. The database is opened when your code decides to run it.' },
  { q: 'A customer asks “Where is my order?” and the model asks for order 11111. What should your code do?', a: 2,
    o: ['Run it, and show whatever comes back', 'Ask the model again until the number changes', 'Not run it, and ask the customer for the number'],
    y: 'The customer never wrote 11111. Code can check that in one line, and the customer is the only one who knows the number.' }]);
}
