# Which word does the answer depend on? Three ways to find it, on 200 sentences.
#   1. the top word of the attention heatmap (average of all 270 heads)
#   2. the same heatmap, ignoring the first word
#   3. block one word at a time and take the biggest drop in the answer's probability
# "Block" means the last word may not look at that word, in any head.
# Needs the same packages as real_attention.py. Takes a minute or two.
import random
from collections import Counter

import numpy as np

from real_attention import HEAD_SIZE, HEADS, KV_HEADS, LAYERS, SIZE, W, run, vocab

FOUND = set(vocab)
def single_tokens(text):
    return [w for w in text.split() if "Ġ" + w in FOUND]

NAMES = single_tokens("Omar Sara Anna David Mary John Emma Ali James Lucy Adam Laura Peter Maria Paul Alice Mark "
                      "Julia Tom Helen Simon Kate Daniel Rose Michael Sophie Robert Ella Kevin Jane Ahmed Leila "
                      "Hassan Mona Karim Nora")
PLACES = single_tokens("shop park station school office museum market library beach hotel airport garden")
THINGS = single_tokens("lamp book ticket phone key bag letter cup chair box map ring")
VERBS = single_tokens("gave handed passed sent")

def turn(x, position):                             # rotary position embedding for one position
    speed = 100000.0 ** (-np.arange(0, HEAD_SIZE, 2) / HEAD_SIZE)
    a, b, out = x[..., 0::2], x[..., 1::2], np.empty_like(x)
    out[..., 0::2] = a * np.cos(position * speed) - b * np.sin(position * speed)
    out[..., 1::2] = a * np.sin(position * speed) + b * np.cos(position * speed)
    return out

def norm(x, w):
    return x / np.sqrt((x * x).mean(-1, keepdims=True) + 1e-5) * w

def block_each(tokens):
    """The answer's probabilities with each earlier word blocked in turn, one row per word.
    Blocking changes only the last word, so the work on the earlier words is done once and reused."""
    _, _, saved = run(tokens, keep=True)
    n = len(tokens) - 1                            # one copy of the last word per blocked word
    x = np.repeat(W["token_embd.weight"][[vocab.index(tokens[-1])]], n, 0)
    mask = np.zeros((n, 1, n + 1), dtype=np.float32)
    mask[np.arange(n), 0, np.arange(n)] = -1e30
    for layer in range(LAYERS):
        p, (keys, values) = f"blk.{layer}.", saved[layer]
        h = norm(x, W[p + "attn_norm.weight"])
        query = turn((h @ W[p + "attn_q.weight"].T).reshape(n, HEADS, HEAD_SIZE), n)
        key = turn((h @ W[p + "attn_k.weight"].T).reshape(n, KV_HEADS, HEAD_SIZE), n).repeat(HEADS // KV_HEADS, 1)
        value = (h @ W[p + "attn_v.weight"].T).reshape(n, KV_HEADS, HEAD_SIZE).repeat(HEADS // KV_HEADS, 1)
        earlier = np.einsum("bhd,htd->bht", query, keys[:, :-1])
        scores = np.concatenate([earlier, (query * key).sum(-1, keepdims=True)], -1) / HEAD_SIZE ** 0.5 + mask
        weights = np.exp(scores - scores.max(-1, keepdims=True))
        weights /= weights.sum(-1, keepdims=True)
        mixed = np.einsum("bht,htd->bhd", weights[..., :-1], values[:, :-1]) + weights[..., -1:] * value
        x = x + mixed.reshape(n, SIZE) @ W[p + "attn_output.weight"].T
        h = norm(x, W[p + "ffn_norm.weight"])
        gate = h @ W[p + "ffn_gate.weight"].T
        x = x + (gate / (1 + np.exp(-gate)) * (h @ W[p + "ffn_up.weight"].T)) @ W[p + "ffn_down.weight"].T
    last = norm(x, W["output_norm.weight"]) @ W["token_embd.weight"].T
    chances = np.exp(last - last.max(-1, keepdims=True))
    return chances / chances.sum(-1, keepdims=True)

rng = random.Random(2026)
seen, kept, skipped = set(), 0, 0
found = {"heatmap": 0, "heatmap, first word ignored": 0, "block and re-run": 0}
first_changed = name_changed = one_head = 0
picked_second = Counter()
missed = Counter()

while kept < 200:
    a, b = rng.sample(NAMES, 2)
    giver = rng.choice([a, b])
    answer = b if giver == a else a
    words = (f"When {a} and {b} went to the {rng.choice(PLACES)} , "
             f"{giver} {rng.choice(VERBS)} a {rng.choice(THINGS)} to").split()
    if " ".join(words) in seen:
        continue
    seen.add(" ".join(words))
    tokens = [w if i == 0 or w == "," else "Ġ" + w for i, w in enumerate(words)]
    target = vocab.index("Ġ" + answer)

    chances, attention = run(tokens)
    if chances.argmax() != target:          # keep only sentences the model gets right
        skipped += 1
        continue
    kept += 1

    name = words.index(answer)
    verb = words[-4]

    heatmap = np.mean([layer[:, -1, :-1] for layer in attention], axis=(0, 1))
    second = 1 + heatmap[1:].argmax()
    found["heatmap"] += heatmap.argmax() == name
    found["heatmap, first word ignored"] += second == name
    picked_second[words[second]] += 1
    one_head += attention[23][0][-1, :-1].argmax() == name      # layer 24, head 1

    blocked = block_each(tokens)
    biggest_drop = blocked[:, target].argmin()
    found["block and re-run"] += biggest_drop == name
    if biggest_drop != name:
        missed[verb] += 1
    first_changed += blocked[0].argmax() != target
    name_changed += blocked[name].argmax() != target

print(f"sentences: {kept} (skipped {skipped} the model got wrong without any blocking)")
print("right name found:")
for way, count in found.items():
    print(f"  {way}: {count} of {kept}")
print(f"with the first word ignored, the heatmap picked: {dict(picked_second)}")
print(f"verbs in the sentences that blocking missed: {dict(missed)}")
print(f"layer 24 head 1 alone found the name: {one_head} of {kept}")
print(f"answer changed after blocking the first word: {first_changed}, the right name: {name_changed}")
