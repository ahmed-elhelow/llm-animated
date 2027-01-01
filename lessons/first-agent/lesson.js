{
// Every step and answer comes from Qwen3-4B through Microsoft Agent Framework, with first_agent_test.py
const versions = ['Short instructions', 'Longer instructions', 'The code sends it back', 'One tool for all three', 'The same tool, named fields'];
const questions = ['I want to buy the lamp from order 30954 again today. Until what time can I come?', 'What are the opening hours of the shop that has the lamp from order 30954?'];
// Good answers of 10 for each version: the first question, then the second
const good = [[1, 10], [6, 10], [10, 10], [10, 10], [10, 10]];
// Order 30954 for each version and question: the steps, the last message, and if it is a good answer
const runs = [
  [[[["t", "get_order(30954)", "Nova wall lamp"]], "The lamp from order 30954 is the Nova wall lamp. Now, I need to find out the opening hours of the shop that has this lamp in stock. Let me call the find_shop function with the lamp name.", 0],
   [[["t", "get_order(30954)", "Nova wall lamp"], ["t", "find_shop(Nova wall lamp)", "Mill Lane"], ["t", "opening_hours(Mill Lane)", "11:00 to 20:00"]], "The opening hours of the shop that has the lamp from order 30954 are 11:00 to 20:00.", 1]],
  [[[["t", "get_order(30954)", "Nova wall lamp"]], "The lamp from order 30954 is the Nova wall lamp. What is the opening time of the shop that has this lamp in stock?", 0],
   [[["t", "get_order(30954)", "Nova wall lamp"], ["t", "find_shop(Nova wall lamp)", "Mill Lane"], ["t", "opening_hours(Mill Lane)", "11:00 to 20:00"]], "The opening hours of the shop that has the lamp from order 30954 are 11:00 to 20:00.", 1]],
  [[[["t", "get_order(30954)", "Nova wall lamp"], ["s", "The lamp from order 30954 is the Nova wall lamp. What is the opening time of the shop that has this lamp in stock?"], ["c", "You have not answered yet. Use the next tool."], ["t", "find_shop(Nova wall lamp)", "Mill Lane"], ["s", "The shop that has the Nova wall lamp is located at Mill Lane. What are the opening hours of this shop?"], ["c", "You have not answered yet. Use the next tool."], ["t", "opening_hours(Mill Lane)", "11:00 to 20:00"]], "The shop at Mill Lane is open from 11:00 to 20:00. You can come until 20:00 to buy the Nova wall lamp.", 1],
   [[["t", "get_order(30954)", "Nova wall lamp"], ["t", "find_shop(Nova wall lamp)", "Mill Lane"], ["t", "opening_hours(Mill Lane)", "11:00 to 20:00"]], "The opening hours of the shop that has the lamp from order 30954 are 11:00 to 20:00.", 1]],
  [[[["t", "shop_for_order(30954)", "Nova wall lamp, Mill Lane, 11:00 to 20:00"]], "The lamp from order 30954 is available at Mill Lane until 20:00.", 1],
   [[["t", "shop_for_order(30954)", "Nova wall lamp, Mill Lane, 11:00 to 20:00"]], "The shop that has the lamp from order 30954 is open from 11:00 to 20:00.", 1]],
  [[[["t", "shop_for_order(30954)", "lamp: Nova wall lamp, shop: Mill Lane, opening hours: 11:00 to 20:00"]], "The lamp from order 30954 is the Nova wall lamp, available at Mill Lane, which is open until 20:00.", 1],
   [[["t", "shop_for_order(30954)", "lamp: Nova wall lamp, shop: Mill Lane, opening hours: 11:00 to 20:00"]], "The shop that has the lamp from order 30954, Mill Lane, is open from 11:00 to 20:00.", 1]]];
const tag = { t: 'The framework runs your tool', s: 'The model writes', c: 'Your code answers' };
const row = ([kind, a, b]) => `<li class="${kind}"><small>${tr(tag[kind])}</small><p dir="ltr" lang="en">${kind === 't' ? `<code>${a}</code> → ${b}` : a}</p></li>`;

// 1. The animation. hide: how many of the steps are still to come
const scenes = [
  { t: 'You write the parts', d: 'Three Python functions, two sentences of instructions, and the question. There is no loop in your code.', v: 0, up: 0 },
  { t: 'The framework runs the tool', d: 'It tells the model about your functions. The model asks for one. The framework runs it and sends the result back.', v: 0, up: 1 },
  { t: 'A sentence ends the run', d: 'The model says what it will do next, but it doesn’t ask for a tool. For the framework, this is the final answer.', v: 0, up: 9 },
  { t: 'Say when to stop', d: 'The instructions now say: keep using the tools until you know the answer. It helps other orders. Here it asks the customer instead.', v: 1, up: 9 },
  { t: 'Let your code check', d: 'If the opening hours were never looked up, your code sends the agent back to work. Here it does this twice, and the answer is right.', v: 2, up: 9 },
  { t: 'Or give it one tool', d: 'The three steps are always the same, so one function can do them. One request, and nothing to forget.', v: 4, up: 9 }];
function draw(at) {
  const s = scenes[at], [steps, answer, ok] = runs[s.v][0], done = s.up === 9;
  $('ins').textContent = s.v === 0 || s.v === 4 ? 'Answer with a short sentence.' : 'Keep using the tools until you know the answer.';
  $('tl').innerHTML = (s.v === 4 ? ['shop_for_order'] : ['get_order', 'find_shop', 'opening_hours']).map(x => `<code>${x}</code>`).join('');
  $('chk').className = s.v === 2 ? 'on' : ''; $('chk').textContent = tr(s.v === 2 ? 'Were the opening hours looked up?' : 'None');
  $('run').innerHTML = steps.filter(r => r[0] !== 's').slice(0, s.up).map(row).join('');
  $('out').className = 'out ' + (done ? ok ? 'good' : 'bad' : 'wait'); $('out').textContent = done ? answer : '…'; $('out').dir = 'ltr';
  $('sum').textContent = done ? tr('{0} of 20 good answers with this version', good[s.v][0] + good[s.v][1]) : '';
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(scenes.length, draw, n => n < 2 ? 6400 : 8600, $('scene'));

// 2. Two questions, five versions
let ver = 0, ask = 0;
$('qs').innerHTML = questions.map((q, i) => `<button id="a${i}">${tr(i ? '“What are the opening hours…”' : '“Until what time can I come?”')}</button>`).join('');
$('ps').innerHTML = versions.map((n, i) => `<button id="p${i}">${i + 1}. ${tr(n)}</button>`).join('');
function show() {
  const [steps, answer, ok] = runs[ver][ask];
  questions.forEach((_, i) => $('a' + i).setAttribute('aria-pressed', i === ask)); versions.forEach((_, i) => $('p' + i).setAttribute('aria-pressed', i === ver));
  $('rq').textContent = questions[ask]; $('rs').innerHTML = steps.map(row).join('');
  $('ra').className = 'out ' + (ok ? 'good' : 'bad'); $('ra').textContent = answer;
  $('sn').textContent = tr('Good answers for ten orders with this question: {0} of 10.', good[ver][ask]);
}
questions.forEach((_, i) => $('a' + i).onclick = () => { ask = i; show(); }); versions.forEach((_, i) => $('p' + i).onclick = () => { ver = i; show(); });
show();

// 3. Measured with first_agent_test.py
$('res').innerHTML = versions.map((t, v) => { const g = good[v][0] + good[v][1]; return `<div class="${g < 20 ? 'w' : ''}"><p>${v + 1}. ${tr(t)}</p><span><i style="width:${g * 5}%"></i><b>${g}</b></span></div>`; }).join('');

// 4. Questions
makeQuiz([
  { q: 'The agent writes: “Let me check the shop information.” What does the framework do?', a: 1,
    o: ['It waits for the next step', 'It ends the run and returns this sentence as the answer', 'It asks the model for a tool'],
    y: 'The reply holds no request for a tool, so the run is over. Your code must decide if the task is finished.' },
  { q: 'Your agent always does the same three steps in the same order. What is the simplest fix?', a: 2,
    o: ['A longer prompt with more rules', 'A larger model', 'One function that does all three steps'],
    y: 'Steps that never change don’t need a model to choose them. In our test, one function answered all 20 questions.' }]);
}
