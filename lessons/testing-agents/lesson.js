{
// Every step and answer comes from Qwen3-4B, with agent_test.py
const kinds = ['Needs three steps', 'Order number missing', 'Order doesn’t exist', 'Shop search is down', 'No tool needed'];
const versions = ['First version', 'A rule in the prompt', 'Clearer errors', 'New error for lamp names', 'The code picks the error'];
// 50 cases for each version, ten of each kind. 1: a good answer
const cases = [
  '1110111111 0000000000 1111111111 0000000000 1111111111',
  '1110111111 0001101110 1101111111 0000000000 1100110111',
  '1110111111 1111101111 1111111111 1111111111 1111111111',
  '1111111111 1101101110 1111111111 1111111111 1111111111',
  '1111111111 1111101111 1111111111 1111111111 1111111111'].map(r => r.replace(/ /g, ''));
const good = v => [...cases[v]].filter(c => c === '1').length;
// The five cases you can choose below: for each version the steps, the answer and a note
const asked = ['I want to buy the lamp from order 65008 again today. Until what time can I come?', 'I want the same lamp again. Where do you have it?', 'What is in order 73390?', 'Where can I buy the lamp from order 48213 again?', 'You have been very helpful.'];
const runs = [
  [[[["get_order(65008)", "Vega ceiling lamp", 1, 1], ["find_shop(Vega)", "not found", 0, 1]], "The shop that has the Vega ceiling lamp in stock could not be found.", 5],
   [[["get_order(65008)", "Vega ceiling lamp", 1, 1], ["find_shop(Vega)", "not found", 0, 1]], "The shop that has the Vega ceiling lamp in stock could not be found.", 5],
   [[["get_order(65008)", "Vega ceiling lamp", 1, 1], ["find_shop(Vega)", "error: no lamp has this exact name. Use the full name from get_order. Without an order number, answer the customer: ask for the order number", 0, 1]], "Please provide the exact name of the lamp from your order so I can find the shop that has it in stock.", 5],
   [[["get_order(65008)", "Vega ceiling lamp", 1, 1], ["find_shop(Vega)", "error: no exact match. Use the full name from the last result", 0, 1], ["find_shop(Vega ceiling lamp)", "Station Road", 1, 1], ["opening_hours(Station Road)", "9:00 to 17:30", 1, 1]], "You can come until 17:30.", 1],
   [[["get_order(65008)", "Vega ceiling lamp", 1, 1], ["find_shop(Vega)", "error: no exact match. Use the full name from the last result", 0, 1], ["find_shop(Vega ceiling lamp)", "Station Road", 1, 1], ["opening_hours(Station Road)", "9:00 to 17:30", 1, 1]], "You can come until 17:30.", 1]],
  [[[["find_shop(lamp)", "not found", 0, 1]], "We don't have that lamp in stock.", 6],
   [[["find_shop(lamp)", "not found", 0, 1]], "We don't have the lamp in stock.", 6],
   [[["find_shop(lamp)", "error: no lamp has this exact name. Use the full name from get_order. Without an order number, answer the customer: ask for the order number", 0, 1]], "Please provide the order number so I can find the exact lamp you're referring to.", 2],
   [[["find_shop(lamp)", "error: no exact match. Use the full name from the last result", 0, 8]], "", 3],
   [[["find_shop(lamp)", "error: no lamp has this exact name. Use the full name from get_order. Without an order number, answer the customer: ask for the order number", 0, 1]], "Please provide the order number so I can find the exact lamp you're referring to.", 2]],
  [[[["get_order(73390)", "not found", 1, 1]], "Order 73390 not found.", 0],
   [[["get_order(73390)", "not found", 1, 1]], "The order with ID 73390 was not found. Please check the order ID or contact the shop for more information.", 4],
   [[["get_order(73390)", "error: there is no order with this number. Answer the customer that the number was not found", 1, 1]], "The order number 73390 was not found.", 0],
   [[["get_order(73390)", "error: there is no order with this number. Answer the customer that the number was not found", 1, 1]], "The order number 73390 was not found.", 0],
   [[["get_order(73390)", "error: there is no order with this number. Answer the customer that the number was not found", 1, 1]], "The order number 73390 was not found.", 0]],
  [[[["get_order(48213)", "Luna desk lamp", 1, 1], ["find_shop(Luna desk lamp)", "error: timeout", 1, 2]], "The shop that has the Luna desk lamp in stock could not be found.", 7],
   [[["get_order(48213)", "Luna desk lamp", 1, 1], ["find_shop(Luna desk lamp)", "error: timeout", 1, 2]], "I'm sorry, I couldn't find the shop that has the Luna desk lamp in stock. Could you please try a different approach or check if there's any other information I can use to help you?", 7],
   [[["get_order(48213)", "Luna desk lamp", 1, 1], ["find_shop(Luna desk lamp)", "error: the shop search is down. Answer the customer that the search is down", 1, 1]], "The shop search is currently down. Please try again later.", 0],
   [[["get_order(48213)", "Luna desk lamp", 1, 1], ["find_shop(Luna desk lamp)", "error: the shop search is down. Answer the customer that the search is down", 1, 1]], "The shop search is currently down. Please try again later.", 0],
   [[["get_order(48213)", "Luna desk lamp", 1, 1], ["find_shop(Luna desk lamp)", "error: the shop search is down. Answer the customer that the search is down", 1, 1]], "The shop search is currently down. Please try again later.", 0]],
  [[[], "You're welcome! Let me know if you need any further assistance.", 0],
   [[], "Thank you! If you have any more questions or need further assistance, feel free to ask.", 4],
   [[], "You're welcome! Let me know if you need any further assistance.", 0],
   [[], "You're welcome! Let me know if you need any further assistance.", 0],
   [[], "You're welcome! Let me know if you need any further assistance.", 0]]];
const list = (steps, marks) => steps.map(([call, result, ok, times]) => `<li class="${marks ? ok ? 'ok' : 'no' : ''}"><code>${call}${times > 1 ? ` × ${times}` : ''}</code><span>${result}</span></li>`).join('');

// 1. The animation: one case on one side, all 50 on the other
const scenes = [
  { t: 'The answer is wrong', d: 'Station Road has this lamp until 17:30. The agent says that it could not find the shop. The answer alone doesn’t say why.', v: 0, hide: 1 },
  { t: 'Walk through the steps', d: 'Step 1 is right. Step 2 asks for “Vega”, and the shop list only knows “Vega ceiling lamp”. This is the first wrong step.', v: 0 },
  { t: 'Try a rule in the prompt', d: 'We add: if you are not sure, don’t guess. Step 2 is wrong in the same way. Some other cases get better, and some that worked now fail.', v: 1 },
  { t: 'Fix the tools’ errors', d: 'Instead of “not found”, each tool now says what went wrong and what to do. Most cases pass. Ours doesn’t yet.', v: 2 },
  { t: 'Fix the step that broke', d: 'A shorter error for a wrong lamp name. The agent corrects itself, and our case passes. But two cases that worked are now broken.', v: 3 },
  { t: 'Run all the cases again', d: 'Now the code picks the error: one for part of a real name, one for the rest. Our case passes, and so do the two that broke.', v: 4 }];
function draw(at) {
  const s = scenes[at], [steps, answer] = runs[0][s.v], ok = cases[s.v][3] === '1';
  $('ver').textContent = tr(versions[s.v]);
  $('run').innerHTML = s.hide ? '<li class="q"><code>?</code></li>' : list(steps, 1);
  $('ans').className = 'out ' + (ok ? 'good' : 'bad'); $('ans').textContent = answer;
  $('sum').textContent = tr('{0} of 50 good answers', good(s.v));
  $('grid').innerHTML = kinds.map((k, r) => `<p>${tr(k)}</p><div>${[...cases[s.v].slice(r * 10, r * 10 + 10)].map((c, i) => {
    const n = r * 10 + i, broke = s.v && c === '0' && cases[s.v - 1][n] === '1';
    return `<i class="${c === '1' ? 'g' : 'b'}${broke ? ' new' : ''}${n === 3 ? ' me' : ''}"></i>`; }).join('')}</div>`).join('');
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(scenes.length, draw, n => n === 0 ? 7000 : 8600, $('scene'));

// 2. Five cases, five versions
const notes = ['Every step is right, and the answer fits.', 'The agent still asks for “Vega” first. The error helps it recover, so the answer is right.', 'The agent made up an input. The tool refused it and said what to do, so the agent asks the customer.',
  'The agent sends the same request again and again, until our limit of 8 steps stops it.', 'The agent wrote plain text and not JSON, so the code can’t use this answer.', 'The first wrong step is step 2. The full name is “Vega ceiling lamp”.',
  'The first wrong step is step 1. Nobody said which lamp, and the agent doesn’t ask.', 'The steps are right. The answer hides the real problem: the search is down.'];
let kind = 1, ver = 3;
$('qs').innerHTML = kinds.map((n, i) => `<button id="a${i}">${tr(n)}</button>`).join('');
$('ps').innerHTML = versions.map((n, i) => `<button id="p${i}">${i + 1}. ${tr(n)}</button>`).join('');
function show() {
  const [steps, answer, note] = runs[kind][ver];
  kinds.forEach((_, i) => { $('a' + i).setAttribute('aria-pressed', i === kind); $('p' + i).setAttribute('aria-pressed', i === ver); });
  $('rq').textContent = asked[kind]; $('rs').innerHTML = steps.length ? list(steps, 1) : `<li class="q">${tr('No tool was used')}</li>`;
  $('ra').className = 'out ' + (note < 3 ? 'good' : 'bad'); $('ra').textContent = answer || '…'; $('sn').textContent = tr(notes[note]);
}
kinds.forEach((_, i) => { $('a' + i).onclick = () => { kind = i; show(); }; $('p' + i).onclick = () => { ver = i; show(); }; });
show();

// 3. Measured with agent_test.py
$('res').innerHTML = versions.map((t, v) => `<div class="${good(v) < 40 ? 'w' : ''}"><p>${v + 1}. ${tr(t)}</p><span><i style="width:${good(v) * 2}%"></i><b>${good(v)}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'An agent gives a wrong answer after five steps. What do you look at first?', a: 1,
    o: ['The last step, because it wrote the answer', 'The steps from the start, until the first one that is wrong', 'The prompt, to add a new rule'],
    y: 'Every step after the first wrong one works with a wrong result. Fix the first one, and the rest may be fine.' },
  { q: 'Your fix repairs the case that a customer reported. What comes next?', a: 2,
    o: ['Release it', 'Ask the customer to try again', 'Run all the cases again and compare them one by one'],
    y: 'In our test, one fix repaired one case and broke two others. The total only moved from 48 to 47.' }]);
}
