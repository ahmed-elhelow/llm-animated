"""How much does a reranker help, how long does it take, and what can't it fix?

    pip install fastembed
    python rerank_test.py

It takes a while on a laptop, because the reranker reads about 18,000 pairs.
Data: SQuAD 2.0 by Stanford (CC BY-SA 4.0), downloaded from GitHub.
"""
import json, os, random, time, urllib.request
import numpy as np
from fastembed import TextEmbedding
from fastembed.rerank.cross_encoder import TextCrossEncoder

URL = "https://raw.githubusercontent.com/rajpurkar/SQuAD-explorer/master/dataset/dev-v2.0.json"
N, DEPTH = 300, 50
passages, answerable, impossible = [], [], []
for a in json.load(urllib.request.urlopen(URL))["data"]:
    for p in a["paragraphs"]:
        for q in p["qas"]:
            (impossible if q["is_impossible"] else answerable).append((q["question"].strip(), len(passages)))
        passages.append(p["context"])
random.seed(21)
asked, no_answer = random.sample(answerable, N), random.sample(impossible, N)

embedder = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
embedder.model.tokenizer.enable_truncation(256)          # this model was made to read up to 256 tokens
reranker = TextCrossEncoder("Xenova/ms-marco-MiniLM-L-6-v2", specific_model_path=os.environ.get("RERANKER_DIR"))
embed = lambda texts: np.array(list(embedder.embed(texts)))
P = embed(passages)

def search(questions, depth):
    return (embed([q for q, _ in questions]) @ P.T).argsort(1)[:, ::-1][:, :depth]

def rerank(question, order):
    scores = np.array(list(reranker.rerank(question, [passages[i] for i in order], batch_size=10)))
    return scores

right = np.array([own for _, own in asked])
start = time.time()
found = search(asked, DEPTH)
search_ms = (time.time() - start) / N * 1000
start = time.time()
scores = np.array([rerank(q, order) for (q, _), order in zip(asked, found)])
pair_ms = (time.time() - start) / N / DEPTH * 1000

print(f"{N} questions, {len(passages)} passages")
print(f"search alone: right passage first {(found[:, 0] == right).sum()}, in the first three {(found[:, :3] == right[:, None]).any(1).sum()}   {search_ms:.0f} ms for each question, done in one batch")
for k in (5, 10, 20, 50):
    order = np.take_along_axis(found[:, :k], (-scores[:, :k]).argsort(1), 1)
    print(f"rerank {k:2}: among the candidates {(found[:, :k] == right[:, None]).any(1).sum()}, first {(order[:, 0] == right).sum()}, "
          f"in the first three {(order[:, :3] == right[:, None]).any(1).sum()}   about {pair_ms * k:.0f} ms more")

order = np.take_along_axis(found[:, :20], (-scores[:, :20]).argsort(1), 1)
before, after = found[:, 0] == right, order[:, 0] == right
there = (found[:, :20] == right[:, None]).any(1)
print(f"with 20 candidates: fixed {(after & ~before).sum()}, broke {(before & ~after).sum()}, "
      f"never had the right passage {(~there).sum()}, had it and still put another one first {(there & ~after).sum()}")

best = scores[:, :10].max(1)
order = search(no_answer, 10)
none = np.array([rerank(q, o).max() for (q, _), o in zip(no_answer, order)])
print(f"top score, middle value: {np.median(best):.1f} when the question has an answer, {np.median(none):.1f} when it has none")
for cut in (0, 3, 5):
    print(f"   cut-off {cut}: keeps {(best >= cut).sum()} of {N} with an answer, and lets through {(none >= cut).sum()} of {N} without one")
