"""Find the right help page for a question, by shared words and by meaning.

    pip install fastembed
    python embeddings.py

The first run downloads all-MiniLM-L6-v2, about 90 MB. No API key and no GPU.
"""
import os
from fastembed import TextEmbedding

pages = ["Refund policy", "Track your delivery", "Reset your password", "Cancel your subscription",
         "Opening hours", "Change your address", "Report a damaged item", "Contact support"]
question = "I want my money back"

# MINILM_DIR is only for a model you have already downloaded
model = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
page_vectors = list(model.embed(pages))
question_vector = list(model.embed([question]))[0]
print(len(question_vector), "numbers, starting with", [round(float(x), 3) for x in question_vector[:4]])

def shared_words(a, b):
    return len(set(a.lower().split()) & set(b.lower().split()))

scores = [float(question_vector @ v) for v in page_vectors]   # cosine similarity: each vector has length 1
for score, page in sorted(zip(scores, pages), reverse=True):
    print(f"{score:.2f}  shared words: {shared_words(question, page)}  {page}")
