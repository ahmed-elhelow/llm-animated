{
// 1. The animation. Real top five tokens and their probabilities (%) in each round
const rounds = [
  [[" product", 12.5], [" item", 10.2], [" customer", 7.4], [" seller", 6.9], [" original", 6.6]],
  [[" is", 43.5], [" was", 15.8], [" has", 15.6], [" isn", 3.3], [" doesn", 2.7]],
  [[" defective", 15.1], [" no", 14.8], [" damaged", 13.2], [" not", 4.5], [" currently", 3.1]],
  [[",", 35.5], [".", 33.4], [" and", 15.0], [" or", 7.1], [" but", 3.1]]];
const prompt = ['The', ' customer', ' wants', ' a', ' refund', ' because', ' the'];
const left = r => (100 - rounds[r].reduce((s, x) => s + x[1], 0)).toFixed(0);
const name = t => t.trim() === ',' ? tr('The comma') : tr('“{0}”', t.trim());
const steps = [{ r: 0, n: 0, t: 'The model gets your text', d: 'It has to add one token at the end. It knows nothing about this customer.' }];
rounds.forEach((x, r) => {
  steps.push({ r, n: r, bars: 1, t: r ? 'It scores every token again' : 'It scores every token it knows',
    d: r ? 'The text is now longer, so the probabilities are new.' : 'All 49,152 of them get a probability. These are the top five.' });
  steps.push({ r, n: r + 1, bars: 1, pick: 1, t: tr('{0} is picked', name(x[0][0])),
    d: r === 3 ? 'It was close: 35.5% against 33.4% for a full stop, which would have ended the sentence.' : tr('It has the highest probability, {0}%, and it joins the text.', x[0][1]) });
});
steps.push({ r: 3, n: 4, end: 1, t: 'The same loop writes the whole answer', d: 'Read, score, pick, add. Every reply you get from a model is this loop, repeated.' });

const row = (l, w, p) => `<div><b>${l}</b><s><i style="width:${w}%"></i></s><span>${p}</span></div>`;
$('bars').innerHTML = row('', 0, '').repeat(5);
function draw(at) {
  const s = steps[at], line = $('line');
  line.textContent = ''; chips(line, [...prompt, ...rounds.slice(0, s.n).map(x => x[0][0])]);
  [...line.children].forEach((e, i) => { if (i >= prompt.length) e.className = s.pick && i === prompt.length + s.n - 1 ? 'hot' : 'new'; });
  if (!s.end && !s.pick) line.append(document.createElement('u'));
  $('bars').style.opacity = s.end || !s.bars ? .25 : 1;
  [...$('bars').children].forEach((e, i) => {
    const [t, p] = rounds[s.r][i];
    e.children[0].textContent = s.bars || s.end ? t.trim() : '?'; e.children[1].firstChild.style.width = s.bars || s.end ? p * 2 + '%' : 0; e.children[2].textContent = s.bars || s.end ? p + '%' : '';
    e.className = s.pick && i === 0 ? 'pick' : '';
  });
  $('rest').textContent = s.bars ? tr('The other 49,147 tokens share the remaining {0}%.', left(s.r)) : '';
  $('st').textContent = tr(s.t); $('sd').textContent = tr(s.d);
}
makePlayer(steps.length, draw, n => n < 3 ? 3800 : 3000, $('show'));

// 2. Temperature. Real probabilities (%) of the top six tokens, then all the others together
const words = [" product", " item", " customer", " seller", " original", " company"];
const table = { 0: [100, 0, 0, 0, 0, 0, 0],
  0.1: [87.28, 11.87, 0.46, 0.23, 0.16, 0.0, 0.0],
  0.2: [64.82, 23.9, 4.73, 3.33, 2.74, 0.38, 0.1],
  0.3: [49.9, 25.66, 8.71, 6.89, 6.06, 1.63, 1.14],
  0.4: [40.24, 24.43, 10.87, 9.12, 8.28, 3.09, 3.98],
  0.5: [33.35, 22.37, 11.7, 10.17, 9.41, 4.28, 8.72],
  0.6: [27.92, 20.02, 11.67, 10.38, 9.73, 5.04, 15.23],
  0.7: [23.32, 17.54, 11.04, 9.99, 9.45, 5.38, 23.29],
  0.8: [19.26, 15.01, 10.01, 9.17, 8.73, 5.33, 32.48],
  0.9: [15.64, 12.53, 8.74, 8.09, 7.75, 5.0, 42.25],
  1: [12.48, 10.22, 7.39, 6.89, 6.63, 4.47, 51.92],
  1.1: [9.8, 8.17, 6.09, 5.71, 5.51, 3.85, 60.87],
  1.2: [7.6, 6.44, 4.91, 4.63, 4.49, 3.23, 68.69],
  1.3: [5.86, 5.02, 3.92, 3.71, 3.6, 2.66, 75.23],
  1.4: [4.51, 3.91, 3.1, 2.95, 2.87, 2.16, 80.5],
  1.5: [3.48, 3.04, 2.45, 2.34, 2.28, 1.75, 84.66],
  1.6: [2.69, 2.38, 1.94, 1.86, 1.81, 1.42, 87.89],
  1.7: [2.11, 1.87, 1.55, 1.49, 1.45, 1.15, 90.38],
  1.8: [1.66, 1.49, 1.24, 1.2, 1.17, 0.94, 92.3],
  1.9: [1.33, 1.19, 1.01, 0.97, 0.95, 0.77, 93.78],
  2: [1.07, 0.97, 0.82, 0.79, 0.78, 0.64, 94.93] };
$('tb').innerHTML = [...words, 'all others'].map(w => row(tr(w.trim()), 0, '')).join('');
const now = () => table[Number($('t').value)];
const fmt = p => p === 0 ? '0%' : p < 1 ? '<1%' : p > 99 && p < 100 ? '>99%' : Math.round(p) + '%';
function heat() {
  const T = Number($('t').value), p = now(); $('tv').textContent = T.toFixed(1); $('picks').textContent = '';
  [...$('tb').children].forEach((e, i) => { e.children[1].firstChild.style.width = p[i] + '%'; e.children[2].textContent = fmt(p[i]); });
  $('tn').textContent = tr(T === 0 ? 'The top token wins every time, so the answer repeats.'
    : T <= .4 ? 'The top few tokens win almost every time. The answers are similar, but not identical.'
    : T <= 1 ? 'The likely tokens still lead, and the others get a real chance. At 1.0 you see the model’s own probabilities, unchanged.'
    : 'The 49,146 other tokens now win most of the picks. The higher you go, the more of those picks make no sense here.');
}
$('t').oninput = heat; heat();
$('roll').onclick = () => {
  const p = now(), sum = p.reduce((a, b) => a + b, 0); $('picks').textContent = '';
  for (let k = 0; k < 20; k++) {
    let x = Math.random() * sum, i = 0; while (i < 6 && (x -= p[i]) >= 0) i++;
    const e = document.createElement('i'); e.textContent = i === 6 ? tr('another token') : words[i].trim(); e.className = i === 0 ? 'best' : i === 6 ? 'oth' : ''; $('picks').append(e);
  }
};

// 3. Measured: how many different endings in 100 runs
$('res').innerHTML = [[0, 1], [.3, 67], [.7, 97], [1, 100]].map(([t, n]) => `<div><span>${t.toFixed(1)}</span><i style="width:${n}%"></i><b>${n}</b></div>`).join('');

// 4. Questions
makeQuiz([
  { q: 'You send the same prompt twice and get two different answers. What is the usual reason?', a: 2,
    o: ['The model learned something from your first message', 'The model checked a different source the second time', 'Tokens are picked by chance, and each pick changes what follows'],
    y: 'The model and its probabilities were the same both times. The picks were different, and each pick becomes part of the text for the next one.' },
  { q: 'Your bot gives customers a wrong phone number. You set the temperature to 0. What happens?', a: 1,
    o: ['It now gives the right number', 'It repeats the same answer, which can still be wrong', 'It says that it doesn’t know the number'],
    y: 'Temperature 0 only removes the chance. Our made-up hotel got the number 1234567890 at temperature 0. To get the right number, it has to be in the text the model reads.' }]);
}
