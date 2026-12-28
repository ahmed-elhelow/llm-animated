import os
from fastembed import TextEmbedding
from fastembed.rerank.cross_encoder import TextCrossEncoder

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
question = "How much does it cost to return a lamp by post?"
CANDIDATES = 5

# MINILM_DIR and RERANKER_DIR are only for models you have already downloaded
embedder = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
reranker = TextCrossEncoder("Xenova/ms-marco-MiniLM-L-6-v2", specific_model_path=os.environ.get("RERANKER_DIR"))

# 1. Search: compare embeddings that were made separately
asked = list(embedder.embed([question]))[0]
close = sorted(((float(asked @ v), p) for v, p in zip(embedder.embed(passages), passages)), reverse=True)[:CANDIDATES]
print("Search:")
for score, p in close:
    print(f"  {score:5.2f}  {p}")

# 2. Rerank: read the question and each candidate together
again = sorted(zip(reranker.rerank(question, [p for _, p in close]), [p for _, p in close]), reverse=True)
print("After reranking:")
for score, p in again:
    print(f"  {score:5.1f}  {p}")
