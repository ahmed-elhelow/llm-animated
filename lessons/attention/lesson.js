{
// All numbers below were measured with SmolLM2-135M (see real_attention.py)
const words = g => ['When', 'Omar', 'and', 'Sara', 'went', 'to', 'the', 'shop', ',', g, 'gave', 'a', 'lamp', 'to'];
// Weights of the last token in layer 24, head 1 (%)
const weights = { Omar: [5.4, 13.9, 0.9, 73.1, 0.1, 0.0, 0.3, 0.2, 0.1, 5.2, 0.1, 0.2, 0.4, 0.1], Sara: [3.1, 70.2, 2.4, 11.4, 0.1, 0.1, 0.3, 0.1, 0.1, 11.7, 0.1, 0.1, 0.2, 0.1] };
// After cutting the link from the last token to one word: [Sara %, Omar %, top guess, its %]. The first row has no cut
const cuts = {
  Omar: [[83.9, 0.1, "Sara", 83.9], [85.8, 0.9, "Sara", 85.8], [87.2, 0.0, "Sara", 87.2], [86.3, 0.0, "Sara", 86.3], [0.1, 19.3, "the", 20.4], [83.7, 0.1, "Sara", 83.7], [84.3, 0.1, "Sara", 84.3], [84.1, 0.1, "Sara", 84.1], [85.3, 0.1, "Sara", 85.3], [84.5, 0.0, "Sara", 84.5], [35.0, 25.0, "Sara", 35.0], [71.2, 0.1, "Sara", 71.2], [84.3, 0.1, "Sara", 84.3], [59.6, 0.3, "Sara", 59.6]],
  Sara: [[0.2, 95.2, "Omar", 95.2], [0.2, 95.3, "Omar", 95.3], [65.6, 0.6, "Sara", 65.6], [0.4, 93.6, "Omar", 93.6], [0.0, 92.0, "Omar", 92.0], [0.2, 95.3, "Omar", 95.3], [0.2, 95.4, "Omar", 95.4], [0.2, 95.2, "Omar", 95.2], [0.3, 95.5, "Omar", 95.5], [0.1, 95.6, "Omar", 95.6], [9.6, 56.9, "Omar", 56.9], [0.2, 88.1, "Omar", 88.1], [0.2, 95.0, "Omar", 95.0], [0.1, 91.9, "Omar", 91.9]] };
const pct = p => (p < 10 ? p : Math.round(p)) + '%';
const bars = (el, title, r) => { el.innerHTML = `<p>${title}</p>` + ['Sara', 'Omar'].map((n, i) => `<div><b>${n}</b><s><i></i></s><span></span></div>`).join(''); setBars(el, r); };
const setBars = (el, r) => [0, 1].forEach(i => { const d = el.children[i + 1]; d.children[1].firstChild.style.width = r ? r[i] + '%' : 0; d.children[2].textContent = r ? pct(r[i]) : '?'; });

// 1. The animation
const steps = [
  { g: 'Omar', t: 'The model has to continue after “to”', d: 'Someone gets the lamp. The sentence has two names, and only one of them makes sense.' },
  { g: 'Omar', me: 1, t: 'The word “to” knows nothing by itself', d: 'When we blocked its view of all the other words, neither name was among the model’s top guesses.' },
  { g: 'Omar', me: 1, on: 1, t: 'So it looks back at every word', d: 'Each word gets a weight. The thicker the line, the more “to” pulls from it.' },
  { g: 'Omar', me: 1, on: 1, p: 1, t: 'Most of it comes from “Sara”', d: 'One head, a unit that looks back, gives Sara 73%. The model then predicts Sara, at 84%.' },
  { g: 'Sara', me: 1, chg: 1, t: 'Now change one word', d: 'This time Sara is the one giving. Everything else stays the same, including “to”.' },
  { g: 'Sara', me: 1, chg: 1, on: 1, p: 1, t: 'The look back moves to “Omar”', d: 'The same head now gives the first Omar 70%, and the prediction flips to Omar, at 95%.' },
  { g: 'Omar', me: 1, on: 1, cut: 3, p: 1, t: 'Is that link really what matters?', d: 'Back to the first sentence. We cut the link from “to” to “Sara” in all heads, and Sara falls from 84% to 0.1%.' },
  { g: 'Omar', me: 1, on: 1, cut: 7, p: 1, t: 'Cutting “shop” changes almost nothing', d: 'Sara stays at 85%. So the prediction depends on the link to “Sara”, and not on just any link.' }];
const sent = $('sent');
sent.innerHTML = words('Omar').map(() => '<span class="w"><span></span><small></small></span>').join('') + '<svg aria-hidden="true"></svg>';
const spans = [...sent.querySelectorAll('.w')], svg = sent.querySelector('svg');
bars($('pred'), tr('What comes next'), null);
let now = steps[0];
function arcs() {
  svg.innerHTML = '';
  if (!now.on) return;
  const box = sent.getBoundingClientRect(), at = i => { const r = spans[i].getBoundingClientRect(); return [r.left - box.left + r.width / 2, r.top - box.top - 4]; }, [x1, y1] = at(13);
  weights[now.g].forEach((w, i) => {
    if (i === 13 || (w < 2 && i !== now.cut)) return;
    const [x2, y2] = at(i), top = Math.min(y1, y2) - Math.min(74, 22 + Math.abs(x1 - x2) * .16);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', `M${x1} ${y1} C${x1} ${top} ${x2} ${top} ${x2} ${y2}`); p.setAttribute('stroke-width', i === now.cut ? 3 : 1.5 + w / 9);
    if (i === now.cut) p.setAttribute('class', 'cut'); else p.style.opacity = now.cut !== undefined ? .3 : .35 + w / 130;
    svg.append(p);
  });
}
function draw(n) {
  const s = now = steps[n], ws = words(s.g);
  spans.forEach((e, i) => {
    const w = weights[s.g][i];
    e.children[0].textContent = ws[i]; e.children[1].textContent = s.on && s.cut === undefined && w >= 1 ? Math.round(w) + '%' : '';
    e.className = 'w' + (s.me && i === 13 ? ' me' : '') + (s.chg && i === 9 ? ' chg' : '') + (s.cut === i ? ' off' : '');
    e.style.background = s.on && s.cut === undefined && i < 13 && !(s.chg && i === 9) ? `color-mix(in srgb, #2f6be0 ${Math.min(100, w * 1.35)}%, #202e5c)` : '';
  });
  setBars($('pred'), s.p ? cuts[s.g][s.cut === undefined ? 0 : s.cut + 1] : null);
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d); arcs();
}
new ResizeObserver(arcs).observe(sent);
makePlayer(steps.length, draw, () => 5000, $('scene'));

