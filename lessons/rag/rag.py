"""Answer a question from your own pages: search, then paste, then ask.

    pip install fastembed llm-smollm2
    python rag.py

llm-smollm2 brings a small model with it. Its install builds llama-cpp-python,
so it needs a C++ compiler and takes a few minutes. No API key and no GPU.
"""
import glob, importlib.util, os
from fastembed import TextEmbedding
from llama_cpp import Llama

pages = {
    "Returns": "You can return a lamp within 45 days of delivery. Keep the box. We send the refund to the same card.",
    "Delivery": "Standard delivery takes three working days. Express delivery takes one working day and costs 9 euros.",
    "Repairs": "We repair lamps for free in the first two years. After that, a repair costs 25 euros.",
    "Opening hours": "The shop is open from Monday to Saturday, from 10 in the morning to 7 in the evening.",
}
question = "How much does a repair cost after two years?"

# 1. Search: find the page closest in meaning to the question
embedder = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
vectors = list(embedder.embed(pages.values()))
asked = list(embedder.embed([question]))[0]
scores = {name: float(asked @ v) for name, v in zip(pages, vectors)}
best = max(scores, key=scores.get)
print("Found:", best, {name: round(s, 2) for name, s in scores.items()})

# 2 and 3. Paste the page above the question, then ask the model
folder = os.path.dirname(importlib.util.find_spec("llm_smollm2").origin)
model = Llama(glob.glob(folder + "/*.gguf")[0], n_ctx=2048, verbose=False)

def ask(question, page=None):
    system = "You work for a lamp shop. Answer the question in one short sentence."
    text = "Question: " + question
    if page:
        system += " Use only the page."
        text = "Page: " + page + "\n\n" + text
    model.reset()
    out = model.create_chat_completion([{"role": "system", "content": system}, {"role": "user", "content": text}],
                                       temperature=0, max_tokens=40, repeat_penalty=1.0)
    return out["choices"][0]["message"]["content"]

print("No page:   ", ask(question))
print("Right page:", ask(question, pages[best]))
print("Wrong page:", ask(question, pages["Delivery"]))
