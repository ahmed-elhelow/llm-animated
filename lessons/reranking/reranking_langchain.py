from fastembed import TextEmbedding
from fastembed.rerank.cross_encoder import TextCrossEncoder
from langchain_core.embeddings import Embeddings
from langchain_core.runnables import chain
from langchain_core.vectorstores import InMemoryVectorStore

class FastEmbed(Embeddings):                      # all that LangChain needs from a model: one method for texts, one for a question
    def __init__(self, name): self.model = TextEmbedding(name)
    def embed_documents(self, texts): return [v.tolist() for v in self.model.embed(texts)]
    def embed_query(self, text): return self.embed_documents([text])[0]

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

store = InMemoryVectorStore(FastEmbed("sentence-transformers/all-MiniLM-L6-v2"))
store.add_texts(passages)
reranker = TextCrossEncoder("Xenova/ms-marco-MiniLM-L-6-v2")

# 1. Search: compare embeddings that were made separately
@chain
def search(question):
    return {"question": question, "close": store.similarity_search_with_score(question, k=CANDIDATES)}

# 2. Rerank: read the question and each candidate together
@chain
def rerank(found):
    texts = [d.page_content for d, _ in found["close"]]
    return {**found, "again": sorted(zip(reranker.rerank(found["question"], texts), texts), reverse=True)}

result = (search | rerank).invoke(question)                  # two steps, joined into one chain
print("Search:")
for d, score in result["close"]: print(f"  {score:5.2f}  {d.page_content}")
print("After reranking:")
for score, text in result["again"]: print(f"  {score:5.1f}  {text}")
