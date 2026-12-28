// A small byte-pair tokenizer. The vocabulary (vendor/o200k_base.js) comes from the js-tiktoken package (MIT).
export async function loadTokenizer() {
  const { default: v } = await import('./vendor/o200k_base.js');
  const ranks = new Map();                       // piece of text (as raw bytes) -> its number in the vocabulary
  for (const line of v.bpe_ranks.split('\n')) {
    if (!line) continue;
    const [, start, ...items] = line.split(' ');
    items.forEach((b64, i) => ranks.set(atob(b64), Number(start) + i));
  }
  const splitter = new RegExp(v.pat_str, 'gu');
  const toBytes = s => String.fromCharCode(...new TextEncoder().encode(s));
  const toText = b => new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)));

  function merge(bytes) {
    if (ranks.has(bytes)) return [bytes];
    const parts = [...bytes];
    for (;;) {
      let best = Infinity, at = -1;
      for (let i = 0; i < parts.length - 1; i++) {
        const r = ranks.get(parts[i] + parts[i + 1]);
        if (r < best) { best = r; at = i; }
      }
      if (at < 0) return parts;
      parts.splice(at, 2, parts[at] + parts[at + 1]);
    }
  }
  return text => [...text.matchAll(splitter)].flatMap(m => merge(toBytes(m[0])))
    .map(b => ({ id: ranks.get(b), text: toText(b) }));
}