// 2. Cut a link
let giver = 'Omar', cut = 3;
bars($('cutp'), '', cuts.Omar[0]); $('cutp').firstChild.remove(); $('cutp').prepend(document.createElement('p'));
$('which').innerHTML = ['Omar', 'Sara'].map(g => `<button id="g${g}">${g} gave a lamp</button>`).join('');
$('cutw').innerHTML = words('Omar').map((_, i) => `<button class="w" id="c${i}"></button>`).join('');
function showCut() {
  const ws = words(giver), full = cuts[giver][0], r = cuts[giver][cut === null ? 0 : cut + 1], want = giver === 'Omar' ? 0 : 1, name = ['Sara', 'Omar'][want];
  ['Omar', 'Sara'].forEach(g => $('g' + g).setAttribute('aria-pressed', g === giver));
  ws.forEach((w, i) => { const b = $('c' + i); b.textContent = w; b.className = 'w' + (i === cut ? ' off' : '') + (i === 13 ? ' me' : ''); b.disabled = i === 13; if (i < 13) b.setAttribute('aria-pressed', i === cut); });
  setBars($('cutp'), r);
  const d = r[want] - full[want], first = cut === null ? '' : tr('Without the link to “{0}”, {1} goes from {2} to {3}. ', ws[cut], name, pct(full[want]), pct(r[want]));
  $('cutn').textContent = cut === null ? tr('No link is cut.') : first + (Math.abs(d) < 5 ? tr('It hardly matters here.') : d > -40 ? tr('It helps, but the model copes without it.') : r[2] === ws[cut] || r[2] === name ? tr('The prediction gets much weaker.') : tr('The model’s top guess is now “{0}”, at {1}.', r[2], pct(r[3])));
}
['Omar', 'Sara'].forEach(g => $('g' + g).onclick = () => { giver = g; cut = null; showCut(); });
words('Omar').forEach((_, i) => $('c' + i).onclick = () => { cut = cut === i ? null : i; showCut(); });
showCut();

