import json
from llama_cpp import Llama

model = Llama.from_pretrained("Qwen/Qwen3-4B-GGUF", "Qwen3-4B-Q4_K_M.gguf", n_ctx=4096, verbose=False)
orders = {"48213": "Luna desk lamp", "65008": "Vega ceiling lamp"}
shops = {"Luna desk lamp": "Harbour Street", "Vega ceiling lamp": "Station Road"}
hours = {"Harbour Street": "10:00 to 18:00", "Station Road": "9:00 to 17:30"}
tables = {"get_order": orders, "find_shop": shops, "opening_hours": hours}

system = """You help customers of a lamp shop. Use one tool at a time, and wait for its result.
- get_order: Get the lamp in an order. Input: order_id
- find_shop: Find the shop that has a lamp in stock. Input: lamp
- opening_hours: Get the opening hours of a shop. Input: shop
When you know the answer, use the tool "answer" with a short sentence.
Reply only with JSON: {"tool": "...", "input": "..."}
/no_think"""

def run(question, hint):
    """One run of the agent. Returns every step, not only the answer."""
    chat, steps = [{"role": "system", "content": system}, {"role": "user", "content": question}], []
    for _ in range(8):
        reply = model.create_chat_completion(chat, temperature=0, max_tokens=80, repeat_penalty=1.0)["choices"][0]["message"]["content"]
        reply = reply[reply.find("{"):]
        request = json.loads(reply)
        if request["tool"] == "answer": return steps, request["input"]
        result = tables.get(request["tool"], {}).get(request["input"], hint)
        steps.append((request["tool"], request["input"]))
        chat += [{"role": "assistant", "content": reply}, {"role": "user", "content": "Result: " + result}]
    return steps, "too many steps"

# The test set: a question, the steps it needs, and words that a right answer must have
question = "I want to buy the lamp from order {} again today. Until what time can I come?"
cases = [(question.format(o), [("get_order", o), ("find_shop", orders[o]), ("opening_hours", shops[orders[o]])], hours[shops[orders[o]]][-5:]) for o in orders]

for name, hint in [("Before", "not found"), ("After", "error: no exact match. Use the full name from the last result")]:
    print(name)
    for text, expected, must_have in cases:
        steps, answer = run(text, hint)
        # the first step that isn't the expected one
        wrong = next((f"step {i + 1} was {s}, not {e}" for i, (s, e) in enumerate(zip(steps + [None] * 3, expected)) if s != e), "none")
        print("  answer", "ok   " if must_have in answer else "WRONG", "| first wrong step:", wrong, "|", answer)
