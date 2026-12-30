{
// All runs come from Qwen3-4B, with stop_test.py and when_to_stop.py
const O = ['get_order', 'Luna desk lamp', 1], busy = ['find_shop', 'busy, try again', 0], late = ['find_shop', 'timeout', 0], found = ['find_shop', 'Harbour Street', 1];
const times = (n, x) => Array(n).fill(x);
const chips = (id, list, cut) => $(id).innerHTML = Array.from({ length: 12 }, (_, i) => list[i] ? `<li class="${list[i][2] ? 'ok' : 'no'}" dir="ltr" lang="en"><code>${list[i][0]}</code>${list[i][1]}</li>` : `<li class="${cut ? 'cut' : ''}"></li>`).join('');

// 1. The animation. Tokens are the sum over all model calls so far
const steps = [
  { t: 'Step 1 works', d: 'The agent looks up the order and gets the lamp. Now it needs the shop.', l: [O], n: 119 },
  { t: 'The shop search fails', d: 'The result is an error: “the service is busy, try again”.', l: [O, busy], n: 270 },
  { t: 'It tries again', d: 'Same tool, same input. That can be right: some faults last only a moment.', l: [O, ...times(3, busy)], n: 683 },
  { t: 'It never stops by itself', d: 'We ended this run after 12 steps. Every call reads the whole chat again, so each try costs more than the last.', l: [O, ...times(11, busy)], n: 3815 },
  { t: 'Add a limit in the code', d: 'The code counts equal requests that failed. After three, it ends the loop.', l: [O, ...times(3, busy)], n: 683, r: 1 },
  { t: 'One last turn, without tools', d: 'The code asks the model to say what it found and what it couldn’t find out.', l: [O, ...times(3, busy)], n: 973, r: 1, a: 'I could not find the shop that has the Luna desk lamp in stock, but the lamp from order 48213 is the Luna desk lamp.', c: 'fair' },
  { t: 'Leave room for a good retry', d: 'On another day, the search works on the third try. A limit of two would have thrown this answer away.', l: [O, busy, busy, found], n: 938, r: 1, a: 'You can buy the Luna desk lamp from Harbour Street.', c: 'good' }];
$('ml').textContent = tr('Tokens read');
function draw(at) {
  const s = steps[at]; chips('run', s.l, s.r);
  $('mb').style.width = s.n / 3815 * 100 + '%'; $('mn').textContent = s.n.toLocaleString('en');
  $('rule').textContent = s.r ? tr('Limit: the same request may fail 3 times') : tr('No limit');
  $('ans').className = 'ans ' + (s.a ? s.c : 'off'); $('ans').textContent = s.a || tr('No answer yet');
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n === 3 || n > 4 ? 7000 : 5400, $('scene'));

// 2. The same runs with another limit
const cases = [['Never works, says “try again”', times(11, busy)], ['Works the third time, says “try again”', [busy, busy, found]], ['Works the third time, says “timeout”', [late, late]]];
const limits = [1, 2, 3, 0];
let what = 1, lim = 1;
$('qs').innerHTML = cases.map((c, i) => `<button id="a${i}">${tr(c[0])}</button>`).join('');
$('ps').innerHTML = limits.map((n, i) => `<button id="p${i}">${tr(['Once', 'Twice', 'Three times', 'No limit'][i])}</button>`).join('');
function show() {
  const k = limits[lim], all = cases[what][1], fails = all.filter(x => !x[2]).length, cut = k && fails >= k && !(what === 2 && k === 3);
  const list = [O, ...(cut ? all.slice(0, k) : all)];
  chips('tr', list, 1);
  const [c, a, n] = cut ? what ? ['bad', 'Stopped by the code', 'Too early. The third try would have worked.'] : ['fair', 'Stopped by the code', 'Right to stop. The search never came back, and each extra try costs more.'] :
    what === 0 ? ['bad', 'Still going after 12 steps', 'We ended this one ourselves. With no limit at all it went on until the chat was full.'] :
    what === 1 ? ['good', 'You can buy the Luna desk lamp from Harbour Street.', 'The third try worked, and the limit left room for it.'] :
    ['bad', 'The shop could not be found for the Luna desk lamp.', 'Here the model gave up by itself, one try too early. And the answer is wrong: the shop exists, and the search was down.'];
  cases.forEach((_, i) => $('a' + i).setAttribute('aria-pressed', i === what)); limits.forEach((_, i) => $('p' + i).setAttribute('aria-pressed', i === lim));
  $('ta').className = 'ans ' + c; $('ta').textContent = tr(a);
  $('sn').textContent = tr(n);
}
cases.forEach((_, i) => $('a' + i).onclick = () => { what = i; show(); }); limits.forEach((_, i) => $('p' + i).onclick = () => { lim = i; show(); });
show();

// 3. Measured with stop_test.py
$('res').innerHTML = [['Never works, “try again”: the model stopped by itself', 0, 'w'], ['Never works, “timeout”: the model stopped by itself', 10, 'w'], ['Works the third time, “try again”: right answer', 10, ''], ['Works the third time, “timeout”: right answer', 2, '']].map(([t, n, c]) =>
  `<div class="${c}"><p>${tr(t)}</p><span><i style="width:${n * 10}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'An agent sends the same request for the tenth time and gets the same error. What will end this?', a: 1,
    o: ['The model, once it has seen the error often enough', 'A limit in your code', 'The tool, by sending the error again'],
    y: 'In our test the model asked again in 10 of 10 runs. Only the limit ended them.' },
  { q: 'Your shop search often works on the second or third try. Where should the retry happen?', a: 2,
    o: ['In the prompt: tell the model to keep trying', 'In the chat: ask the customer to send the question again', 'In the tool’s own code, before the model sees an error'],
    y: 'The code can wait a moment and try again. The model then sees one result, and no model call is spent on waiting.' }]);
}
