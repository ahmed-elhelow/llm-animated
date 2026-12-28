"""Search by words against search by meaning, on 3,080 bank customer questions in 77 topics.

    pip install fastembed rank_bm25 snowballstemmer
    python search_test.py

Data: BANKING77 by PolyAI (CC BY 4.0), downloaded from GitHub.
"""
import csv, io, os, re, urllib.request
import numpy as np
import snowballstemmer
from fastembed import TextEmbedding
from rank_bm25 import BM25Okapi

URL = "https://raw.githubusercontent.com/PolyAI-LDN/task-specific-datasets/master/banking_data/"
stem = snowballstemmer.stemmer("english").stemWords
words = lambda text: stem(re.findall(r"[a-z0-9]+", text.lower()))      # "cards" and "card" count as the same word

def load(name):
    text = urllib.request.urlopen(URL + name).read().decode("utf-8")
    rows = list(csv.DictReader(io.StringIO(text)))
    return [r["text"].strip() for r in rows], [r["category"] for r in rows]

questions, topics = load("test.csv")
past, past_topics = load("train.csv")
names = sorted(set(topics))
titles = [n.replace("_", " ").replace("?", "") for n in names]
right = np.array([names.index(t) for t in topics])

model = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
embed = lambda texts: np.array(list(model.embed(texts)))
Q = embed(questions)

def place(scores):
    """Where the right title came. A tie counts against it."""
    own = scores[np.arange(len(right)), right]
    return (scores >= own[:, None]).sum(1)

bm = BM25Okapi([words(t) for t in titles])
by_words = place(np.array([bm.get_scores(words(q)) for q in questions]))
by_meaning = place(Q @ embed(titles).T)
none = np.array([not set(words(q)) & set(words(titles[r])) for q, r in zip(questions, right)])

print(f"1. Find the right topic name out of {len(titles)}, for {len(questions)} questions")
for label, p in (("words", by_words), ("meaning", by_meaning)):
    print(f"   {label:8} first: {(p == 1).sum()} ({(p == 1).mean():.0%})   in the first five: {(p <= 5).mean():.0%}")
print(f"   questions that share no word with their topic name: {none.sum()}")
print(f"   of those, found first by words: {(by_words[none] == 1).sum()}, by meaning: {(by_meaning[none] == 1).sum()}")

print(f"2. Find a past question on the same topic, out of {len(past)}")
bm = BM25Okapi([words(t) for t in past])
similar = Q @ embed(past).T
best = similar.argmax(1)
same = np.array([past_topics[b] == t for b, t in zip(best, topics)])
same_words = np.array([past_topics[int(bm.get_scores(words(q)).argmax())] == t for q, t in zip(questions, topics)])
print(f"   words: {same_words.sum()} ({same_words.mean():.0%})   meaning: {same.sum()} ({same.mean():.0%})")

print("3. Does a cut-off of 0.80 separate right from wrong?")
top = similar.max(1)
print(f"   right answers thrown away: {(top[same] < .8).sum()} of {same.sum()}   wrong ones let through: {(top[~same] >= .8).sum()} of {(~same).sum()}")
