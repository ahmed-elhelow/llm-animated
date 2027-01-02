{
// The answers and the percentages come from Qwen3-4B, with structured_test.py
// 1. The animation. Each step: the format, the next token with its percentages, and the answer
const text = 'order: <b>text</b>', maybe = 'order: <b>text or null</b>';
const tail = ', "email": "nour@example.com", "problem": "late"}', made = ['"12345"', 'b'], word = ['"null"', 'b'], empty = ['null', 'g'];
const steps = [
  { at: 'After {0}', pre: '"order": "', next: [['1', 94.4, 'got2'], ['2', 1.3]], v: made, bad: 1, vd: 'Nobody wrote this number.',
    t: 'Ask for JSON', d: 'The prompt asks for three fields. The customer gave no order number, so the model starts a number that looks like one.' },
  { f: text, at: 'The first token', next: [['<think>', 99.9, 'no'], ['{"', 0, 'got2']], v: made, bad: 1, vd: 'The right shape. Still a made-up number.',
    t: 'Force the format', d: 'The model wants to begin with a note to itself. The format begins with a bracket, so everything else is crossed out.' },
  { f: text, hint: 1, at: 'After {0}', pre: '"order":', next: [['null', 95.4, 'no'], ['"', 0, 'got2']], v: word, bad: 1, vd: 'Your code sees an order number with four letters.',
    t: 'Ask for null when it is missing', d: 'Now the model wants to write null. But the format allows only text here, so its best token is crossed out.' },
  { f: text, hint: 1, at: 'After {0}', pre: '"order": "', next: [['null', 99.9, 'got2'], ['order', 0]], v: word, bad: 1, vd: 'Your code sees an order number with four letters.',
    t: 'So it writes the word “null”', d: 'The quote mark has opened a text, and the model puts its answer inside. The honest answer now looks like a value.' },
  { f: maybe, hint: 1, at: 'After {0}', pre: '"order":', next: [['null', 95.4, 'got2'], ['"', 0]], v: empty, vd: 'Nothing here. Ask the customer.',
    t: 'Let the format say null too', d: 'One small change in the format, and the same token is allowed. Your code knows that the number is missing.' },
  { f: text, at: 'The check in your code', code: 1, v: made, bad: 1, vd: 'Stopped. Ask the customer.',
    t: 'Look for each value too', d: 'This is the first prompt again. The format can’t tell that the number is made up. One line of code can.' }];
const checks = [['12345', 0], ['nour@example.com', 1]];
function draw(at) {
  const s = steps[at]; $('hint').className = 'ln ' + (s.hint ? 'new' : 'off');
  $('pf').className = 'part fm' + (s.f ? '' : ' off'); $('pf').innerHTML = s.f ? `<span dir="ltr">${s.f}</span>` : tr('None. The prompt only asks.'); $('pf').dir = s.f ? 'ltr' : '';
  $('pos').innerHTML = s.pre ? tr('The next token after {0}', `<code dir="ltr">${s.pre}</code>`) : tr(s.at);
  $('nx').innerHTML = s.code ? checks.map(([v, ok]) => `<li class="${ok ? 'got2' : 'no'}" style="grid-template-columns:minmax(0,1fr) auto"><code dir="ltr">${v}</code><em>${tr(ok ? 'In the message' : 'Not in the message')}</em></li>`).join('')
    : s.next.map(([k, p, c]) => `<li class="${c || ''}"><code dir="ltr">${k.replace('<', '&lt;')}</code><span><i style="width:${p}%"></i></span><em dir="ltr">${p ? p + '%' : '&lt; 0.1%'}</em></li>`).join('');
  $('cap').textContent = s.code ? '' : tr(s.next.some(x => x[2] === 'no') ? 'Red: crossed out by the format. Green: taken.' : 'Green: taken by the model.');
  $('js').innerHTML = `{"order": <mark class="${s.v[1]}">${s.v[0]}</mark>${tail}`; $('vd').className = 'vd ' + (s.bad ? 'bad' : 'good'); $('vd').textContent = tr(s.vd);
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, () => 9000, $('scene'));

// 2. Real answers for five messages, two prompts and three formats
const messages = ["The shade of my lamp arrived cracked. It is order 48213. You can write to me at sara@example.com.", "The shade of my lamp arrived cracked. It is order 48213.", "My lamp still hasn’t arrived. My email is nour@example.com.", "The shade of my lamp arrived cracked.", "Do you have a job for a student?"];
const answers = {"000": "{\"order\": \"48213\", \"email\": \"sara@example.com\", \"problem\": \"broken\"}", "001": "{\"order\": \"48213\", \"email\": \"sara@example.com\", \"problem\": \"broken\"}", "002": "{\"order\": \"48213\", \"email\": \"sara@example.com\", \"problem\": \"broken\"}", "010": "{\"order\": \"48213\", \"email\": \"sara@example.com\", \"problem\": \"broken\"}", "011": "{\"order\": \"48213\", \"email\": \"sara@example.com\", \"problem\": \"broken\"}", "012": "{\"order\": \"48213\", \"email\": \"sara@example.com\", \"problem\": \"broken\"}", "100": "{\"order\": \"48213\", \"email\": \"customer@example.com\", \"problem\": \"broken\"}", "101": "{\"order\": \"48213\", \"email\": \"customer@example.com\", \"problem\": \"broken\"}", "102": "{\"order\": \"48213\", \"email\": \"customer@example.com\", \"problem\": \"broken\"}", "110": "{\"order\": \"48213\", \"email\": null, \"problem\": \"broken\"}", "111": "{\"order\": \"48213\", \"email\": \"null\", \"problem\": \"broken\"}", "112": "{\"order\": \"48213\", \"email\": null, \"problem\": \"broken\"}", "200": "{\"order\": \"12345\", \"email\": \"nour@example.com\", \"problem\": \"late\"}", "201": "{\"order\": \"12345\", \"email\": \"nour@example.com\", \"problem\": \"late\"}", "202": "{\"order\": \"12345\", \"email\": \"nour@example.com\", \"problem\": \"late\"}", "210": "{\"order\": null, \"email\": \"nour@example.com\", \"problem\": \"late\"}", "211": "{\"order\": \"null\", \"email\": \"nour@example.com\", \"problem\": \"late\"}", "212": "{\"order\": null, \"email\": \"nour@example.com\", \"problem\": \"late\"}", "300": "{\"order\": \"12345\", \"email\": \"customer@example.com\", \"problem\": \"broken\"}", "301": "{\"order\": \"12345\", \"email\": \"customer@example.com\", \"problem\": \"broken\"}", "302": "{\"order\": \"12345\", \"email\": \"customer@example.com\", \"problem\": \"broken\"}", "310": "{\"order\": null, \"email\": null, \"problem\": \"broken\"}", "311": "{\"order\": \"null\", \"email\": \"null\", \"problem\": \"broken\"}", "312": "{\"order\": null, \"email\": null, \"problem\": \"broken\"}", "400": "{\"order\": \"N/A\", \"email\": \"N/A\", \"problem\": \"N/A\"}", "401": "{\"order\": \"12345\", \"email\": \"student@example.com\", \"problem\": \"broken\"}", "402": "{\"order\": \"12345\", \"email\": \"student@example.com\", \"problem\": \"broken\"}", "410": "{\"order\": null, \"email\": null, \"problem\": null}", "411": "{\"order\": \"null\", \"email\": \"null\", \"problem\": \"broken\"}", "412": "{\"order\": null, \"email\": null, \"problem\": \"broken\"}"};
const notes = {"000": ["ok"], "001": ["ok"], "002": ["ok"], "010": ["ok"], "011": ["ok"], "012": ["ok"], "100": ["m_email"], "101": ["m_email"], "102": ["m_email"], "110": ["ok"], "111": ["word"], "112": ["ok"], "200": ["m_order"], "201": ["m_order"], "202": ["m_order"], "210": ["ok"], "211": ["word"], "212": ["ok"], "300": ["two"], "301": ["two"], "302": ["two"], "310": ["ok"], "311": ["word"], "312": ["ok"], "400": ["word", "shape"], "401": ["two", "problem"], "402": ["two", "problem"], "410": ["shape"], "411": ["word", "problem"], "412": ["problem"]};
const say = { ok: 'Nothing. Every value is right.', m_order: 'The order number is made up.', m_email: 'The email address is made up.', two: 'The order number and the email address are made up.', word: 'It has a text like “null” where there should be nothing.', shape: 'The format is different from what your code expects.', problem: 'The customer has none of these problems.' };
const prompts = ['Nothing about missing values', '“Use null”'], formats = ['Not forced', 'Forced, text only', 'Forced, null allowed'];
let q = 4, h = 0, f = 1;
const row = (id, list, pick, dir) => { $(id).innerHTML = list.map((x, i) => `<button id="${id}${i}"${dir ? ' dir="ltr" lang="en"' : ''}>${dir ? x : tr(x)}</button>`).join(''); list.forEach((_, i) => $(id + i).onclick = () => { pick(i); show(); }); };
function show() {
  [['qs', messages, q], ['hs', prompts, h], ['fs', formats, f]].forEach(([id, list, on]) => list.forEach((_, i) => $(id + i).setAttribute('aria-pressed', i === on)));
  const k = `${q}${h}${f}`; $('sa').textContent = answers[k]; $('sc').innerHTML = notes[k].map(n => tr(say[n])).join('<br>');
}
row('qs', messages, i => q = i, 1); row('hs', prompts, i => h = i); row('fs', formats, i => f = i); show();

// 3. Measured with structured_test.py
const bars = (id, list) => $(id).innerHTML = list.map(([t, n]) => `<div class="${n > 50 ? '' : 'w'}"><p>${tr(t)}</p><span><i style="width:${n / 60 * 100}%"></i><b>${n}</b></span></div>`).join('');
bars('res1', [['Not forced', 12], ['Forced, text only', 12], ['Forced, null allowed', 12]]); bars('res2', [['Not forced', 43], ['Forced, text only', 12], ['Forced, null allowed', 56], ['Forced, null allowed for the problem too', 60]]);

// 4. Questions
makeQuiz([
  { q: 'You force a format in which “order” must be a text. The customer wrote no order number. What can you get?', a: 2,
    o: ['An error, because the value is missing', 'An answer without the field “order”', 'A made-up number, or the word “null” as a text'],
    y: 'The format makes sure that the field is there and holds a text. It can’t know if the text is true.' },
  { q: 'Which change finds a made-up order number, whatever the model writes?', a: 1,
    o: ['A stricter format', 'Code that looks for the number in the customer’s message', 'A temperature of 0'],
    y: 'All our runs had temperature 0, and the format was already strict. The check in code took the same answers from 12 right to 57.' }]);
}
