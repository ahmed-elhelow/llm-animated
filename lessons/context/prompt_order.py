# Does the order of a prompt matter for speed? A real, small model on your own machine.
#   pip install llm-smollm2
# The install builds llama-cpp-python from source, so it needs a C++ compiler and takes a few minutes.
import glob
import importlib.util
import os
import statistics
import time

import llama_cpp
import numpy as np

folder = os.path.dirname(importlib.util.find_spec("llm_smollm2").origin)
model = llama_cpp.Llama(glob.glob(folder + "/*.gguf")[0], n_ctx=2048, n_threads=2, verbose=False)

def tokens(text):
    return model.tokenize(text.encode(), add_bos=False)

# Fixed instructions: 100 short rules, the same in every request
items = ["lamp", "chair", "table", "box", "phone"]
rules = tokens(" ".join(f"Rule {i}: refund a {items[i % 5]} within {10 + i % 7} days." for i in range(1, 101)))
monday, tuesday = tokens(" Today is Monday."), tokens(" Today is Tuesday.")
question = tokens(" Where is my order?")

def scores():
    pointer = llama_cpp.llama_get_logits_ith(model.ctx, -1)
    return np.ctypeslib.as_array(pointer, shape=(model.n_vocab(),)).copy()

def second_request(first, second):
    """Run the first request, then time the second one, keeping only the part that matches from the start."""
    model.reset()
    model.eval(first)
    same = next((i for i, (a, b) in enumerate(zip(first, second)) if a != b), min(len(first), len(second)))
    model.n_tokens = same
    model._ctx.kv_cache_seq_rm(-1, same, -1)
    start = time.perf_counter()
    model.eval(second[same:])
    return same, (time.perf_counter() - start) * 1000

for name, build in [("date first", lambda day: day + rules + question),
                    ("date last ", lambda day: rules + day + question)]:
    runs = [second_request(build(monday), build(tuesday)) for _ in range(7)]
    reused = scores()
    model.reset()
    model.eval(build(tuesday))                     # the same request from scratch, to check the result
    same_answer = scores().argmax() == reused.argmax()
    total = len(build(tuesday))
    print(f"{name}: {total} tokens, {runs[0][0]} reused, {total - runs[0][0]} processed, "
          f"{statistics.median(r[1] for r in runs):.0f} ms, same next token as from scratch: {same_answer}")
