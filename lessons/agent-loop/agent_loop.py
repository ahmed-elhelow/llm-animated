import json
from llama_cpp import Llama

model = Llama.from_pretrained("Qwen/Qwen3-4B-GGUF", "Qwen3-4B-Q4_K_M.gguf", n_ctx=4096, verbose=False)

# The shop's data. Each tool can look in one table only
tools = {
    "get_order": {"48213": "Luna desk lamp", "77120": "Oslo floor lamp"},
    "find_shop": {"Luna desk lamp": "Harbour Street", "Oslo floor lamp": "Station Road"},
    "opening_hours": {"Harbour Street": "10:00 to 18:00", "Station Road": "9:00 to 17:30"},
}
system = """You help customers of a lamp shop. Use one tool at a time, and wait for its result.
- get_order: Get the lamp in an order. Input: order_id
- find_shop: Find the shop that has a lamp in stock. Input: lamp
- opening_hours: Get the opening hours of a shop. Input: shop
When you know the answer, use the tool "answer" with a short sentence.
Reply only with JSON: {"tool": "...", "input": "..."}
/no_think"""
question = "I want to buy the lamp from order 48213 again today. Until what time can I come?"
chat = [{"role": "system", "content": system}, {"role": "user", "content": question}]

for step in range(1, 9):                       # never more than 8 steps
    out = model.create_chat_completion(chat, temperature=0, max_tokens=80, repeat_penalty=1.0)
    reply = out["choices"][0]["message"]["content"]
    reply = reply[reply.find("{"):]            # drop the empty "thinking" tags in front
    request = json.loads(reply)
    if request["tool"] == "answer":            # the model decides that it has enough
        print("Answer:", request["input"])
        break
    result = tools.get(request["tool"], {}).get(str(request["input"]), "not found")
    print(f"Step {step}: {request['tool']}({request['input']}) = {result}")
    chat += [{"role": "assistant", "content": reply}, {"role": "user", "content": "Result: " + result}]
