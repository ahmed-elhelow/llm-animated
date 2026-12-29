{
// 1. The animation. Token counts were measured with tiktoken (o200k_base)
const INSTR = 16, LIMIT = 130;
const chat = [
  ['u', 15, 'Hi, my order number is 48213. The lamp arrived broken.'], ['a', 20, 'I’m sorry about that. I can send a new one or refund you. Which do you prefer?'],
  ['u', 12, 'A new one, please. How long will it take?'], ['a', 15, 'It takes three working days. Should I send it to the same address?'],
  ['u', 13, 'Yes, the same address. Can it come in the morning?'], ['a', 17, 'Yes, I can ask for a morning delivery, between 9 and 12.'],
  ['u', 11, 'Great. Do I have to return the broken lamp?'], ['a', 15, 'No, you can recycle it. You don’t need to send it back.'],
  ['u', 8, 'Thanks. What was my order number?']];
const calls = [0, 1, 2, 3, 4].map(c => [INSTR, ...chat.slice(0, c * 2 + 1).map(m => m[1])]);
const sum = a => a.reduce((x, y) => x + y, 0), full = sum(calls[4]);
const steps = [
  { c: 0, t: 'Call 1: the customer writes', d: 'The app sends the instructions and one message. The model reads 31 tokens.' },
  { c: 0, a: 1, t: 'It answers, and keeps nothing', d: 'The app stores both messages. The model stores neither.' },
  { c: 1, t: 'Call 2: everything is sent again', d: 'The new message has 12 tokens. The model reads 63, because the earlier part goes in again.' },
  { c: 2, t: 'Call 3: the same, and longer', d: 'Now it reads 91 tokens to answer a message of 13.' },
  { c: 3, t: 'Call 4: 119 tokens', d: 'The first message has now been read four times.' },
  { c: 4, lim: 1, mark: 1, t: 'Call 5: the chat is too long', d: 'Say the window holds 130 tokens. This needs 142, so the oldest message, in red, has to go. Real windows are far larger, but they fill up too.' },
  { c: 4, lim: 1, drop: 1, t: 'The app drops the oldest message', d: 'That brings it down to 127 tokens. The order number was in that message.' },
  { c: 4, lim: 1, drop: 1, a: 1, t: 'The model makes up a number', d: 'It never saw 48213 in this call, and nobody told it that something is missing.' }];
$('stair').innerHTML = calls.map((c, i) => `<div><span>Call ${i + 1}</span><div class="r">${c.map(n => `<i style="width:${n / full * 100}%"></i>`).join('')}</div><b></b></div>`).join('') + '<div class="lim" id="lim"></div>';
const rows = [...$('stair').children].slice(0, 5);
const place = () => { const r = rows[4].children[1].getBoundingClientRect(), s = $('stair').getBoundingClientRect(); $('lim').style.left = r.left - s.left + r.width * LIMIT / full + 'px'; };
new ResizeObserver(place).observe($('stair'));
function draw(at) {
  const s = steps[at];
  rows.forEach((row, i) => {
    const on = i <= s.c; row.className = on ? 'on' : '';
    [...row.children[1].children].forEach((e, k) => e.className = !on ? 'off' : k === 0 ? 's' : i === 4 && k === 1 && s.lim ? 'mark' : k === calls[i].length - 1 ? 'new' : 'old');
    if (i === 4) row.children[1].children[1].style.width = s.drop ? 0 : 15 / full * 100 + '%';
    row.children[2].textContent = on ? sum(calls[i]) - (i === 4 && s.drop ? 15 : 0) : '';
  });
  $('lim').style.opacity = s.lim ? 1 : 0; $('limt').textContent = tr(s.drop ? 'Fits: 127 of 130 tokens' : s.lim ? 'Window: 130 tokens' : '');
  $('tot').textContent = sum(calls.slice(0, s.c + (s.mark ? 0 : 1)).map(sum)) - (s.drop ? 15 : 0);
  $('talk').textContent = '';
  const say = (who, text, cls = '') => { const p = document.createElement('p'); p.className = `msg ${who} ${cls}`; p.textContent = text; $('talk').append(p); };
  say('u', chat[s.c * 2][2]);
  if (s.a) s.c === 4 ? say('a', 'It’s 12345, it’s a new one. You can return it to the address you gave me.', 'bad') : say('a', chat[1][2]);
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n > 4 ? 5200 : 4200, $('scene'));

// 2. Three ways to handle the history. Plain arithmetic: 12 tokens per customer message, 30 per message with its reply
const NOTE = 20, KEEP = 2;
const ways = [
  { n: 'The whole chat', f: k => INSTR + 30 * (k - 1) + 12, yes: () => true, d: () => 'Nothing is lost, and every call is longer than the one before. The total grows much faster than the chat does.' },
  { n: 'Only the last messages', f: k => INSTR + 30 * Math.min(k - 1, KEEP) + 12, yes: () => false, d: () => 'The app sends the last five messages. The cost of each call stops growing, but the order number was in message 1, so it is gone.' },
  { n: 'A note + the last messages', f: k => INSTR + NOTE + 30 * Math.min(k - 1, KEEP) + 12, yes: () => true, d: () => 'The same as before, with a note of 20 tokens that holds the key facts. A little more text per call, and the order number is always there. Anything you left out of the note is still lost.' }];
let way = 0;
$('pick').innerHTML = ways.map((w, i) => `<button id="w${i}">${tr(w.n)}</button>`).join('');
$('g').innerHTML = '<i></i>'.repeat(60);
function plan() {
  const n = Number($('n').value), w = ways[way], v = Array.from({ length: n }, (_, i) => w.f(i + 1)), top = ways[0].f(n);
  $('nv').textContent = n; [...$('g').children].forEach((e, i) => { e.hidden = i >= n; e.style.display = i >= n ? 'none' : ''; if (i < n) { const all = ways[0].f(i + 1), h = Math.max(all, v[i]), c = v[i] / h * 100; e.style.height = h / top * 100 + '%'; e.style.background = `linear-gradient(to top, #4f8bff ${c}%, #24336a ${c}%)`; } });
  $('o1').textContent = sum(v).toLocaleString('en'); $('o2').textContent = v[n - 1].toLocaleString('en'); $('o3').textContent = tr(w.yes() ? 'Yes' : 'No'); $('o3').style.color = w.yes() ? '#7be5a6' : '#ff9d9d';
  $('on').textContent = tr(w.d()); ways.forEach((_, i) => $('w' + i).setAttribute('aria-pressed', i === way));
}
ways.forEach((_, i) => $('w' + i).onclick = () => { way = i; plan(); });
$('n').oninput = plan; plan();

// 3. Measured: 30 runs of the small model in each setup
$('res').innerHTML = [['The whole chat', 16, 142], ['First message left out', 0, 127], ['A note + the last five messages', 16, 100]].map(([t, n, k]) =>
  `<div class="${n ? '' : 'z'}"><p>${tr(t)} <em>${tr('({0} tokens read)', k)}</em></p><span><i style="width:${n / 30 * 100}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'In a long chat, why does a short new message cost more than the first one did?', a: 0,
    o: ['The whole chat is sent again with it', 'The model charges more as it learns about you', 'Later messages are cut into smaller tokens'],
    y: 'The message itself is short. What you pay for is everything the model has to read to answer it, and that includes the earlier messages.' },
  { q: 'Your support bot loses the order number in long chats. Which fix is the most reliable?', a: 2,
    o: ['Lower the temperature to 0', 'Tell the model in its instructions never to forget', 'Save the number in a field and send it with every call'],
    y: 'The model can only use what is in the text of this call. At the top of this page the temperature was already 0, and it still made up a number.' }]);
}
