import random
from langchain_core.documents import Document
from langchain_core.embeddings import DeterministicFakeEmbedding
from langchain_core.vectorstores import InMemoryVectorStore

random.seed(1)
CANDIDATES, WANT = 40, 10
SHARES = {"half": 0.5, "tenth": 0.1, "hundredth": 0.01, "thousandth": 0.001}

# 10,000 rows with random vectors. Each row says which filters keep it
rows = [Document(f"row {i}", metadata={name: random.random() < share for name, share in SHARES.items()}) for i in range(10_000)]
store = InMemoryVectorStore(DeterministicFakeEmbedding(size=64))
store.add_documents(rows)
questions = [f"question {i}" for i in range(20)]

print("filter keeps   40, then filter   came back empty   filter inside the search")
for name, share in SHARES.items():
    after = [[d for d in store.similarity_search(q, k=CANDIDATES) if d.metadata[name]][:WANT] for q in questions]
    inside = [store.similarity_search(q, k=WANT, filter=lambda d: d.metadata[name]) for q in questions]
    mean = lambda found: sum(map(len, found)) / len(found)
    print(f"{share:>12.1%}   {mean(after):>7.1f} results   {sum(not a for a in after) / len(after):>15.0%}   {mean(inside):>16.1f} results")
