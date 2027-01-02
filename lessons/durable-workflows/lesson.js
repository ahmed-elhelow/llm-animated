{
// What each server did, from durable_test.py. money: the payment left. paid: it looked first, and didn't pay again
const runs = {"again_before": [["read", "check"], ["read", "check", "money", "email"]], "again_inside": [["read", "check", "money"], ["read", "check", "money", "email"]], "again_email": [["read", "check", "money"], ["read", "check", "money", "email"]], "file_before": [["read", "check"], ["money", "email"]], "file_inside": [["read", "check", "money"], ["money", "email"]], "file_email": [["read", "check", "money"], ["email"]], "durable_before": [["read", "check"], ["money", "email"]], "durable_inside": [["read", "check", "money"], ["money", "email"]], "durable_email": [["read", "check", "money"], ["email"]], "look_before": [["read", "check"], ["money", "email"]], "look_inside": [["read", "check", "money"], ["paid", "email"]], "look_email": [["read", "check", "money"], ["email"]]};
const score = {"again_before": [10, 10], "again_inside": [0, 10], "again_email": [0, 10], "file_before": [10, 10], "file_inside": [0, 10], "file_email": [10, 10], "durable_before": [10, 10], "durable_inside": [0, 10], "durable_email": [10, 10], "look_before": [10, 10], "look_inside": [10, 10], "look_email": [10, 10]};
const versions = { again: 'Starts again from the first step', file: 'Goes on from a checkpoint file', durable: 'Gets the rest from the durable service', look: 'The same, and the refund looks first' };
const points = { before: 'Before the refund', inside: 'Inside the refund, after the money is sent', email: 'Before the email' };
const order = ['read', 'check', 'refund', 'email'], names = { read: 'Read', check: 'Check', refund: 'Refund', email: 'Email' };
const words = { read: 'Asks the model', check: 'Allowed', money: 'Money sent', paid: 'Already paid', email: 'Sent' };
const refund = s => s === 'money' || s === 'paid' ? 'refund' : s;
// show: how much of the run is drawn. 1: the first server, 2: also the second one
function lanes(v, p, show) {
  const [a, b] = runs[v + '_' + p], did = a.map(refund), cut = p === 'inside' ? 'refund' : null, done = did.filter(s => s !== cut);
  const box = (s, cls, text) => `<div class="${cls}"><b>${tr(names[s])}</b>${text ? tr(text) : ''}</div>`;
  const first = order.map(s => { const i = did.indexOf(s); if (i < 0) return box(s, 'n', 'Not reached'); return s === cut ? box(s, 'k', 'Money sent, then cut off') : box(s, a[i] === 'money' ? 'm' : 'y', words[a[i]]); }).join('');
  const kept = `<div class="ln sv"><p class="w">${tr('Saved state')}<span>${tr(v === 'again' ? 'Nothing' : v === 'file' ? 'In a file' : 'In the durable service')}</span></p><div class="sq">${order.map(s => v !== 'again' && done.includes(s) ? `<div class="s">✓ ${tr(names[s])}</div>` : `<div class="n">${tr(names[s])}</div>`).join('')}</div></div>`;
  const again = a.includes('money'), second = order.map(s => { const i = b.map(refund).indexOf(s); if (show < 2) return box(s, 'n', ''); if (i < 0) return box(s, 'n', 'From the saved state'); return box(s, b[i] === 'money' ? (again ? 'x' : 'm') : 'y', b[i] === 'money' && again ? 'Money sent again' : words[b[i]]); }).join('');
  return `<div class="ln"><p class="w">${tr('Server 1')}<span class="dead">${tr('Killed')}</span></p><div class="sq">${first}</div></div>${kept}<div class="ln${show < 2 ? ' off' : ''}"><p class="w">${tr('Server 2')}<span>${tr(show < 2 ? 'Not started yet' : 'Takes over')}</span></p><div class="sq">${second}</div></div>`;
}
function count(v, p, show) {
  const [a, b] = runs[v + '_' + p], all = show < 2 ? a : [...a, ...b], n = s => all.filter(x => x === s).length, tag = (x, end) => `<b class="${x > 1 ? 'r' : end && x === 1 ? 'g' : ''}" dir="ltr">${x}</b>`;
  return `<span>${tr('Money sent')}${tag(n('money'), show > 1)}</span><span>${tr('Emails')}${tag(n('email'), show > 1)}</span><span>${tr('Questions to the model')}${tag(n('read'), 0).replace('"r"', '""')}</span>`;
}

// 1. The animation
const scenes = [
  { v: 'again', p: 'before', show: 1, t: 'The server dies halfway', d: 'Two of the four steps are done. The refund and the email are still missing, and this server will never do them.' },
  { v: 'again', p: 'email', show: 2, t: 'Start again from the first step?', d: 'This server died just before the email. Nothing was saved, so the next one runs every step again, the refund too.' },
  { v: 'durable', p: 'email', show: 2, t: 'Save the state outside', d: 'A durable service writes down each finished step. The new server gets only the rest: one email, and no second refund.' },
  { v: 'durable', p: 'inside', show: 1, t: 'Now it dies inside the refund', d: 'The money is out, but the step could not report back. In the saved state, the refund is not done.' },
  { v: 'durable', p: 'inside', show: 2, t: 'So the money goes out twice', d: 'The service gives the unfinished step to the new server. It has no way to know that the money has left.' },
  { v: 'look', p: 'inside', show: 2, t: 'Look first, then pay', d: 'The refund step asks: was this order already paid? It was, so the step only reports back, and the email goes out.' }];
function draw(at) {
  const s = scenes[at]; $('lanes').innerHTML = lanes(s.v, s.p, s.show); $('cnt').innerHTML = count(s.v, s.p, s.show);
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(scenes.length, draw, () => 9000, $('scene'));

// 2. Choose a version and a moment
let v = 'file', p = 'inside';
$('vs').innerHTML = Object.keys(versions).map(k => `<button id="v-${k}">${tr(versions[k])}</button>`).join('');
$('ms').innerHTML = Object.keys(points).map(k => `<button id="m-${k}">${tr(points[k])}</button>`).join('');
function show() {
  Object.keys(versions).forEach(k => $('v-' + k).setAttribute('aria-pressed', k === v)); Object.keys(points).forEach(k => $('m-' + k).setAttribute('aria-pressed', k === p));
  $('rlanes').innerHTML = lanes(v, p, 2); $('rcnt').innerHTML = count(v, p, 2); $('score').textContent = tr('Killed at this moment: right {0} of {1} times.', ...score[v + '_' + p]);
}
Object.keys(versions).forEach(k => $('v-' + k).onclick = () => { v = k; show(); }); Object.keys(points).forEach(k => $('m-' + k).onclick = () => { p = k; show(); }); show();

// 3. Measured with durable_test.py
$('res').innerHTML = Object.entries({"again": 10, "file": 20, "durable": 20, "look": 30}).map(([k, n]) => `<div class="${n === 30 ? '' : 'w'}"><p>${tr(versions[k])}</p><span><i style="width:${n / 30 * 100}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'A durable workflow has sent an email. The server dies before the step reports back. What happens next?', a: 2,
    o: ['Nothing, because the email is out', 'The whole workflow starts again', 'The email step runs again, and the customer gets a second email'],
    y: 'The step is not finished in the saved state, so another server runs it again. The steps before it are not repeated.' },
  { q: 'Your refund step may run twice. What makes that safe?', a: 1,
    o: ['A faster server', 'A key for each payment, so that the second one is refused', 'A rule in the prompt: never pay twice'],
    y: 'The step can run again, but the money moves once. In our test, looking first made all 30 runs right.' }]);
}
