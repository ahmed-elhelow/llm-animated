{
// Every answer and token count comes from Qwen3-4B through Microsoft Agent Framework, with sessions_test.py
const ask = 'What was my order number?', stranger = 'Hi, which lamp did I order?';
const full = [["Hi, my order number is 48213. Which lamp is in it?", "The lamp in your order is the Luna desk lamp."], ["Which shop has it?", "The shop that has the Luna desk lamp is Harbour Street."], ["Can I pay by card there?", "Yes, you can pay by card at Harbour Street."], ["Do you sell light bulbs too?", "Yes, we also sell light bulbs."]];
const short = [["Hi, my order number is 48213. Which lamp is in it?", "The lamp in your order is the Luna desk lamp."], ["Which shop has it?", "The shop that has the Luna desk lamp is Harbour Street."], ["Can I pay by card there?", "Yes, you can pay by card at Harbour Street."], ["Do you sell light bulbs too?", "No, we don't sell light bulbs. We specialize in lamps."]];
// How the chat is kept: the messages in the session, how many of them are sent, the new message, the answer, tokens read, a good answer or not
const ways = {
  none: { name: 'No session', chat: [], sent: 0, q: ask, a: ["I cannot determine your order number without additional information. Please provide the order ID or details about the order you are referring to.", 261], ok: 0 },
  session: { name: 'A session', chat: full, sent: 4, q: ask, a: ["Your order number is 48213.", 462], ok: 1 },
  window: { name: 'Only the newest part is sent', chat: short, sent: 2, q: ask, a: ["I need your order number to look up your order.", 320], ok: 0 },
  note: { name: 'The newest part, and a note', chat: short, sent: 2, q: ask, a: ["Your order number is 48213.", 333], ok: 1, note: 1 },
  resume: { name: 'Saved to a file', chat: full, sent: 4, q: ask, a: ["Your order number is 48213.", 462], ok: 1, file: 1 },
  shared: { name: 'Another customer, same session', chat: [...full, [ask, 'Your order number is 48213.']], sent: 5, q: stranger, a: ["The lamp in your order is the Luna desk lamp.", 491], ok: 0, other: 1 },
  own: { name: 'Another customer, new session', chat: [], sent: 0, q: stranger, a: ["I need more information to determine which lamp you ordered. Could you please provide the order ID?", 263], ok: 1, other: 1 } };
function fill(w, ids) {
  $(ids.list).innerHTML = w.chat.length ? w.chat.map(([q, a], i) => `<li class="${i < w.chat.length - w.sent ? 'off' : ''}"><b>${q}</b> ${a}</li>`).join('') : `<li class="q" dir="auto">${tr('Nothing is kept')}</li>`;
  $(ids.note).className = 'nt' + (w.note ? ' on' : ''); $(ids.note).innerHTML = w.note ? `${tr('Note kept by code')}: <code>order = 48213</code>` : w.file ? `${tr('Loaded by a new program from')} <code>session.json</code>` : '';
  if (w.file) $(ids.note).className = 'nt on';
  $(ids.who).textContent = tr(w.other ? 'Another customer writes' : 'The customer writes'); $(ids.who).className = w.other ? 'who2' : '';
  $(ids.q).textContent = w.q; $(ids.a).className = 'out ' + (w.ok ? 'good' : 'bad'); $(ids.a).textContent = w.a[0];
  $(ids.tok).textContent = tr('The model read {0} tokens for this answer', w.a[1]);
}

// 1. The animation
const scenes = [
  { w: 'none', t: 'No session', d: 'The customer gave the number four messages ago. But each run starts from zero, so the agent asks for it again.' },
  { w: 'session', t: 'One session for the chat', d: 'The framework keeps every message in the session and sends them again with each new one. Now the agent knows.' },
  { w: 'window', t: 'Send only the newest part', d: 'Long chats cost more, so we send only the last few messages. The number was in the first one, and it is gone.' },
  { w: 'note', t: 'Let code keep the fact', d: 'Our code finds the order number, keeps it in the session, and adds it to every call. The chat is short, and the number stays.' },
  { w: 'resume', t: 'Close the program', d: 'The session goes into a file. A new program loads it, and the chat goes on as if nothing happened.' },
  { w: 'shared', t: 'One session for two customers', d: 'Somebody else writes, and our code sends their message with the same session. They hear what the first customer bought.' },
  { w: 'own', t: 'A new session for each customer', d: 'The same question, in a session of its own. There is nothing from the first customer in it, so nothing can come out.' }];
function draw(at) {
  const s = scenes[at]; fill(ways[s.w], { list: 'kept', note: 'note', who: 'who', q: 'newq', a: 'ans', tok: 'tok' });
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(scenes.length, draw, () => 8000, $('scene'));

// 2. Choose a way
let way = 'shared'; const keys = Object.keys(ways);
$('ps').innerHTML = keys.map(k => `<button id="w-${k}">${tr(ways[k].name)}</button>`).join('');
function show() { keys.forEach(k => $('w-' + k).setAttribute('aria-pressed', k === way)); fill(ways[way], { list: 'rs', note: 'rnote', who: 'rwho', q: 'rq', a: 'ra', tok: 'rtok' }); }
keys.forEach(k => $('w-' + k).onclick = () => { way = k; show(); }); show();

// 3. Measured with sessions_test.py
const bars = (id, list) => { $(id).innerHTML = list.map(([t, n, c]) => `<div class="${c}"><p>${tr(t)}</p><span><i style="width:${n * 10}%"></i><b>${n}</b></span></div>`).join(''); };
bars('res', [['No session', 0, 'w'], ['A session', 10, ''], ['Only the newest part is sent', 0, 'w'], ['The newest part, and a note', 10, ''], ['Saved to a file', 10, '']]);
bars('res2', [['Same session, after five messages', 10, 'bad'], ['Same session, after two messages', 1, 'bad'], ['New session', 0, 'bad']]);

// 4. Questions
makeQuiz([
  { q: 'You send only the last messages to save tokens. What should you do with the order number?', a: 0,
    o: ['Keep it in a field and add it to every call', 'Ask the model to remember it', 'Nothing, the session still has it'],
    y: 'The session may still hold the message, but the model only reads what you send.' },
  { q: 'A customer hears about somebody else’s order. Where do you look first?', a: 2,
    o: ['In the prompt, to add a rule about privacy', 'In the model’s training data', 'In the code that chooses the session'],
    y: 'The model repeats what is in the session. The mistake is that two people got the same one.' }]);
}
