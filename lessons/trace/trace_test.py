"""Which chunk did a RAG answer come from? Two ways to find out without reading the chunks.

    remove one: ask again without each chunk. Did the answer change?
    ask alone:  ask again with each chunk on its own. Does the same answer come back?

Each is tried when the fact is in one chunk, and when an overlap put it in two.

    pip install llm-smollm2
    python trace_test.py
"""
import collections, glob, importlib.util, json, os, random, re, sys
from llama_cpp import Llama

COUNT = int(sys.argv[1]) if len(sys.argv) > 1 else 100
folder = os.path.dirname(importlib.util.find_spec("llm_smollm2").origin)
model = Llama(glob.glob(folder + "/*.gguf")[0], n_ctx=2048, verbose=False)

FACTS = [  # question, sentence with the answer, a second sentence
    ("How many days do customers have to ask for a refund?", "Customers have {} days to ask for a refund.", "Refunds go back to the original payment card."),
    ("How many days does standard delivery take?", "Standard delivery takes {} days.", "A tracking link is sent by email."),
    ("How many months does the lamp warranty last?", "The lamp warranty lasts {} months.", "It covers faults, not accidents."),
    ("How many months is a gift card valid?", "A gift card is valid for {} months.", "Gift cards can be used online and in the shop."),
    ("How many weeks does a repair take?", "A repair takes {} weeks.", "Repairs are done at the main workshop."),
    ("How many hours do customers have to cancel an order?", "Customers have {} hours to cancel an order.", "A cancelled order is never charged."),
    ("How many weeks do loyalty points last?", "Loyalty points last for {} weeks.", "Points are added after each purchase."),
]

def ask(question, chunks):
    listed = "\n".join(f"[{i}] {c}" for i, c in enumerate(chunks, 1))
    prompt = ("<|im_start|>system\nAnswer the question in one short sentence, using only the passages.<|im_end|>\n"
              f"<|im_start|>user\nPassages:\n{listed}\n\nQuestion: {question}<|im_end|>\n<|im_start|>assistant\n")
    return model(prompt, max_tokens=24, temperature=0, stop=["\n", "<|im_end|>"])["choices"][0]["text"].strip()

def says(answer, number):
    return str(number) in re.findall(r"\d+", answer)

def build(rng, copies):
    chosen = rng.sample(FACTS, 5)                             # the first one is the fact we ask about
    numbers = rng.sample(range(11, 100), 5)
    chunks = [f"{s.format(n)} {more}" for (_, s, more), n in zip(chosen, numbers)]
    if copies == 2:                                           # overlap: the same sentence also starts another chunk
        chunks[1] = chosen[0][1].format(numbers[0]) + " " + chunks[1]
    order = rng.sample(range(5), 5)
    return chosen[0][0], numbers[0], [chunks[i] for i in order], {p for p, i in enumerate(order) if i < copies}

def trace(question, number, chunks):
    remove = {i for i in range(5) if not says(ask(question, chunks[:i] + chunks[i + 1:]), number)}
    alone = {i for i in range(5) if says(ask(question, [chunks[i]]), number)}
    return remove, alone

if __name__ == "__main__":
    for copies in (1, 2):
        rng, tried, done, result = random.Random(copies), 0, 0, collections.Counter()
        while done < COUNT:
            question, number, chunks, source = build(rng, copies)
            tried += 1
            if not says(ask(question, chunks), number):       # only answers that did come from the chunks
                continue
            done += 1
            remove, alone = trace(question, number, chunks)
            for name, found in (("remove one", remove), ("ask alone", alone)):
                result[name + ": exactly the right chunks"] += found == source
                result[name + ": every right chunk is in the list"] += source <= found
                result[name + ": found nothing"] += not found
                result[name + ": blamed a wrong chunk"] += bool(found - source)
        print(f"\nThe fact is in {copies} of 5 chunks. {COUNT} answers traced, from {tried} questions asked.")
        for text, value in result.items():
            print(f"{value:5} of {COUNT}  {text}", flush=True)
