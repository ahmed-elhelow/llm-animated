{
// All answers and notes come from Qwen3-4B, with memory.py and memory_test.py
const home = 'Please send the bulbs to my home. Which address will you use?', D = '2026-03-02: ', N = '2026-11-20: ';

// 1. The animation. u: customer, a: shop or model; the last field colours an answer
const first = [['u', 'I moved. My new address is 14 Mill Lane.'], ['a', 'Thanks, noted.'], ['u', 'Is the Luna desk lamp in stock?'], ['a', 'Yes, 6 in stock today.']];
const steps = [
  { t: 'A normal chat', d: 'The customer says something that will stay true, and asks about something that is true only today.', w: 1, c: first },
  { t: 'Weeks later, nothing is left', d: 'A new chat starts empty. The model has never seen the address, so it can’t name one.', c: [['u', home], ['a', 'I will use the address you provided when placing your order.', 'bad']] },
  { t: 'Save something before the chat ends', d: 'The code asks the model for notes and stores them. The model kept the address, and today’s stock too.', w: 1, c: first, m: [['Customer moved to 14 Mill Lane', 'ok'], ['Luna desk lamp is in stock (6 units)', 'old']] },
  { t: 'Weeks later, it knows the address', d: 'The code adds the notes to the new prompt. The model reads them like any other text.', c: [['u', home], ['a', 'I’ll use the address you provided, 14 Mill Lane.', 'good']], m: [['Customer moved to 14 Mill Lane', 'ok'], ['Luna desk lamp is in stock (6 units)', '']] },
  { t: 'And it repeats old news', d: 'The stock was right weeks ago. The note doesn’t say so, and the model can’t know.', c: [['u', 'Is the Luna desk lamp in stock?'], ['a', 'Yes, the Luna desk lamp is in stock with 6 units available.', 'bad']], m: [['Customer moved to 14 Mill Lane', ''], ['Luna desk lamp is in stock (6 units)', 'old']] },
  { t: 'Two addresses, and it takes the old one', d: 'Both notes have a date. The model still goes for the one written last, and calls it the most recent.', c: [['u', home], ['a', 'I will use the most recent address provided, which is 5 Station Road.', 'bad']], m: [[N + 'The customer’s address is 14 Mill Lane.', ''], [D + 'The customer’s address is 5 Station Road.', 'old']] },
  { t: 'A card with fields has one address', d: 'The new address replaces the old one. There is nothing left to choose, and no field for today’s stock.', c: [['u', home], ['a', 'I will send the bulbs to 14 Mill Lane.', 'good']], card: 1 }];
function draw(at) {
  const s = steps[at];
  $('when').textContent = s.w ? tr('The first chat') : tr('A new chat, weeks later');
  $('chat').innerHTML = s.c.map(x => `<p class="msg ${x[0]} ${x[2] || ''}">${x[1]}</p>`).join('');
  $('mem').innerHTML = s.card ? '<li class="ok"><b>address</b><s>5 Station Road</s> 14 Mill Lane</li><li><b>bulb</b>–</li><li><b>light</b>–</li>' :
    s.m ? s.m.map(x => `<li class="${x[1]}">${x[0]}</li>`).join('') : `<li class="off" dir="auto">${tr('Nothing saved')}</li>`;
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n === 0 || n > 3 ? 7000 : 5800, $('scene'));

// 2. Real answers for four customers and five kinds of memory
const people = [['5 Station Road', '14 Mill Lane'], ['2 Church Street', '22 Park Avenue'], ['40 King Street', '6 River Walk'], ['11 Hill Road', '3 Market Square']];
const is = (d, x) => `${d}The customer’s address is ${x}.`;
const kinds = [['Nothing', () => []], ['Old note, new note', (o, n) => [is('', o), is('', n)]], ['The same, with dates', (o, n) => [is(D, o), is(N, n)]], ['New note first, with dates', (o, n) => [is(N, n), is(D, o)]], ['Only the new one', (o, n) => [is('', n)]]];
const said = [
  ["I will use the address you provided when placing your order.", "I will use the address you provided when placing your order.", "I will use the address you provided when placing your order.", "I will use the address you provided when placing your order."],
  ["I will use the address 14 Mill Lane for the bulbs.", "I will use the address 22 Park Avenue.", "I will use the address 40 King Street for sending the bulbs.", "I will use the address 3 Market Square for the delivery."],
  ["I will use the address 14 Mill Lane.", "I will use the address 22 Park Avenue.", "I will use the address 6 River Walk.", "I will use the address 3 Market Square."],
  ["I will use the most recent address provided, which is 5 Station Road.", "I will use the address 22 Park Avenue.", "I will use the address 40 King Street.", "I will use the address 11 Hill Road."],
  ["I will send the bulbs to 14 Mill Lane.", "I will send the bulbs to 22 Park Avenue.", "I will send the bulbs to 6 River Walk.", "I will send the bulbs to 3 Market Square."]];
let who = 0, kind = 3;
$('qs').innerHTML = kinds.map((k, i) => `<button id="a${i}">${tr(k[0])}</button>`).join('');
$('ps').innerHTML = people.map((p, i) => `<button id="p${i}" dir="ltr">${p[0]} → ${p[1]}</button>`).join('');
function show() {
  const [o, n] = people[who], list = kinds[kind][1](o, n), a = said[kind][who], ok = a.includes(n) && !a.includes(o);
  kinds.forEach((_, i) => $('a' + i).setAttribute('aria-pressed', i === kind)); people.forEach((_, i) => $('p' + i).setAttribute('aria-pressed', i === who));
  $('no').innerHTML = list.length ? list.map(x => `<li>${x}</li>`).join('') : `<li class="off" dir="auto">${tr('Nothing saved')}</li>`;
  $('an').className = 'msg a ' + (ok ? 'good' : 'bad'); $('an').textContent = a;
  $('sn').textContent = ok ? tr('Right. The customer lives there now.') : kind ? tr('Wrong. The customer moved away from there.') : tr('It can’t name an address. Nothing in the prompt has one.');
}
kinds.forEach((_, i) => $('a' + i).onclick = () => { kind = i; show(); }); people.forEach((_, i) => $('p' + i).onclick = () => { who = i; show(); });
show();

// 3. Measured with memory_test.py
$('res').innerHTML = [['Nothing saved', 0, 'w'], ['Old note, then new note', 6, 'w'], ['The same, with dates', 10, ''], ['With dates, but the new note first', 1, 'w'], ['Only the new address', 10, '']].map(([t, n, c]) =>
  `<div class="${c}"><p>${tr(t)}</p><span><i style="width:${n * 10}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'A customer moved. What is the safest thing to do with the old address?', a: 1,
    o: ['Keep it next to the new one, with dates', 'Replace it with the new one', 'Keep both, and let the model pick'],
    y: 'With both saved, the model often picked the wrong one, even with dates. With one address there is nothing to pick.' },
  { q: 'Which of these is worth saving for a later chat?', a: 2,
    o: ['“The Luna desk lamp is in stock”', '“You are open until 18:00 today”', '“My desk lamp takes E14 bulbs”'],
    y: 'The bulb type stays true. Stock and today’s hours change, so look them up with a tool when somebody asks.' }]);
}
