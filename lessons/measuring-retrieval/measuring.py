import os, re
from fastembed import TextEmbedding

passages = [
    "You can return a lamp within 45 days of delivery. Keep the box.",
    "A lamp that arrives broken can be returned for free. Send us a photo first.",
    "We do not take back light bulbs, unless they arrive broken.",
    "Returns are free in the shop. By post, a return costs 6 euros.",
    "We repair lamps for free in the first two years. After that, a repair costs 25 euros.",
    "Refunds go to the same card, about five days after we get the lamp.",
    "Lamps bought on sale can be changed for another lamp, but we do not refund them.",
    "Desk lamps take one bulb. Floor lamps take two.",
]
# Each question, with the number of the passage that answers it. You write this part by hand
tests = [
    ("How much does it cost to return a lamp by post?", 3),
    ("Can I return a light bulb?", 2),
    ("Can I return a sale lamp?", 6),
    ("When do I get my money back?", 5),
    ("My lamp came in pieces. What now?", 1),
    ("What does a repair cost in the third year?", 4),
    ("How many bulbs does a floor lamp need?", 7),
    ("When does the money reach my card?", 5),
]

model = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
vectors = list(model.embed(passages))
words = lambda text: set(re.findall(r"\w+", text.lower()))

def by_words(question):                         # score: how many words they share
    return [len(words(question) & words(p)) for p in passages]

def by_meaning(question):                       # score: how close the embeddings are
    asked = list(model.embed([question]))[0]
    return [float(asked @ v) for v in vectors]

def place(scores, right):                       # 1 means the right passage came first
    return sorted(range(len(passages)), key=lambda i: -scores[i]).index(right) + 1

results = [(q, place(by_words(q), right), place(by_meaning(q), right)) for q, right in tests]
print("words  meaning")
for q, w, m in results:
    print(f"{w:5}  {m:7}   {q}")
for k in (1, 3):
    print(f"In the first {k}: words {sum(w <= k for _, w, _ in results)} of {len(tests)}, "
          f"meaning {sum(m <= k for _, _, m in results)} of {len(tests)}")
