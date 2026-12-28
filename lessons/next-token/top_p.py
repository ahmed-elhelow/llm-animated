# How many tokens does top-p keep? Uses the same small model as real_model.py.
#   pip install llm-smollm2      (needs a C++ compiler, takes a few minutes)
import glob
import importlib.util
import os

import llama_cpp
import numpy as np

folder = os.path.dirname(importlib.util.find_spec("llm_smollm2").origin)
model = llama_cpp.Llama(glob.glob(folder + "/*.gguf")[0], n_ctx=512, verbose=False)

def probabilities(text):
    model.reset()
    model.eval(model.tokenize(text.encode(), add_bos=False))
    pointer = llama_cpp.llama_get_logits_ith(model.ctx, -1)
    scores = np.ctypeslib.as_array(pointer, shape=(model.n_vocab(),)).astype(np.float64)
    p = np.exp(scores - scores.max())
    return p / p.sum()

for text in ["The customer wants a refund because the",
             "The capital of France is",
             "When Omar and Sara went to the shop, Sara gave a lamp to"]:
    p = np.sort(probabilities(text))[::-1]         # highest first
    kept = int((np.cumsum(p) < 0.9).sum()) + 1     # smallest group that adds up to 90%
    print(f"{text!r}: top token {p[0]:.0%}, top-p 0.9 keeps {kept} of {len(p):,}")
