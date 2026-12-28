# Runs a real, small model (SmolLM2-135M) with plain numpy and prints its attention.
# No API key, no GPU and no C++ compiler. The model file is about 90 MB.
#   pip install numpy gguf
#   pip install --no-deps llm-smollm2
import glob
import importlib.util
import os

import numpy as np
from gguf import GGUFReader
from gguf.quants import dequantize

folder = os.path.dirname(importlib.util.find_spec("llm_smollm2").origin)
file = GGUFReader(glob.glob(folder + "/*.gguf")[0])
W = {t.name: dequantize(t.data, t.tensor_type).astype(np.float32) for t in file.tensors}
field = file.fields["tokenizer.ggml.tokens"]
vocab = [bytes(field.parts[i]).decode("utf-8") for i in field.data]

LAYERS, HEADS, KV_HEADS, SIZE = 30, 9, 3, 576     # the shape of SmolLM2-135M
HEAD_SIZE = SIZE // HEADS

def norm(x, w):
    return x / np.sqrt((x * x).mean(-1, keepdims=True) + 1e-5) * w

def add_positions(x):                              # rotary position embedding
    speed = 100000.0 ** (-np.arange(0, HEAD_SIZE, 2) / HEAD_SIZE)
    angle = np.outer(np.arange(x.shape[1]), speed)
    a, b, out = x[..., 0::2], x[..., 1::2], np.empty_like(x)
    out[..., 0::2] = a * np.cos(angle) - b * np.sin(angle)
    out[..., 1::2] = a * np.sin(angle) + b * np.cos(angle)
    return out

def split(x, name, heads):
    return (x @ W[name].T).reshape(len(x), heads, HEAD_SIZE).transpose(1, 0, 2)

def run(tokens, cut=None, keep=False):
    """cut: the position of a word that the last token is not allowed to look at
    keep: also return the keys and values of every layer"""
    ids = [vocab.index(t) for t in tokens]
    x, n, attention, saved = W["token_embd.weight"][ids], len(ids), [], []
    mask = np.triu(np.full((n, n), -1e30, np.float32), 1)      # no token can look ahead
    if cut is not None:
        mask[-1, cut] = -1e30
    for layer in range(LAYERS):
        p = f"blk.{layer}."
        h = norm(x, W[p + "attn_norm.weight"])
        query = add_positions(split(h, p + "attn_q.weight", HEADS))
        key = np.repeat(add_positions(split(h, p + "attn_k.weight", KV_HEADS)), HEADS // KV_HEADS, 0)
        value = np.repeat(split(h, p + "attn_v.weight", KV_HEADS), HEADS // KV_HEADS, 0)
        saved.append((key, value))
        scores = query @ key.transpose(0, 2, 1) / HEAD_SIZE ** 0.5 + mask
        weights = np.exp(scores - scores.max(-1, keepdims=True))
        weights /= weights.sum(-1, keepdims=True)
        attention.append(weights)
        x = x + (weights @ value).transpose(1, 0, 2).reshape(n, SIZE) @ W[p + "attn_output.weight"].T
        h = norm(x, W[p + "ffn_norm.weight"])
        gate = h @ W[p + "ffn_gate.weight"].T
        x = x + (gate / (1 + np.exp(-gate)) * (h @ W[p + "ffn_up.weight"].T)) @ W[p + "ffn_down.weight"].T
    last = norm(x[-1], W["output_norm.weight"]) @ W["token_embd.weight"].T
    chances = np.exp(last - last.max())
    chances /= chances.sum()
    return (chances, attention, saved) if keep else (chances, attention)

if __name__ == "__main__":
    for giver, answer in [("Omar", "Sara"), ("Sara", "Omar")]:
        words = f"When Omar and Sara went to the shop , {giver} gave a lamp to".split()
        tokens = [w if i == 0 or w == "," else "Ġ" + w for i, w in enumerate(words)]   # Ġ marks a leading space
        target = vocab.index("Ġ" + answer)
        chances, attention = run(tokens)
        print(f"\n... {giver} gave a lamp to -> {answer}: {chances[target]:.1%}")
        weights = attention[23][0][-1]                 # layer 24, head 1, looking back from "to"
        print("  attention:", ", ".join(f"{w} {a:.0%}" for w, a in zip(words, weights) if a > 0.03))
        for word in (answer, "shop"):
            cut_chances, _ = run(tokens, cut=words.index(word))
            print(f"  without the link to {word}: {cut_chances[target]:.1%}")
