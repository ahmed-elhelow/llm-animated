// Counts visits to the public site with GoatCounter: no cookies, no names.
// Does nothing in a local copy, a fork or a preview.
if (location.hostname === 'ahmed-elhelow.github.io') (() => {
  const base = document.currentScript.src;
  window.goatcounter = { endpoint: 'https://llm-animated.goatcounter.com/count' };
  const s = document.createElement('script'); s.src = new URL('vendor/goatcounter.js', base); s.async = true; document.head.append(s);

  // Signs that a lesson was used, not only opened. Each is sent once per page load.
  const [, arabic, name] = location.pathname.match(/\/(ar\/)?lessons\/([^/]+)/) || [];
  if (!name) return;
  const lesson = arabic ? `${name} in Arabic` : name;
  const sent = new Set(), $ = id => document.getElementById(id);
  const mark = what => {
    if (sent.has(what) || !window.goatcounter.count) return;
    sent.add(what); window.goatcounter.count({ path: `${lesson}: ${what}`, title: document.title, event: true });
  };
  // The play button changes to UI.replay when the animation is on its last step
  new MutationObserver(() => { if ($('play').textContent === UI.replay) mark('animation finished'); }).observe($('play'), { childList: true });
  $('copy').addEventListener('click', () => mark('code copied'));
  if ($('copy-lc')) $('copy-lc').addEventListener('click', () => mark('LangChain code copied'));
  $('quiz').addEventListener('click', e => { if (e.target.closest('.opt')) mark('question answered'); });
  // Reached the questions after at least 30 seconds, so a quick scroll to the bottom does not count
  const opened = Date.now(); let near = false;
  const end = () => { if (near && Date.now() - opened >= 30000) mark('reached the end'); };
  new IntersectionObserver(e => { near = e[e.length - 1].isIntersecting; end(); }).observe($('quiz')); setInterval(end, 5000);
})();
