{
// 1. The animation. The steps are from agent_loop.py with Qwen3-4B, and the last one from loop_test.py with SmolLM2-1.7B
const tables = [['get_order', 'Orders', [['48213', 'Luna desk lamp'], ['77120', 'Oslo floor lamp']]], ['find_shop', 'Shops', [['Luna desk lamp', 'Harbour Street'], ['Oslo floor lamp', 'Station Road']]], ['opening_hours', 'Hours', [['Harbour Street', '10:00 to 18:00'], ['Station Road', '9:00 to 17:30']]]];
const did = [['get_order', '48213', 'Luna desk lamp'], ['find_shop', 'Luna desk lamp', 'Harbour Street'], ['opening_hours', 'Harbour Street', '10:00 to 18:00']];
const steps = [
  { t: 'No single table has the answer', d: 'The order gives a lamp, the lamp gives a shop, and the shop gives the hours. The model starts with the order number only.', n: 0 },
  { t: 'Step 1: find the lamp', d: 'The model asks for one tool. The code runs it and adds the result to the chat.', n: 1 },
  { t: 'Step 2: find the shop', d: 'The model reads the chat again, with the new result in it. Now it can ask for something it couldn’t ask for before.', n: 2, link: 1 },
  { t: 'Step 3: find the hours', d: 'Same loop, one more time. Nobody told the model which tool comes third.', n: 3, link: 1 },
  { t: 'The model ends the loop', d: 'It has what it needs, so it answers and asks for no more tools. That took four model calls.', n: 3, a: 'You can come until 18:00 today.' },
  { t: 'A smaller model skips to the end', d: 'It asks for the hours of a shop called 48213. There is no such shop, and it answers anyway.', n: 1, skip: 1, a: 'The shop with order 48213 does not have a lamp.', bad: 1 }];
$('tb').innerHTML = tables.map(t => `<div><b>${t[1]}</b>${t[2].map(r => `<p><span>${r[0]}</span><span>${r[1]}</span></p>`).join('')}</div>`).join('');
const cards = [...$('tb').children];
function draw(at) {
  const s = steps[at], list = s.skip ? [['opening_hours', '48213', 'not found']] : did.slice(0, s.n);
  $('ask').textContent = s.skip ? 'What are the opening hours of the shop that has the lamp from order 48213?' : 'I want to buy the lamp from order 48213 again today. Until what time can I come?';
  cards.forEach((c, i) => {
    const used = !s.skip && i < s.n, now = used && i === s.n - 1 && !s.a; c.className = now ? 'on' : used ? 'was' : s.skip && i === 2 ? 'no' : '';
    [...c.querySelectorAll('p')].forEach((p, k) => p.className = used && k === 0 ? 'hit' : '');
  });
  $('log').innerHTML = [0, 1, 2].map(i => {
    const x = list[i], old = x && i > 0 && s.link && i === s.n - 1, res = i < 2 && s.link && i === s.n - 2;
    return x ? `<li class="${s.skip ? 'bad' : ''}"><code>${x[0]}(${old ? `<mark>${x[1]}</mark>` : x[1]})</code><span>→ ${res ? `<mark>${x[2]}</mark>` : x[2]}</span></li>` : '<li class="off"></li>';
  }).join('');
  $('ans').className = 'ans' + (s.a ? s.bad ? ' bad' : ' good' : ' off'); $('ans').textContent = s.a || tr('No answer yet');
  $('cnt').textContent = tr('Model calls: {0}', s.n + (s.a ? 1 : 0));
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n === 0 || n > 3 ? 7000 : 5400, $('scene'));

// 2. Real runs of two models on three questions
const names = ['Qwen3-4B', 'SmolLM2-1.7B'];
const run1 = [['get_order', '48213', 'Luna desk lamp']];
const asks = [
  { q: 'Which lamp did I buy in order 48213?', r: [{ s: run1, a: 'You bought the Luna desk lamp in order 48213.', ok: 1, n: 'One tool is enough. Two model calls: one to ask for it, one to answer.' }, { s: run1, a: 'You bought the Luna desk lamp in order 48213.', ok: 1, n: 'One tool is enough. Two model calls: one to ask for it, one to answer.' }] },
  { q: 'Where can I buy the lamp from order 48213 again?', r: [{ s: did.slice(0, 2), a: 'You can buy the Luna desk lamp from order 48213 at Harbour Street.', ok: 1, n: 'Two tools. The second one needed the result of the first.' }, { s: run1, a: 'The lamp from order 48213 is the Luna desk lamp.', n: 'It stopped one step early. The sentence is true, and it doesn’t say where to buy the lamp.' }] },
  { q: 'I want to buy the lamp from order 77120 again today. Until what time can I come?', r: [{ s: [['get_order', '77120', 'Oslo floor lamp'], ['find_shop', 'Oslo floor lamp', 'Station Road'], ['opening_hours', 'Station Road', '9:00 to 17:30']], a: 'You can come to Station Road shop until 17:30 today.', ok: 1, n: 'Three tools and four model calls, in the right order.' }, { s: [['opening_hours', '77120', 'not found']], a: 'The lamp from order 77120 is not in stock.', n: 'It went for the last tool first. Then it turned “not found” into a claim about the stock, and no tool said that.' }] }];
let ask = 1, who = 1;
$('qs').innerHTML = asks.map((a, i) => `<button id="a${i}" dir="auto">${a.q}</button>`).join('');
$('ps').innerHTML = names.map((n, i) => `<button id="p${i}" dir="ltr">${n}</button>`).join('');
function show() {
  const r = asks[ask].r[who];
  asks.forEach((_, i) => $('a' + i).setAttribute('aria-pressed', i === ask)); names.forEach((_, i) => $('p' + i).setAttribute('aria-pressed', i === who));
  $('tr').innerHTML = r.s.map(x => `<li><code>${x[0]}(${x[1]})</code><span>→ ${x[2]}</span></li>`).join('') + `<li class="${r.ok ? 'good' : 'bad'}">${r.a}</li>`;
  $('sn').textContent = tr(r.n);
}
asks.forEach((_, i) => $('a' + i).onclick = () => { ask = i; show(); }); names.forEach((_, i) => $('p' + i).onclick = () => { who = i; show(); });
show();

// 3. Measured with loop_test.py
$('res').innerHTML = [['Qwen3-4B, one tool', 20, ''], ['Qwen3-4B, two tools', 20, ''], ['Qwen3-4B, three tools', 20, ''], ['SmolLM2-1.7B, one tool', 20, 'w'], ['SmolLM2-1.7B, two tools', 7, 'w'], ['SmolLM2-1.7B, three tools', 0, 'w']].map(([t, n, c]) =>
  `<div class="${c}"><p>${tr(t)}</p><span><i style="width:${n / 20 * 100}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'What makes the loop go round one more time?', a: 1,
    o: ['The tool, when it returns a result', 'The model, when it asks for another tool', 'The customer, by sending another message'],
    y: 'The code runs what the model asks for and calls it again. When the model answers instead, the loop ends.' },
  { q: 'Your agent always needs the same three lookups, in the same order. What is the safest change?', a: 0,
    o: ['Put the three lookups in one tool', 'Write a longer system prompt', 'Let it run for more steps'],
    y: 'The order never changes, so code can do it. The model then has one step to get right, not three.' }]);
}
