import json
from llama_cpp import Llama

model = Llama.from_pretrained("HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF", "smollm2-1.7b-instruct-q4_k_m.gguf", n_ctx=2048, verbose=False)

# The shop's own code. The model never sees it and can't run it
orders = {"48213": "shipped on Monday", "77120": "still being packed"}
hours = {"Monday": "10:00 to 19:00", "Sunday": "closed"}
tools = {"order_status": orders, "opening_hours": hours}

# What the model gets to see: names, descriptions, and an example of each
system = """You help customers of a lamp shop. Pick one tool and its input.
- order_status: Get the status of an order. Input: order_id
- opening_hours: Get the opening hours for a day of the week. Input: day
Reply only with JSON: {"tool": "...", "input": "..."}"""
examples = [("Is order 11111 on its way?", '{"tool": "order_status", "input": "11111"}'),
            ("Are you open on Tuesday?", '{"tool": "opening_hours", "input": "Tuesday"}')]

def ask(system, message, examples=()):
    chat = [{"role": "system", "content": system}]
    for question, reply in examples:
        chat += [{"role": "user", "content": question}, {"role": "assistant", "content": reply}]
    out = model.create_chat_completion(chat + [{"role": "user", "content": message}], temperature=0, max_tokens=60, repeat_penalty=1.0)
    return out["choices"][0]["message"]["content"].strip()

for message in ["Where is my order 77120?", "Where is my order?"]:
    print("\nCustomer:", message)
    # 1. The model writes a request. Nothing has run yet
    reply = ask(system, message, examples)
    print("Model:   ", reply)
    # 2. The code checks it
    try:
        request = json.loads(reply)
        tool, value = request["tool"], str(request["input"])
        ok = tool in tools and value in tools[tool] and value in message
    except (ValueError, KeyError, TypeError):
        ok = False
    if not ok:
        print("Code:     not run. Ask the customer for the missing part.")
        continue
    # 3. The code runs it, and 4. the model writes the answer from the result
    result = tools[tool][value]
    print("Code:    ", result)
    print("Answer:  ", ask("You help customers of a lamp shop. Answer the customer in one short sentence, using the tool result.",
                           f"{message}\n\nTool result: {result}"))
