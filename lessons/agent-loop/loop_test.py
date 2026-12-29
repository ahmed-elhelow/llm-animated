"""The test behind the Agent loop lesson: 60 questions that need one, two or three tools, at temperature 0.

pip install llama-cpp-python huggingface_hub
python loop_test.py qwen       (Qwen3-4B, 2.5 GB)
python loop_test.py smollm     (SmolLM2-1.7B, 1 GB)
Add "notes" to send the results as notes in one message instead of a growing chat, "bare" to leave the
worked examples out, or "one" to run the first tool only and answer from its result.
"""
import collections, json, os, sys, time
from llama_cpp import Llama

FILES = {"qwen": ("Qwen/Qwen3-4B-GGUF", "Qwen3-4B-Q4_K_M.gguf"), "smollm": ("HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF", "smollm2-1.7b-instruct-q4_k_m.gguf")}
name = sys.argv[1]; notes_layout = "notes" in sys.argv
folder = os.environ.get("GGUF_DIR")
model = Llama(os.path.join(folder, FILES[name][1]), n_ctx=4096, verbose=False) if folder else Llama.from_pretrained(*FILES[name], n_ctx=4096, verbose=False)

# The shop's data
LAMPS = ["Luna desk lamp", "Oslo floor lamp", "Nova wall lamp", "Vega ceiling lamp", "Arc table lamp"]
ORDERS = dict(zip(["48213", "77120", "30954", "65008", "91347", "52276", "18490", "83615", "27031", "64592"], LAMPS + LAMPS[::-1]))
SHOPS = dict(zip(LAMPS, ["Harbour Street", "Station Road", "Mill Lane", "Station Road", "Harbour Street"]))
HOURS = {"Harbour Street": "10:00 to 18:00", "Station Road": "9:00 to 17:30", "Mill Lane": "11:00 to 20:00"}
TOOLS = {"get_order": ORDERS, "find_shop": SHOPS, "opening_hours": HOURS}

SYSTEM = """You help customers of a lamp shop. Use one tool at a time, and wait for its result.
- get_order: Get the lamp in an order. Input: order_id
- find_shop: Find the shop that has a lamp in stock. Input: lamp
- opening_hours: Get the opening hours of a shop. Input: shop
When you know the answer, use the tool "answer" with a short sentence.
Reply only with JSON: {"tool": "...", "input": "..."}"""
if name == "qwen": SYSTEM += "\n/no_think"      # answer directly, without the long thinking text

def call(tool, value): return json.dumps({"tool": tool, "input": value})
# One worked example for each number of tools. None of these values is in the shop's data
EXAMPLES = [("Which lamp was in order 11111?", [("get_order", "11111", "Pico wall lamp")], "Order 11111 has the Pico wall lamp."),
            ("Which shop has the lamp from order 22222?", [("get_order", "22222", "Mira floor lamp"), ("find_shop", "Mira floor lamp", "Park Avenue")], "The Mira floor lamp is in our Park Avenue shop."),
            ("I want the lamp from order 33333 again. When does the shop that has it open?", [("get_order", "33333", "Tula desk lamp"), ("find_shop", "Tula desk lamp", "Bridge Road"), ("opening_hours", "Bridge Road", "8:00 to 16:00")], "The Bridge Road shop has it, and it is open from 8:00 to 16:00.")]
QUESTIONS = {1: ["Which lamp did I buy in order {}?", "What is in order {}?"],
             2: ["Where can I buy the lamp from order {} again?", "Which shop has the lamp I bought in order {}?"],
             3: ["I want to buy the lamp from order {} again today. Until what time can I come?", "What are the opening hours of the shop that has the lamp from order {}?"]}

def user(text): return {"role": "user", "content": text}
def assistant(text): return {"role": "assistant", "content": text}
def with_notes(question, done): return user(f"Question: {question}\nNotes: " + ("; ".join(f"{t}({v}) = {r}" for t, v, r in done) or "none yet"))
def chat(question, done):
    """What the model reads: the question and every step so far."""
    if notes_layout: return [with_notes(question, done)]
    return [user(question)] + [m for t, v, r in done for m in (assistant(call(t, v)), user("Result: " + r))]
START = [{"role": "system", "content": SYSTEM}]
for question, done, answer in EXAMPLES if "bare" not in sys.argv else []:
    if notes_layout:
        for i in range(len(done) + 1): START += [with_notes(question, done[:i]), assistant(call(*done[i][:2]) if i < len(done) else call("answer", answer))]
    else: START += chat(question, done) + [assistant(call("answer", answer))]

def loop(question, limit=8):
    done, read = [], []
    if "one" in sys.argv:                       # no loop: the first tool, then the answer
        order = next(o for o in ORDERS if o in question)
        out = model.create_chat_completion([{"role": "system", "content": "You help customers of a lamp shop. Answer the customer in one short sentence, using the tool result." + ("\n/no_think" if name == "qwen" else "")},
                                            user(f"{question}\n\nTool result: get_order({order}) = {ORDERS[order]}")], temperature=0, max_tokens=80, repeat_penalty=1.0)
        return [("get_order", order, ORDERS[order])], out["choices"][0]["message"]["content"].split("</think>")[-1].replace("<think>", "").strip(), [out["usage"]["prompt_tokens"]]
    for _ in range(limit):
        out = model.create_chat_completion(START + chat(question, done), temperature=0, max_tokens=80, repeat_penalty=1.0)
        read.append(out["usage"]["prompt_tokens"])
        reply = out["choices"][0]["message"]["content"]
        try: request = json.loads(reply[reply.find("{"):]); tool, value = request["tool"], str(request["input"])
        except (ValueError, KeyError, TypeError): return done, None, read
        if tool == "answer": return done, value, read
        done.append((tool, value, TOOLS.get(tool, {}).get(value, "not found")))
    return done, None, read

def right(steps, order):
    lamp = ORDERS[order]; shop = SHOPS[lamp]
    return {1: lamp, 2: shop, 3: HOURS[shop].split(" to ")[1]}[steps]

if __name__ == "__main__":
    log = []
    for steps in (1, 2, 3):
        start = time.time(); good = 0; paths = collections.Counter(); wrong = []; reads = []
        for order in ORDERS:
            for form in QUESTIONS[steps]:
                done, answer, read = loop(form.format(order)); ok = answer is not None and right(steps, order).lower() in answer.lower()
                good += ok; paths[" > ".join(t for t, _, _ in done) or "no tool"] += 1; log.append([steps, form.format(order), done, answer, read, ok])
                if ok: reads.append(read)
                else: wrong.append((form.format(order), done, answer))
        print(f"{' '.join(sys.argv[1:])}, {steps} tools: {good} of 20 right ({time.time() - start:.0f} s)  {dict(paths)}")
        if reads: print("   tokens read, call by call:", reads[0], " all calls together:", sum(reads[0]))
        for w in wrong[:3]: print("   wrong:", w)
        sys.stdout.flush()
    json.dump(log, open("log_" + "_".join(sys.argv[1:]) + ".json", "w"), indent=1)
