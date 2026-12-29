{
// 1. The animation. Real scores from reranking.py: all-MiniLM-L6-v2 for the search, ms-marco-MiniLM-L-6-v2 for the second look
const P = ['You can return a lamp within 45 days of delivery. Keep the box.', 'A lamp that arrives broken can be returned for free. Send us a photo first.', 'We do not take back light bulbs, unless they arrive broken.', 'Returns are free in the shop. By post, a return costs 6 euros.', 'We repair lamps for free in the first two years. After that, a repair costs 25 euros.', 'Refunds go to the same card, about five days after we get the lamp.', 'Lamps bought on sale can be changed for another lamp, but we do not refund them.', 'Desk lamps take one bulb. Floor lamps take two.'];
const shown = [[0, .67, -0.2], [1, .66, -1.9], [4, .62, 1.9], [6, .54, -7.1], [3, .50, 4.8]];   // passage, search score, reranker score
const steps = [
  { t: 'The search returns five passages', d: 'All of them are about returns or prices. The one with the answer is last.' },
  { nums: 1, t: 'The search never read them together', d: 'Each passage became numbers long before the question came. The search only compared two lists of numbers.' },
  { read: 1, on: 0, t: 'A reranker reads both at once', d: 'It gets the question and one passage in the same text, and gives one score: how well does this passage answer this question?' },
  { read: 4, on: 3, t: 'Then the next one, and the next', d: 'It has to run again for every passage. That is why it only looks at a few candidates.' },
  { read: 5, on: 4, t: 'The last passage gets the best score', d: '“By post, a return costs 6 euros” answers the question. The score jumps to 4.8.' },
  { read: 5, sort: 1, t: 'Sort by the new score', d: 'The answer moves from last to first. Nothing was added. Only the order changed.' },
  { read: 4, sort: 1, few: 1, t: 'With four candidates, it can’t help', d: 'The answer was in fifth place, so the reranker never saw it. It can only reorder what the search found.' }];
$('cards').innerHTML = shown.map(([i]) => `<div${i === 3 ? ' class="right"' : ''}><p>${P[i]}</p><span><b></b><small></small></span></div>`).join('');
const cards = [...$('cards').children];
function draw(at) {
  const s = steps[at], n = s.read || 0, seen = shown.map((c, k) => [k, c[2]]).filter(c => c[0] < n);
  const order = s.sort ? [...seen].sort((a, b) => b[1] - a[1]).map(c => c[0]).concat(shown.map((_, k) => k).filter(k => k >= n)) : shown.map((_, k) => k);
  cards.forEach((c, k) => {
    const done = k < n; c.style.setProperty('--y', order.indexOf(k));
    c.className = (shown[k][0] === 3 ? 'right ' : '') + (s.on === k ? 'on ' : '') + (s.few && k >= n ? 'out ' : '') + (s.sort && order[0] === k ? 'best ' : '');
    c.querySelector('b').textContent = (done ? shown[k][2] : shown[k][1]).toFixed(done ? 1 : 2); c.querySelector('b').className = done ? 'new' : '';
    c.querySelector('small').textContent = tr(s.few && k >= n ? 'not sent' : done ? 'reranker' : 'search');
  });
  $('how').innerHTML = s.nums ? `<i>${tr('question → numbers')}</i><u>${tr('compared with')}</u><i>${tr('passage → numbers')}</i>` : s.on !== undefined ? `<i class="both">${tr('question + passage → one score')}</i>` : '';
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n === 5 ? 6000 : 5000, $('scene'));

// 2. Four questions, eight passages, real scores. r is the passage that has the answer
const asks = [
  { q: 'How much does it cost to return a lamp by post?', r: 3, e: [.67, .66, .46, .50, .62, .48, .54, .36], c: [-0.2, -1.9, -9.0, 4.8, 1.9, -3.9, -7.1, -9.0] },
  { q: 'Can I return a sale lamp?', r: 6, e: [.75, .70, .50, .42, .54, .51, .69, .33], c: [6.2, 4.9, -5.5, -7.1, -7.3, -2.0, 6.3, -10.3] },
  { q: 'Can I return a light bulb?', r: 2, e: [.62, .65, .66, .24, .41, .40, .57, .41], c: [5.6, 2.6, 4.7, -9.0, -10.3, -5.8, -2.0, -8.4] },
  { q: 'Do you sell lamps for gardens?', r: -1, e: [.42, .49, .35, .21, .44, .32, .47, .38], c: [-7.2, -8.1, -9.5, -11.3, -7.4, -9.8, 0.9, -8.0] }];
let ask = 0;
$('qs').innerHTML = asks.map((a, i) => `<button id="a${i}" dir="auto">${a.q}</button>`).join('');
const row = (i, s, a, cls) => `<li class="${i === a.r ? 'r ' : ''}${cls}"><span>${P[i]}</span><b>${s}</b></li>`;
function list() {
  const a = asks[ask], k = Number($('k').value), bySearch = P.map((_, i) => i).sort((x, y) => a.e[y] - a.e[x]), again = bySearch.slice(0, k).sort((x, y) => a.c[y] - a.c[x]);
  $('kv').textContent = k;
  $('l1').innerHTML = bySearch.map((i, n) => row(i, a.e[i].toFixed(2), a, n < k ? '' : 'out')).join('');
  $('l2').innerHTML = again.map(i => row(i, a.c[i].toFixed(1), a, '')).join('');
  const place = bySearch.indexOf(a.r), first = again[0] === a.r;
  $('ln').textContent = a.r < 0 ? tr('No passage answers this. The reranker still puts one first, because all it does is sort.')
    : place >= k ? tr('The answer is in place {0}, and only {1} went to the reranker. It can’t fix this.', place + 1, k)
    : place === 0 ? tr(first ? 'The search was right already, and the reranker agrees.' : 'The search had the answer first, and the reranker moved it down. It read the general rule as the better answer. That happens too.')
    : first ? tr('The answer moved from place {0} to place 1.', place + 1) : tr('The answer was among the candidates, and the reranker still put another one first.');
  asks.forEach((_, i) => $('a' + i).setAttribute('aria-pressed', i === ask));
}
asks.forEach((_, i) => $('a' + i).onclick = () => { ask = i; list(); }); $('k').oninput = list; list();

// 3. Measured on SQuAD 2.0 with rerank_test.py
$('res').innerHTML = [['Search alone', 191, 'w'], ['Reranking 5 candidates', 246, ''], ['Reranking 10', 255, ''], ['Reranking 20', 260, ''], ['Reranking 50', 260, '']].map(([t, n, c]) => `<div class="${c}"><p>${tr(t)}</p><span><i style="width:${n / 3}%"></i><b>${n}</b></span></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'The right passage is in place 30, and you rerank the first 20. What happens?', a: 2,
    o: ['The reranker finds it and moves it up', 'The search runs again', 'It stays out, because the reranker never sees it'],
    y: 'A reranker sorts the candidates it is given. Send more candidates, or fix the search.' },
  { q: 'Why not skip the search and rerank every passage?', a: 1,
    o: ['Rerankers can’t read long texts', 'It has to read each one with the question, which is too slow for many passages', 'The scores would come out the same'],
    y: 'Embeddings are made once and only compared later. A reranker starts from zero for every question and every passage.' }]);
}