// 3. Four heads. Rows: the word that looks. Columns: the words up to and including itself (%)
const heads = [
  { n: "Finds the right name", l: 24, h: 1, f: 13, d: "Here “to” and “gave” look for the person who fits.", a: [[100],[99,1],[89,10,1],[91,3,2,4],[98,0,0,0,1],[85,5,0,10,0,0],[90,2,2,4,1,1,1],[85,6,1,5,0,0,1,2],[38,31,2,27,0,0,1,0,0],[80,1,5,2,7,3,1,1,0,0],[9,5,1,84,0,0,0,0,0,1,0],[84,0,1,7,1,0,0,3,0,0,2,1],[93,1,1,2,0,0,0,0,0,0,0,0,1],[5,14,1,73,0,0,0,0,0,5,0,0,0,0]] },
  { n: "Looks one word back", l: 17, h: 1, f: 13, d: "It mostly looks at the word just before.", a: [[100],[99,1],[14,84,2],[7,21,71,1],[2,0,2,96,0],[4,0,0,14,82,0],[5,0,0,0,5,90,0],[19,0,0,0,0,22,58,1],[10,0,0,0,0,0,3,87,0],[18,0,0,0,0,0,0,8,72,1],[6,0,0,0,0,0,0,0,3,91,1],[10,0,0,0,0,0,0,0,0,4,86,0],[19,0,0,0,0,0,0,0,0,0,23,58,1],[4,0,0,0,0,0,0,0,0,0,0,4,91,1]] },
  { n: "Spots a repeated word", l: 9, h: 2, f: 9, d: "When a name comes up again, it points to the first time.", a: [[100],[86,14],[88,0,11],[97,1,0,1],[91,1,3,0,5],[84,0,1,0,0,14],[30,1,2,0,1,0,65],[29,1,0,0,0,0,64,6],[35,0,1,0,0,0,62,0,2],[7,82,0,0,0,0,9,0,0,1],[24,0,2,1,8,3,49,0,1,0,12],[31,1,0,0,0,0,60,0,2,0,0,5],[32,1,0,0,0,0,62,0,0,0,0,0,4],[27,0,0,0,0,6,53,0,1,0,2,0,0,10]] },
  { n: "Parks on the first word", l: 29, h: 1, f: 13, d: "From nearly every word, it puts most of its weight on “When”.", a: [[100],[97,3],[97,3,0],[84,7,1,8],[98,1,0,1,0],[80,7,0,13,0,0],[96,2,0,2,0,0,0],[88,4,1,6,0,0,0,0],[44,25,1,29,0,0,0,0,0],[93,3,1,3,0,0,0,0,0,0],[50,23,1,23,0,0,0,0,0,2,0],[98,1,0,1,0,0,0,0,0,0,0,0],[91,2,1,4,0,0,0,0,0,1,0,1,1],[55,18,1,23,0,0,0,0,0,2,0,0,0,0]] }];
let head = 0, from = 13;
$('heads').innerHTML = heads.map((h, i) => `<button id="h${i}">${tr(h.n)}</button>`).join('');
$('headw').innerHTML = words('Omar').map((w, i) => `<button class="w" id="f${i}"><span>${w}</span><small></small></button>`).join('');
function showHead() {
  const h = heads[head], row = h.a[from], ws = words('Omar');
  heads.forEach((_, i) => $('h' + i).setAttribute('aria-pressed', i === head));
  ws.forEach((_, i) => { const b = $('f' + i), w = row[i]; b.className = 'w' + (i === from ? ' me' : '') + (i > from ? ' dim' : ''); b.children[1].textContent = w >= 1 ? w + '%' : ''; b.style.background = w ? `color-mix(in srgb, #2f6be0 ${Math.min(100, w * 1.35)}%, #202e5c)` : ''; });
  const best = row.indexOf(Math.max(...row)), which = i => i === 1 ? tr('the first “Omar”') : i === 9 ? tr('the second “Omar”') : i === 5 ? tr('the first “to”') : i === 13 ? tr('the last “to”') : tr('“{0}”', ws[i]);
  const cap = s => s[0].toUpperCase() + s.slice(1);
  $('headn').textContent = tr('Layer {0}, head {1}. ', h.l, h.h) + tr(h.d) + ' ' + tr(best === from ? '{0} mostly keeps to itself, at {1}%.' : '{0} pulls most from {2}, at {1}%.', cap(which(from)), row[best], which(best)) + (from === 0 ? tr(' It is the first word, so it has nothing else to look at.') : '');
}
heads.forEach((h, i) => $('h' + i).onclick = () => { head = i; from = h.f; showHead(); });
words('Omar').forEach((_, i) => $('f' + i).onclick = () => { from = i; showHead(); });
showHead();

// 4. Questions
makeQuiz([
  { q: 'What does attention do for the word “to” in “Omar gave a lamp to”?', a: 1,
    o: ['It looks up “to” in a dictionary of meanings', 'It pulls in information from earlier words, such as “Sara”', 'It checks the words that come after it'],
    y: '“to” is the same in both sentences. What differs is what it pulls from the text before it, and that decides the next word.' },
  { q: 'A head gives the word “When” a weight of 55%. What can you conclude?', a: 2,
    o: ['“When” is the most important word for the answer', 'The model is thinking about time', 'That head pulled most from “When”, and only a test shows if it mattered'],
    y: 'We ran that test. Without the link to “When”, the prediction stayed the same. Without the link to “Sara”, it collapsed.' }]);
}
