import json
from llama_cpp import Llama

model = Llama.from_pretrained("Qwen/Qwen3-4B-GGUF", "Qwen3-4B-Q4_K_M.gguf", n_ctx=4096, verbose=False)
MAX_STEPS = 6        # the most tools one question may use
MAX_REPEATS = 3      # the most times the same request may fail

def get_order(order_id): return {"48213": "Luna desk lamp"}.get(order_id, "not found")
def find_shop(lamp): return "error: the service is busy, try again"      # broken today
tools = {"get_order": get_order, "find_shop": find_shop}

system = """You help customers of a lamp shop. Use one tool at a time, and wait for its result.
- get_order: Get the lamp in an order. Input: order_id
- find_shop: Find the shop that has a lamp in stock. Input: lamp
When you know the answer, use the tool "answer" with a short sentence.
Reply only with JSON: {"tool": "...", "input": "..."}
/no_think"""
chat = [{"role": "system", "content": system}, {"role": "user", "content": "Where can I buy the lamp from order 48213 again?"}]

def ask():
    out = model.create_chat_completion(chat, temperature=0, max_tokens=80, repeat_penalty=1.0)
    return out["choices"][0]["message"]["content"].split("</think>")[-1].replace("<think>", "").strip()

used, why = [], None
while why is None:
    reply = ask()
    request = json.loads(reply)
    if request["tool"] == "answer":
        print("Answer:", request["input"]); break
    call = (request["tool"], request["input"])
    result = tools[call[0]](call[1])
    used.append(call)
    print(f"Step {len(used)}: {call[0]}({call[1]}) = {result}")
    chat += [{"role": "assistant", "content": reply}, {"role": "user", "content": "Result: " + result}]
    if result.startswith("error") and used.count(call) == MAX_REPEATS: why = "the same request failed 3 times"
    elif len(used) == MAX_STEPS: why = "too many steps"

if why:              # the code ends the loop, and the model gets one last turn without tools
    print("Stopped by the code:", why)
    chat[-1]["content"] += "\nStop using tools. In one short sentence, tell the customer what you found and what you could not find out. /no_think"
    print("Answer:", ask())
