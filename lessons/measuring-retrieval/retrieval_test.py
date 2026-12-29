"""Four ways to search, scored on the same 1,000 questions. Then the same test with fewer questions.

    pip install fastembed rank_bm25 snowballstemmer
    python retrieval_test.py

It takes a while on a laptop, because the reranker reads 20,000 pairs.
Data: SQuAD 2.0 by Stanford (CC BY-SA 4.0), downloaded from GitHub.
"""
import json, os, random, re, urllib.request
import numpy as np
import snowballstemmer
from fastembed import TextEmbedding
from fastembed.rerank.cross_encoder import TextCrossEncoder
from rank_bm25 import BM25Okapi

URL = "https://raw.githubusercontent.com/rajpurkar/SQuAD-explorer/master/dataset/dev-v2.0.json"
N = 1000
passages, questions = [], []
for a in json.load(urllib.request.urlopen(URL))["data"]:
    for p in a["paragraphs"]:
        for q in p["qas"]:
            if not q["is_impossible"]:
                questions.append((q["question"].strip(), len(passages), [x["text"] for x in q["answers"]]))
        passages.append(p["context"])
random.seed(12)
questions = random.sample(questions, N)
right = np.array([own for _, own, _ in questions])

stem = snowballstemmer.stemmer("english").stemWords
words = lambda text: stem(re.findall(r"\w+", text.lower()))
embedder = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
embedder.model.tokenizer.enable_truncation(256)          # this model was made to read up to 256 tokens
reranker = TextCrossEncoder("Xenova/ms-marco-MiniLM-L-6-v2", specific_model_path=os.environ.get("RERANKER_DIR"))
embed = lambda texts: np.array(list(embedder.embed(texts)))
order = lambda scores: np.argsort(-scores, axis=1, kind="stable")

bm = BM25Okapi([words(p) for p in passages])
by_words = order(np.array([bm.get_scores(words(q)) for q, _, _ in questions]))
by_meaning = order(embed([q for q, _, _ in questions]) @ embed(passages).T)

def places(o):                                           # places[question, passage] = 1 for the first result
    p = np.empty_like(o)
    np.put_along_axis(p, o, np.arange(1, o.shape[1] + 1)[None, :].repeat(len(o), 0), 1)
    return p

both = order(1 / (60 + places(by_words)) + 1 / (60 + places(by_meaning)))      # reciprocal rank fusion
reranked = both.copy()
for i, (q, _, _) in enumerate(questions):
    top = both[i, :20]
    reranked[i, :20] = top[np.argsort(-np.array(list(reranker.rerank(q, [passages[j] for j in top], batch_size=10))))]

searches = {"words": by_words, "meaning": by_meaning, "both": both, "both, then reranked": reranked}
rank = {name: (o == right[:, None]).argmax(1) + 1 for name, o in searches.items()}
print(f"{N} questions, {len(passages)} passages")
for name, r in rank.items():
    print(f"   {name:20} first {(r <= 1).sum():4}   in the first 5 {(r <= 5).sum():4}   in the first 10 {(r <= 10).sum():4}")

plain = lambda t: " " + " ".join(w for w in re.sub(r"[^\w\s]", "", t.lower()).split() if w not in ("a", "an", "the")) + " "
print("Does the first passage have the answer?")
for name, o in searches.items():
    has = np.array([any(plain(x) in plain(passages[o[i, 0]]) for x in ok) for i, (_, _, ok) in enumerate(questions)])
    print(f"   {name:20} no accepted answer in it: {(~has).sum():4}   another passage that has the words of an answer: {(has & (rank[name] > 1)).sum():3}")

share = np.array([len(set(words(q)) & set(words(passages[own]))) / len(set(words(q))) for q, own, _ in questions])
low = np.argsort(share, kind="stable")[:N // 4]
print(f"In the first 5, for the {len(low)} questions that share the fewest words with their passage:")
print("   " + ", ".join(f"{name} {(rank[name][low] <= 5).sum()}" for name in rank))

rng = np.random.default_rng(0)
hit = {name: rank[name] <= 5 for name in rank}
print("Share found in the first 5, if you had asked fewer questions (middle 95% of 10,000 draws)")
for n in (20, 50, 100, 200, 500):                        # a question can be drawn twice, as if the pool were much larger
    pick = np.array([rng.choice(N, n, replace=True) for _ in range(10_000)])
    got = {name: hit[name][pick].mean(1) for name in rank}
    low_, high = np.percentile(got["meaning"], [2.5, 97.5])
    wrong = {pair: (got[pair[0]] >= got[pair[1]]).mean() for pair in (("words", "both"), ("meaning", "words"), ("meaning", "both"))}
    print(f"   {n:3} questions: meaning scores {low_:.0%} to {high:.0%}   " + "   ".join(f"{a} ties or beats {b} {w:.0%}" for (a, b), w in wrong.items()))
if os.environ.get("LOG"):
    json.dump({k: v.tolist() for k, v in rank.items()}, open(os.environ["LOG"], "w"))
