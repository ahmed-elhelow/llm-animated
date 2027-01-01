// Shared by every lesson: small helpers, the copy button and the questions
const $ = id => document.getElementById(id);
const UI = document.documentElement.lang === 'ar'
  ? { play: 'تشغيل', pause: 'إيقاف مؤقت', replay: 'إعادة', copy: 'انسخ الكود', copied: 'تم النسخ', select: 'حدّد الكود وانسخه', right: 'صحيح. ', wrong: 'إجابة غير صحيحة. جرّب مرة أخرى.' }
  : { play: 'Play', pause: 'Pause', replay: 'Replay', copy: 'Copy the code', copied: 'Copied', select: 'Select the code and copy it', right: 'Correct. ', wrong: 'Not this one. Try another.' };
// tr('text {0}', x): the text in the language of the page. Arabic pages load their words from text.js
const tr = (s, ...v) => ((window.lessonWords || {})[s] || s).replace(/\{(\d)\}/g, (_, i) => v[i]);
const chips = (el, list) => list.forEach(t => { const i = document.createElement('i'); i.textContent = t; el.append(i); });

for (const [button, code] of [['copy', 'py'], ['copy-lc', 'lc']]) if ($(button)) $(button).onclick = async () => {
  try { await navigator.clipboard.writeText($(code).textContent); $(button).textContent = UI.copied; }
  catch { $(button).textContent = UI.select; }
  setTimeout(() => $(button).textContent = UI.copy, 2000);
};

// Python or LangChain: some lessons show their code in both. The choice is kept for the next lesson
if ($('tab-lc')) {
  const choose = lib => ['py', 'lc'].forEach(x => { $('in-' + x).hidden = x !== lib; $('tab-' + x).setAttribute('aria-pressed', x === lib); });
  ['py', 'lc'].forEach(x => $('tab-' + x).onclick = () => { choose(x); try { localStorage.setItem('library', x); } catch {} });
  try { if (localStorage.getItem('library') === 'lc') choose('lc'); } catch {}
}

// Each question: { q: question, o: options, a: index of the right one, y: why }
function makeQuiz(quiz) {
  quiz.forEach((z, n) => {
    const f = document.createElement('fieldset'), l = document.createElement('legend'), fb = document.createElement('p');
    l.textContent = tr(z.q); fb.className = 'fb'; fb.setAttribute('role', 'status'); f.append(l);
    z.o.forEach((o, i) => {
      const b = document.createElement('button'); b.className = 'opt'; b.id = `q${n}-${i}`; b.textContent = tr(o);
      b.onclick = () => {
        f.querySelectorAll('.opt').forEach(x => x.classList.remove('ok', 'no')); b.classList.add(i === z.a ? 'ok' : 'no');
        fb.textContent = i === z.a ? UI.right + tr(z.y) : UI.wrong;
      };
      f.append(b);
    });
    f.append(fb); $('quiz').append(f);
  });
}

// Steps through an animation. draw(n) shows step n; wait(n) is how long to stay on it
function makePlayer(count, draw, wait, watch) {
  let at = 0, timer = 0;
  const show = () => { draw(at); $('seek').value = at; $('prev').disabled = at === 0; $('next').disabled = at === count - 1; };
  const stop = () => { clearTimeout(timer); timer = 0; $('play').textContent = at === count - 1 ? UI.replay : UI.play; };
  const tick = () => { timer = setTimeout(() => { if (at < count - 1) { at++; show(); tick(); } else stop(); }, wait(at)); };
  const play = () => { if (at === count - 1) { at = 0; show(); } $('play').textContent = UI.pause; tick(); };
  const go = n => { at = Math.max(0, Math.min(count - 1, n)); show(); stop(); };
  $('seek').max = count - 1;
  $('play').onclick = () => timer ? stop() : play();
  $('prev').onclick = () => go(at - 1); $('next').onclick = () => go(at + 1);
  $('seek').oninput = e => go(Number(e.target.value));
  show(); stop();
  // Starts by itself the first time it is on screen, unless the reader asked for less motion.
  // A scene taller than the screen can never be 80% visible, so it needs less
  const seen = new IntersectionObserver(e => { if (e[0].isIntersecting) { seen.disconnect(); if (at === 0 && !matchMedia('(prefers-reduced-motion:reduce)').matches) play(); } }, { threshold: Math.min(.8, .6 * innerHeight / watch.getBoundingClientRect().height) });
  seen.observe(watch);
}
