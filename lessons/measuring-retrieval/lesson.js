{
// 1. The animation. Places come from measuring.py: how many words match, or all-MiniLM-L6-v2
const T = [['How much does it cost to return a lamp by post?', 'Returns by post', 1, 5], ['Can I return a light bulb?', 'Light bulbs', 4, 1], ['Can I return a sale lamp?', 'Sale lamps', 3, 3], ['When do I get my money back?', 'Refunds', 2, 1],
  ['My lamp came in pieces. What now?', 'Broken lamps', 2, 1], ['What does a repair cost in the third year?', 'Repairs', 1, 1], ['How many bulbs does a floor lamp need?', 'Bulbs per lamp', 8, 1], ['When does the money reach my card?', 'Refunds', 1, 1]];
const steps = [
  { rows: 1, w: 1, m: 1, k: 1, t: 'You try one question', d: 'Search by words puts the right passage first. Search by meaning puts it fifth. So words is better?' },
  { rows: 8, t: 'Write down more questions', d: 'For each one, note which passage has the answer. A person does this part. It is called labelling.' },
  { rows: 8, w: 1, k: 1, sum: 1, t: 'Run the first search on all of them', d: 'Write down the place of the right passage every time. Words gets it first for 3 of the 8.' },
  { rows: 8, w: 1, m: 1, k: 1, sum: 1, t: 'Run the second on the same questions', d: 'Meaning gets it first for 6. The one question you tried at the start was the odd one.' },
  { rows: 8, w: 1, m: 1, k: 3, sum: 1, t: 'Now count the first three places', d: 'If you send three passages to the model, third place is good enough. The gap shrinks to 6 against 7.' },
  { rows: 8, w: 1, m: 1, k: 1, sum: 1, look: 1, t: 'Then read the ones it missed', d: 'The total says which search is ahead. The misses, like “by post”, say what to fix next.' }];
$('grid').innerHTML = `<div class="h"><span>${tr('Question')}</span><span>${tr('Right passage')}</span><span>${tr('Words')}</span><span>${tr('Meaning')}</span></div>` + T.map(r => `<div><span>${r[0]}</span><em>${r[1]}</em><b></b><b></b></div>`).join('') + '<div class="sum"><span id="sl"></span><em></em><b id="s1" dir="auto"></b><b id="s2" dir="auto"></b></div>';
const rows = [...$('grid').children].slice(1, 9);
function draw(at) {
  const s = steps[at];
  rows.forEach((e, i) => {
    e.className = (i < s.rows ? '' : 'off ') + (s.w || s.m ? '' : 'lb ') + (s.look && T[i][3] > 1 ? 'look' : s.look ? 'dim' : '');
    [[2, s.w, T[i][2]], [3, s.m, T[i][3]]].forEach(([c, on, v]) => { e.children[c].textContent = on ? v : ''; e.children[c].className = !on ? '' : v <= s.k ? 'ok' : 'no'; });
  });
  const count = c => T.filter(r => r[c] <= s.k).length;
  $('sl').textContent = s.sum ? tr(s.k === 1 ? 'In first place' : 'In the first three') : ''; $('s1').textContent = s.sum && s.w ? tr('{0} of 8', count(2)) : ''; $('s2').textContent = s.sum && s.m ? tr('{0} of 8', count(3)) : '';
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, () => 5600, $('scene'));

// 2. Smaller tests, drawn from the real results. One bit per question: was the right passage in the first 5?
const bits = h => [...h].flatMap(c => { const v = parseInt(c, 16); return [v >> 3 & 1, v >> 2 & 1, v >> 1 & 1, v & 1]; });
const hits = { words: bits('ffbfffffd7fffffffffbff7fffeffffffffffffffffdbfffffefffbdfffeffffd7ffffbffffffffdfdefefff7ddfffffffbffffffdfffffffff7ffffdfffbffffff7ffffffeffefffffffffffffdfef9ff7ffffff5ff5ffffffffffffffffffffdbffffdffffffffffffffffffff7ff7e7fefffffffffdefedffff7fff'), meaning: bits('7ffffeffb7fefb3bffffffffeffffef7fded7fffbffffdffffe7ffffffff7ffff7fefebffffffffffdffe6ff7ffffdf7ffdfdffdfdffdfffef65ffffefffbffffbf7ffeeeffbfefbffbf2ffaffa9fbfff7ff7ffff57ffffeef6f7ffffffbfdefefedffff9fffefffffffffffdefffffbffdff7ffffdfffef77dfb3fbff'), both: bits('ffffffffdffffffffffbfffffffffff7fdfffffffffffdffffeffffdffffffffdffeffbffffffffdfdffeeffffdffdf7fffffffffdfffffffff7ffffffffbffffff7fffefffffeffffff7fffffeffffbf7fffffffdfffffffffffffffffffdffefffffffffffffffffffffffffff7ffffffff7ffffffffef7fffb77fff') };
const pairs = [['words', 'meaning', 'Words against meaning'], ['both', 'words', 'Both together against words']], names = { words: 'Words', meaning: 'Meaning', both: 'Both' };
const sizes = [10, 20, 50, 100, 200, 500]; let pair = 0, log = [];
$('pr').innerHTML = pairs.map((p, i) => `<button id="p${i}">${tr(p[2])}</button>`).join('');
const total = k => hits[k].reduce((a, b) => a + b, 0) / 10;
function drawSample() {
  const n = sizes[$('n').value], [a, b] = pairs[pair], pick = () => Math.floor(Math.random() * 1000); let x = 0, y = 0;
  for (let i = 0; i < n; i++) { const q = pick(); x += hits[a][q]; y += hits[b][q]; }
  log.push([x / n * 100, y / n * 100]);
}
function report() {
  const [a, b] = pairs[pair], n = sizes[$('n').value], now = log[log.length - 1], bad = log.filter(r => r[0] < r[1]).length, tie = log.filter(r => r[0] === r[1]).length, show = v => (n > 100 ? v.toFixed(1) : Math.round(v)) + '%';
  $('nv').textContent = n; $('na').textContent = tr(names[a]); $('nb').textContent = tr(names[b]); $('va').textContent = show(now[0]); $('vb').textContent = show(now[1]);
  $('fa').textContent = total(a).toFixed(1) + '%'; $('fb').textContent = total(b).toFixed(1) + '%';
  $('log').innerHTML = log.slice(-100).map(r => `<i class="${r[0] > r[1] ? 'g' : r[0] < r[1] ? 'b' : ''}"></i>`).join('');
  $('ln').textContent = log.length === 1 ? tr(now[0] > now[1] ? 'This test agrees with the full one. Draw a few more.' : now[0] < now[1] ? 'This test picked the wrong search. Draw a few more.' : 'A tie. This test can’t tell them apart. Draw a few more.')
    : tr('{0} tests of {1} questions: {2} right, {3} picked the wrong search, {4} tied.', log.length, n, log.length - bad - tie, bad, tie);
  pairs.forEach((_, i) => $('p' + i).setAttribute('aria-pressed', i === pair));
}
const fresh = () => { log = []; drawSample(); report(); };
pairs.forEach((_, i) => $('p' + i).onclick = () => { pair = i; fresh(); }); $('n').oninput = fresh;
$('d1').onclick = () => { drawSample(); report(); }; $('d50').onclick = () => { for (let i = 0; i < 50; i++) drawSample(); report(); }; fresh();

// 3. Measured on SQuAD 2.0 with retrieval_test.py
$('res').innerHTML = [['By meaning', 904, 950], ['By words', 948, 966], ['Both together', 963, 984], ['Both, then reranked', 983, 989]].map(([t, a, b]) => `<div><p>${tr(t)} <em>${tr('(first 10: {0})', b)}</em></p><span><i style="width:${a / 10}%"></i><b>${a}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'With 20 test questions, the old search finds 17 and the new one finds 18. What do you know?', a: 2,
    o: ['The new search is 5% better', 'The old search is broken', 'Very little, since one question is worth 5 points'],
    y: 'One other question in the set could turn it around. Look at that question, and test with more of them.' },
  { q: 'Your team wrote the test questions while reading the documents. Which search does that help?', a: 0,
    o: ['Search by words, because the questions copy the wording', 'Search by meaning, because the questions are clearer', 'Neither, a test set is always neutral'],
    y: 'People reuse the words in front of them. Real customers don’t have your document open. Take questions from real chats if you can.' }]);
}
