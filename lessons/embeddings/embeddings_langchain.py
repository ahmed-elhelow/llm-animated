from fastembed import TextEmbedding
from langchain_core.embeddings import Embeddings
from langchain_core.vectorstores import InMemoryVectorStore

class FastEmbed(Embeddings):                      # all that LangChain needs from a model: one method for texts, one for a question
    def __init__(self, name): self.model = TextEmbedding(name)
    def embed_documents(self, texts): return [v.tolist() for v in self.model.embed(texts)]
    def embed_query(self, text): return self.embed_documents([text])[0]

pages = ["Refund policy", "Track your delivery", "Reset your password", "Cancel your subscription",
         "Opening hours", "Change your address", "Report a damaged item", "Contact support"]
question = "I want my money back"

model = FastEmbed("sentence-transformers/all-MiniLM-L6-v2")
vector = model.embed_query(question)
print(len(vector), "numbers, starting with", [round(x, 3) for x in vector[:4]])

store = InMemoryVectorStore(model)                # keeps each text next to its embedding
store.add_texts(pages)
for page, score in store.similarity_search_with_score(question, k=len(pages)):
    print(f"{score:.2f}  {page.page_content}")
