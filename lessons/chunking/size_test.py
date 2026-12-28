"""Which chunk size finds the answer most often, when you send the model the same amount of text?

    pip install fastembed langchain-text-splitters
    python size_test.py

Data: SQuAD 2.0 by Stanford (CC BY-SA 4.0), downloaded from GitHub. Its passages are joined back into 35 long articles.
"""
import json, os, random, urllib.request
import numpy as np
from fastembed import TextEmbedding
from langchain_text_splitters import RecursiveCharacterTextSplitter

URL = "https://raw.githubusercontent.com/rajpurkar/SQuAD-explorer/master/dataset/dev-v2.0.json"
BUDGET = 2000                                   # characters sent to the model for each question
articles, questions = [], []
for a in json.load(urllib.request.urlopen(URL))["data"]:
    text = ""
    for p in a["paragraphs"]:
        start = len(text)
        text += p["context"] + "\n\n"
        for q in p["qas"]:
            if not q["is_impossible"]:
                spots = {(start + x["answer_start"], start + x["answer_start"] + len(x["text"])) for x in q["answers"]}
                questions.append((q["question"], len(articles), spots))
    articles.append(text)
random.seed(3)
questions = random.sample(questions, 1000)

model = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
model.model.tokenizer.enable_truncation(256)    # this model was made to read up to 256 tokens
embed = lambda texts: np.array(list(model.embed(texts, batch_size=64)))
Q = embed([q for q, _, _ in questions])

def every(text, size, overlap):
    return [(i, min(i + size, len(text))) for i in range(0, len(text), size - overlap)]

def paragraphs(text, size, overlap):
    cut = RecursiveCharacterTextSplitter(chunk_size=size, chunk_overlap=overlap, add_start_index=True)
    return [(c.metadata["start_index"], c.metadata["start_index"] + len(c.page_content)) for c in cut.create_documents([text])]

def test(name, cut, size, overlap=0):
    chunks = [(n, a, b) for n, text in enumerate(articles) for a, b in cut(text, size, overlap) if text[a:b].strip()]
    order = (Q @ embed([articles[n][a:b] for n, a, b in chunks]).T).argsort(1)[:, ::-1]
    found = 0
    for (_, article, spots), row in zip(questions, order):
        used, hit = 0, False
        for j in row:                           # closest chunks first, until the budget is full
            n, a, b = chunks[j]
            if used and used + b - a > BUDGET:
                break
            used += b - a
            hit = hit or (n == article and any(a <= s and e <= b for s, e in spots))
        found += hit
    print(f"   {name:22} size {size:4}  overlap {overlap:3}  {len(chunks):5} chunks  answer sent for {found} of {len(questions)}", flush=True)

print(f"{len(articles)} articles, {BUDGET} characters for each question")
for size in (100, 250, 500, 1000, 2000):
    test("every N characters", every, size)
for size in (100, 250, 500, 1000, 2000):
    test("paragraphs first", paragraphs, size)
test("every N characters", every, 500, 100)
test("paragraphs first", paragraphs, 500, 100)
