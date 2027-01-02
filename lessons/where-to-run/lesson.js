{
// Prices from Microsoft's pages for Central US, read on 2 January 2027. The same arithmetic as in cost.py
const MESSAGES = 5, MINUTES = 5, MEMORY = 2;
const functionsCost = (chats, sec) => Math.max(0, chats * MESSAGES * sec * MEMORY - 100000) * 0.000026 + Math.max(0, chats * MESSAGES - 250000) * 0.4 / 1e6;
const foundryCost = (chats, wait) => chats * (MINUTES + wait) / 60 * (0.0994 + MEMORY * 0.0118), appCost = 13.14;
const money = v => '$' + (v < 100 ? v.toFixed(2) : Math.round(v).toLocaleString('en-US'));

// 1. The animation: one chat on a line of 20 minutes, and what each place asks money for
const work = Array.from({ length: MESSAGES }, (_, i) => [i * 1.15 + .1, 10 / 60]);
const scenes = [
  { place: 'One chat', paid: [], t: 'One chat', d: 'A customer writes five messages in five minutes. Your code works ten seconds for each one. The rest is reading and typing.' },
  { place: 'Azure Functions', paid: work, cost: functionsCost(1000, 10), t: 'Azure Functions: you pay for the work', d: 'Only the seconds in which your code runs count. A thousand such chats just fit into the free part of each month.' },
  { place: 'App Service', paid: [[0, 20]], all: true, cost: appCost, t: 'App Service: you pay for the month', d: 'The server is yours all the time, with one chat or with thousands. The bill is the same every month.' },
  { place: 'Foundry hosted agents', paid: [[0, 5]], wait: [5, 15], cost: foundryCost(1000, 15), t: 'Foundry: you pay for the chat and the waiting', d: 'Each customer gets a server. When the chat ends, it waits 15 minutes in case they come back. Three quarters of the bill is waiting.' },
  { place: 'Foundry hosted agents', paid: [[0, 5]], wait: [5, 2], cost: foundryCost(1000, 2), t: 'Let it wait for two minutes', d: 'The same chats cost about a third. If the customer comes back later, the chat is still there, but the first answer takes longer.' }];
const bar = (cls, [at, len]) => `<i class="${cls}" style="inset-inline-start:${at * 5}%;width:max(${len * 5}%,5px)"></i>`;
function draw(at) {
  const s = scenes[at];
  $('place').textContent = tr(s.place); $('line').innerHTML = (s.all ? '' : bar('talk', [0, 5])) + s.paid.map(p => bar('paid', p)).join('') + (s.wait ? bar('wait', s.wait) : '') + (s.place === 'One chat' ? work.map(p => bar('wk', p)).join('') : '');
  $('cost').textContent = s.cost === undefined ? '–' : money(s.cost); $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(scenes.length, draw, () => 9000, $('scene'));

// 2. Your own numbers
function show() {
  const chats = [100, 300, 1000, 3000, 10000, 30000][$('chats').value], sec = +$('sec').value, wait = +$('wait').value;
  $('chatsv').textContent = chats.toLocaleString('en-US'); $('secv').textContent = sec; $('waitv').textContent = wait;
  const rows = [['Azure Functions', functionsCost(chats, sec)], ['App Service, one small server', appCost], ['Foundry hosted agents', foundryCost(chats, wait)]], top = Math.max(...rows.map(r => r[1]));
  $('bills').innerHTML = rows.map(([n, c]) => `<div><p>${tr(n)}</p><span><i style="width:${Math.max(.5, c / top * 100)}%"></i><b dir="ltr">${money(c)}</b></span></div>`).join('');
}
['chats', 'sec', 'wait'].forEach(x => $(x).oninput = show); show();

// 3. Questions
makeQuiz([
  { q: 'Your app sends the message and waits for the answer. The server stops halfway. What is the simplest fix?', a: 0,
    o: ['The app tries again, and the function that pays checks first', 'A durable service', 'A larger server'],
    y: 'Somebody is waiting, so somebody notices. Trying again is enough, if a second try can’t pay twice.' },
  { q: 'A manager says yes at night, and the work starts after that. The server stops. Who goes on?', a: 1,
    o: ['The manager’s browser', 'Only a service that saved the state and notices by itself', 'Azure Functions does it by itself'],
    y: 'Nobody waits for an answer, so nobody would notice. This is the case for Durable, or for the recovery in Foundry.' }]);
}
