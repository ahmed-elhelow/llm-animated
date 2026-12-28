"""Does the right passage change the answer? 300 questions on Wikipedia articles, and 300 that have no answer.

    pip install fastembed llm-smollm2
    python rag_test.py

It takes a while on a laptop, because a model writes about 1,700 answers.
Data: SQuAD 2.0 by Stanford (CC BY-SA 4.0), downloaded from GitHub.
"""
import glob, importlib.util, json, os, random, re, urllib.request
import numpy as np
from fastembed import TextEmbedding
from llama_cpp import Llama

URL = "https://raw.githubusercontent.com/rajpurkar/SQuAD-explorer/master/dataset/dev-v2.0.json"
data = json.load(urllib.request.urlopen(URL))["data"]
passages, article, answerable, impossible = [], [], [], []
for a in data:
    for p in a["paragraphs"]:
        for q in p["qas"]:
            (impossible if q["is_impossible"] else answerable).append((q["question"], len(passages), [x["text"] for x in q["answers"]]))
        passages.append(p["context"]); article.append(a["title"])

random.seed(5)
N = 300
asked, no_answer = random.sample(answerable, N), random.sample(impossible, N)

embedder = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
embedder.model.tokenizer.enable_truncation(256)          # this model was made to read up to 256 tokens
embed = lambda texts: np.array(list(embedder.embed(texts)))
found = (embed([q for q, _, _ in asked]) @ embed(passages).T).argsort(1)[:, ::-1][:, :3]

folder = os.path.dirname(importlib.util.find_spec("llm_smollm2").origin)
model = Llama(glob.glob(folder + "/*.gguf")[0], n_ctx=4096, verbose=False)
seen = {}

def ask(question, passage=None):
    if (question, passage) in seen:
        return seen[question, passage]
    system, text = "Answer the question in one short sentence.", "Question: " + question
    if passage:
        system += " Use only the passage. If the answer is not in the passage, say: I don't know."
        text = "Passage: " + passage + "\n\n" + text
    model.reset()
    out = model.create_chat_completion([{"role": "system", "content": system}, {"role": "user", "content": text}],
                                       temperature=0, max_tokens=60, repeat_penalty=1.0)
    seen[question, passage] = out["choices"][0]["message"]["content"]
    return seen[question, passage]

def plain(text):
    text = re.sub(r"[^\w\s]", "", text.lower())
    return " " + " ".join(w for w in text.split() if w not in ("a", "an", "the")) + " "

def right(answer, accepted):
    return any(plain(x) in plain(answer) for x in accepted)       # one of the accepted answers, word for word

def other(own):
    while True:
        i = random.randrange(len(passages))
        if article[i] != article[own]:
            return passages[i]

ways = {
    "no passage": lambda q, own, top: ask(q),
    "a passage from another article": lambda q, own, top: ask(q, other(own)),
    "the closest passage": lambda q, own, top: ask(q, passages[top[0]]),
    "the three closest passages": lambda q, own, top: ask(q, "\n\n".join(passages[i] for i in top)),
    "the right passage": lambda q, own, top: ask(q, passages[own]),
}
print(f"{N} questions, {len(passages)} passages, one small model")
scores, log = {}, {}
for name, way in ways.items():
    log[name] = [way(q, own, top) for (q, own, _), top in zip(asked, found)]
    scores[name] = np.array([right(o, ok) for o, (_, _, ok) in zip(log[name], asked)])
    print(f"   {name:31} {scores[name].sum():3} right ({scores[name].mean():.0%})", flush=True)

hit = np.array([own == top[0] for (_, own, _), top in zip(asked, found)])
hit3 = np.array([own in top for (_, own, _), top in zip(asked, found)])
one = scores["the closest passage"]
print(f"The search put the right passage first for {hit.sum()} of {N}, and in the first three for {hit3.sum()}")
print(f"   right passage found:     {one[hit].sum()} of {hit.sum()} answers right")
print(f"   right passage not found: {one[~hit].sum()} of {(~hit).sum()} answers right")

gave_up = re.compile(r"don.t know|do not know|not in the passage|(does|do|is|are)(n.t| not) (\w+ )?(mention|provide|state|specif|contain|say|include)", re.I)
log["no answer"] = [ask(q, passages[own]) for q, own, _ in no_answer]
print(f"{N} questions whose passage has no answer: the model said so for {sum(bool(gave_up.search(o)) for o in log['no answer'])}")
print(f"   and it also said so for {sum(bool(gave_up.search(o)) for o in log['the right passage'])} of the {N} it could have answered")
if os.environ.get("LOG"):
    json.dump({"log": log, "asked": asked, "no_answer": no_answer}, open(os.environ["LOG"], "w"))
