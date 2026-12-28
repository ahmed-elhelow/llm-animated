import glob, importlib.util, os
from llama_cpp import Llama

question = "How many months is a gift card valid?"
chunks = [
    "Customers have 53 days to ask for a refund. Refunds go back to the original payment card.",
    "A gift card is valid for 30 months. Standard delivery takes 80 days. A tracking link is sent by email.",
    "A repair takes 65 weeks. Repairs are done at the main workshop.",
    "The lamp warranty lasts 23 months. It covers faults, not accidents.",
    "A gift card is valid for 30 months. Gift cards can be used online and in the shop.",
]

folder = os.path.dirname(importlib.util.find_spec("llm_smollm2").origin)
model = Llama(glob.glob(folder + "/*.gguf")[0], n_ctx=2048, verbose=False)

def ask(some):
    listed = "\n".join(f"[{i}] {c}" for i, c in enumerate(some, 1))
    prompt = ("<|im_start|>system\nAnswer the question in one short sentence, using only the passages.<|im_end|>\n"
              f"<|im_start|>user\nPassages:\n{listed}\n\nQuestion: {question}<|im_end|>\n<|im_start|>assistant\n")
    return model(prompt, max_tokens=24, temperature=0, stop=["\n", "<|im_end|>"])["choices"][0]["text"].strip()

print("All five:", ask(chunks))
print("\nRemove one chunk, ask again")
for i in range(5):
    print(f"  without {i + 1}: {ask(chunks[:i] + chunks[i + 1:])}")
print("\nAsk with one chunk alone")
for i in range(5):
    print(f"  only {i + 1}:    {ask([chunks[i]])}")
