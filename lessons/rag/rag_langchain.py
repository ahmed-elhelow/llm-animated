from fastembed import TextEmbedding
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.vectorstores import InMemoryVectorStore
from langchain_ollama import ChatOllama

class FastEmbed(Embeddings):                      # all that LangChain needs from a model: one method for texts, one for a question
    def __init__(self, name): self.model = TextEmbedding(name)
    def embed_documents(self, texts): return [v.tolist() for v in self.model.embed(texts)]
    def embed_query(self, text): return self.embed_documents([text])[0]

pages = {
    "Returns": "You can return a lamp within 45 days of delivery. Keep the box. We send the refund to the same card.",
    "Delivery": "Standard delivery takes three working days. Express delivery takes one working day and costs 9 euros.",
    "Repairs": "We repair lamps for free in the first two years. After that, a repair costs 25 euros.",
    "Opening hours": "The shop is open from Monday to Saturday, from 10 in the morning to 7 in the evening.",
}
question = "How much does a repair cost after two years?"

# 1. Search: find the page closest in meaning to the question
store = InMemoryVectorStore(FastEmbed("sentence-transformers/all-MiniLM-L6-v2"))
store.add_documents([Document(text, metadata={"title": title}) for title, text in pages.items()])
found = store.similarity_search_with_score(question, k=4)
best = found[0][0]
print("Found:", best.metadata["title"], {d.metadata["title"]: round(s, 2) for d, s in found})

# 2 and 3. Paste the page above the question, then ask the model. The | joins the steps into one chain
model = ChatOllama(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", temperature=0, reasoning=False)
shop = "You work for a lamp shop. Answer the question in one short sentence."
without = ChatPromptTemplate([("system", shop), ("human", "Question: {question}")]) | model | StrOutputParser()
with_page = ChatPromptTemplate([("system", shop + " Use only the page."), ("human", "Page: {page}\n\nQuestion: {question}")]) | model | StrOutputParser()

print("No page:   ", without.invoke({"question": question}))
print("Right page:", with_page.invoke({"question": question, "page": best.page_content}))
print("Wrong page:", with_page.invoke({"question": question, "page": pages["Delivery"]}))
