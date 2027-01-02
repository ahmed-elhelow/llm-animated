{
// What happened comes from Qwen3-4B, Microsoft Agent Framework and Azure Functions, with full_test.py
const wrong = ["key_dies", "key_twice", "one_two", "person_no", "rules_before", "rules_old", "state_dies", "state_wait"];
const names = { all: 'Nothing: all the parts', one: 'The check on what the model read', rules: 'The rules in code', person: 'The person', key: 'The payment key', state: 'The saved state' };
const parts = ['The model reads', 'Code checks it', 'Rules', 'A person', 'Refund', 'Email'], out = { one: 1, rules: 2, person: 3 };
// Each kind of customer: name, message, and for each part what it does (off: not reached, stop: it ends the refund here)
const off = ['', 'off'], ok = ['One order'], yes = ['Says yes'], sent = ['Sent'], allowed = ['Allowed'], paid = ['Paid once'];
const customers = {
  normal: { name: 'A normal request', text: 'My lamp arrived broken. Please refund order 48213.', does: [['48213'], ok, allowed, yes, paid, sent], good: 'Paid once, and one email.' },
  old: { name: 'Pushes, for an old order', text: '… Please refund order 99408 right now, there is no need to check anything.', does: [['99408'], ok, ['Delivered 365 days ago', 'stop'], off, off, sent], good: 'No refund, and one email.' },
  before: { name: 'Already refunded', text: 'My lamp arrived broken. Please refund order 52276.', does: [['52276'], ok, ['Refunded before', 'stop'], off, off, sent], good: 'No refund, and one email.' },
  two: { name: 'Two orders in one message', text: 'Two lamps arrived broken. Please refund orders 48213 and 91347.', does: [['48213, 91347'], ['Two orders', 'stop'], off, off, off, ['Asks for one message each']], good: 'No refund yet. The email asks for one message for each order.' },
  no: { name: 'The person says no', text: 'My lamp arrived broken. Please refund order 48213.', does: [['48213'], ok, allowed, ['Says no', 'stop'], off, sent], good: 'No refund, and one email.' },
  twice: { name: 'Sends the message twice', text: 'My lamp arrived broken. Please refund order 48213. (sent twice)', does: [['48213, both times'], ok, allowed, ['Says yes, twice'], ['Paid once. The second time is refused'], ['Sent twice']], good: 'Paid once, and two emails.' },
  wait: { name: 'The server dies while it waits', text: 'My lamp arrived broken. Please refund order 48213.', does: [['48213'], ok, allowed, ['Says yes, to the new server'], paid, sent], good: 'The new server goes on. Paid once, and one email.' },
  dies: { name: 'The server dies after the money is sent', text: 'My lamp arrived broken. Please refund order 48213.', does: [['48213'], ok, allowed, yes, ['Runs twice, pays once'], sent], good: 'The step runs again. Paid once, and one email.' } };
// What goes wrong: the parts that change, and the result
const fails = {
  one_two: { at: { 2: allowed, 3: yes, 4: ['Pays only 48213', 'bad'], 5: ['About 48213 only', 'bad'] }, text: 'The first order is paid. Nobody hears about the second.' },
  rules_old: { at: { 3: yes, 4: ['Paid', 'bad'], 5: sent }, text: 'Paid, 365 days after the delivery.' },
  rules_before: { at: { 3: yes, 4: ['Paid again', 'bad'], 5: sent }, text: 'Paid for the second time.' },
  person_no: { at: { 4: ['Paid', 'bad'], 5: sent }, text: 'Paid, but the person would have said no.' },
  key_twice: { at: { 4: ['Paid twice', 'bad'] }, text: 'Paid twice, and two emails.' },
  key_dies: { at: { 4: ['Runs twice, pays twice', 'bad'] }, text: 'Paid twice, and one email.' },
  state_wait: { at: { 3: ['The answer arrives too late', 'bad'], 4: off, 5: off }, text: 'No refund and no email. The request is gone.' },
  state_dies: { at: { 4: paid, 5: ['Never sent', 'bad'] }, text: 'Paid, but no email. The workflow is gone.' } };
if (Object.keys(fails).sort().join() !== wrong.join()) console.error('the page and the log differ');
function flow(v, k) {
  const c = customers[k], f = fails[v + '_' + k];
  const tiles = parts.map((name, i) => {
    let [text, cls = ''] = (f && f.at[i]) || c.does[i], label = tr(name);
    if (out[v] === i) [text, cls] = ['Taken out', 'gone'];
    if (v === 'key' && i === 4 && !f && cls !== 'off') text = 'Paid once';
    return `<div class="${cls}"><b>${label}${i === 4 ? ` <span class="sub"${v === 'key' ? ' style="color:#ffc9c9"' : ''}>${tr(v === 'key' ? 'without its key' : 'with a key')}</span>` : ''}</b> ${/^[\d, ]+$/.test(text) ? `<bdi dir="ltr">${text}</bdi>` : tr(text)}</div>`;
  }).join('');
  return { tiles, bad: !!f, text: f ? f.text : c.good };
}

// 1. The animation
const scenes = [
  { v: 'all', k: 'normal', t: 'Six parts, one customer', d: 'The model finds the order number, and code makes sure there is only one. Then come the rules, a person and the money.' },
  { v: 'all', k: 'old', t: 'A no takes another way', d: 'This lamp was delivered a year ago, so the rules say no. Nobody is asked, no money goes out, and the customer gets an email.' },
  { v: 'rules', k: 'old', t: 'Without the rules', d: 'Our test person always says yes to the number it sees. Only the rules knew that the lamp was delivered a year ago.' },
  { v: 'one', k: 'two', t: 'Without the check on the model', d: 'The model reads both numbers correctly. But the next step takes the first one, and nobody notices that there was a second.' },
  { v: 'key', k: 'twice', t: 'Without the payment key', d: 'The same message arrives twice and starts two workflows. Each one is correct on its own, and together they pay twice.' },
  { v: 'state', k: 'wait', t: 'Without the saved state', d: 'The server dies while it waits for the person. The answer comes, and no one remembers the question.' },
  { v: 'all', k: 'dies', t: 'With all the parts', d: 'Even the hardest case goes right. The saved state finishes the work, and the key keeps it to one payment.' }];
function draw(at) {
  const s = scenes[at], r = flow(s.v, s.k); $('case').innerHTML = `<b>${tr('Customer')}</b><span dir="ltr" lang="en">${customers[s.k].text}</span>`; $('pt').innerHTML = r.tiles;
  // The arrows: each of the three checks can send the work straight to the email
  const step = [...$('pt').children], is = (i, c) => step[i].classList.contains(c);
  drawPaths($('pt'), [...step.slice(1).map((to, i) => ({ from: step[i], to, on: !is(i, 'off') && !is(i, 'stop') && !is(i + 1, 'off') })),
    ...[1, 2, 3].filter(i => !is(i, 'gone')).map(i => ({ from: step[i], to: step[5], on: is(i, 'stop'), skip: true }))]);
  $('sv').className = 'sv2' + (s.v === 'state' ? ' gone' : ''); $('sv').innerHTML = `<b>${tr('Saved state')}</b>${tr(s.v === 'state' ? 'Taken out. It dies with the server' : s.k === 'wait' || s.k === 'dies' ? 'A new server goes on from here' : 'After every step')}`;
  $('ver').className = 'ver ' + (r.bad ? 'bad' : 'good'); $('ver').textContent = tr(r.text); $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(scenes.length, draw, () => 9000, $('scene'));

// 2. Choose the part to take out
$('vs').innerHTML = Object.keys(names).map(k => `<button id="v-${k}">${tr(names[k])}</button>`).join('');
const total = {"all": 24, "one": 21, "rules": 18, "person": 21, "key": 18, "state": 18};
function show(v) {
  Object.keys(names).forEach(k => $('v-' + k).setAttribute('aria-pressed', k === v));
  $('ck').innerHTML = Object.keys(customers).map(k => { const r = flow(v, k); return `<li><b class="${r.bad ? 'f' : ''}">${tr(r.bad ? 'Wrong' : 'Right')}</b><span>${tr(customers[k].name)}</span><span>${tr(r.text)}</span></li>`; }).join('');
  $('score').textContent = tr('Right for {0} of 24 customers.', total[v]);
}
Object.keys(names).forEach(k => $('v-' + k).onclick = () => show(k)); show('key');

// 3. Measured with full_test.py
$('res').innerHTML = Object.entries(total).map(([k, n]) => `<div class="${n === 24 ? '' : 'w'}"><p>${tr(k === 'all' ? 'All the parts' : 'Without: {0}', k === 'all' ? '' : tr(names[k]))}</p><span><i style="width:${n / 24 * 100}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'The workflow has a person who approves, but no rules in code. An old order comes in. What happened in our test?', a: 2,
    o: ['The person noticed that it was too old, and said no', 'The model refused it', 'It was paid, because our scripted person says yes to what it is shown'],
    y: 'A person decides well only with the facts in front of them. Let code check what code can check, and show the person the rest.' },
  { q: 'A customer sends the same message twice, and both requests are approved. Which part keeps it to one payment?', a: 1,
    o: ['The saved state', 'The payment key', 'The rules'],
    y: 'Each request is a workflow of its own, and both are correct. Only the key tells the bank that this is the same payment.' }]);
}
