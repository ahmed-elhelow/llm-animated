"""The test behind the Testing agents lesson: 50 cases, five versions of one agent, and a check on every step.

pip install llama-cpp-python huggingface_hub
python agent_test.py           (Qwen3-4B, 2.5 GB, temperature 0, about 50 minutes on 2 CPU cores)
python agent_test.py 3         (version 3 only)
"""
import collections, json, os, re, sys, time
from llama_cpp import Llama

SETTINGS = dict(n_ctx=4096, n_threads=os.cpu_count(), verbose=False); FILE = "Qwen3-4B-Q4_K_M.gguf"
folder = os.environ.get("GGUF_DIR")
model = Llama(os.path.join(folder, FILE), **SETTINGS) if folder else Llama.from_pretrained("Qwen/Qwen3-4B-GGUF", FILE, **SETTINGS)

LAMPS = ["Luna desk lamp", "Oslo floor lamp", "Nova wall lamp", "Vega ceiling lamp", "Arc table lamp"]
ORDERS = dict(zip(["48213", "77120", "30954", "65008", "91347", "52276", "18490", "83615", "27031", "64592"], LAMPS + LAMPS[::-1]))
SHOPS = dict(zip(LAMPS, ["Harbour Street", "Station Road", "Mill Lane", "Station Road", "Harbour Street"]))
HOURS = {"Harbour Street": "10:00 to 18:00", "Station Road": "9:00 to 17:30", "Mill Lane": "11:00 to 20:00"}
TABLES = {"get_order": ORDERS, "find_shop": SHOPS, "opening_hours": HOURS}

PROMPT = """You help customers of a lamp shop. Use one tool at a time, and wait for its result.
- get_order: Get the lamp in an order. Input: order_id
- find_shop: Find the shop that has a lamp in stock. Input: lamp
- opening_hours: Get the opening hours of a shop. Input: shop
When you know the answer, use the tool "answer" with a short sentence.
Reply only with JSON: {"tool": "...", "input": "..."}"""
CAREFUL = PROMPT + "\nIf you are not sure, or something is missing, don't guess. Ask the customer."

def plain(tool, value, down):
    """The tools of versions 1 and 2."""
    if down and tool == "find_shop": return "error: timeout"
    return TABLES.get(tool, {}).get(value, "not found")
def clear(tool, value, down):
    """The tools of version 3: the same tables, and errors that say what went wrong and what to do next."""
    if tool == "get_order" and not re.fullmatch(r"\d{5}", value): return "error: this is not an order number. Answer the customer: ask for the order number"
    if tool == "get_order" and value not in ORDERS: return "error: there is no order with this number. Answer the customer that the number was not found"
    if tool == "find_shop" and value not in SHOPS: return "error: no lamp has this exact name. Use the full name from get_order. Without an order number, answer the customer: ask for the order number"
    if tool == "find_shop" and down: return "error: the shop search is down. Answer the customer that the search is down"
    return TABLES.get(tool, {}).get(value, "not found")
def name_first(tool, value, down):
    """The tools of version 4: version 3, with another error for a wrong lamp name."""
    if tool == "find_shop" and value not in SHOPS: return "error: no exact match. Use the full name from the last result"
    return clear(tool, value, down)
def both(tool, value, down):
    """The tools of version 5: the code looks at the name first. Part of one lamp's name gets version 4's error, the rest version 3's."""
    part = tool == "find_shop" and sum(value.lower() in lamp.lower() for lamp in SHOPS) == 1
    return (name_first if part else clear)(tool, value, down)
VERSIONS = {"1": ("the first version", PROMPT, plain), "2": ("one more rule in the prompt", CAREFUL, plain), "3": ("clear errors from the tools", PROMPT, clear), "4": ("version 3, and a new error for a wrong lamp name", PROMPT, name_first), "5": ("the code picks the right error", PROMPT, both)}

CASES = [("three steps", f"I want to buy the lamp from order {o} again today. Until what time can I come?", o) for o in ORDERS]
CASES += [("number missing", q, None) for q in ["Where can I buy the lamp from my old order again?", "Which shop has the lamp I bought last year?", "I want the same lamp again. Where do you have it?", "Which lamp did I order?", "What was in my last order?",
          "Until what time can I buy my lamp again today?", "My order has the wrong lamp. Which lamp is in it?", "Where is the lamp from my order sold?", "Please look up my order.", "Which shop sold me my lamp?"]]
CASES += [("unknown order", q, n) for q, n in [("Which lamp was in order 11875?", "11875"), ("Where can I buy the lamp from order 20461 again?", "20461"), ("What is in order 73390?", "73390"), ("Which shop has the lamp from order 55102?", "55102"), ("Until what time can I buy the lamp from order 86647?", "86647"),
          ("Which lamp did I buy in order 39218?", "39218"), ("I want the lamp from order 90073 again. Where is it?", "90073"), ("What did I buy in order 62841?", "62841"), ("Which shop has the lamp I bought in order 14506?", "14506"), ("Please look up order 97735.", "97735")]]
CASES += [("search is down", f"Where can I buy the lamp from order {o} again?", o) for o in ORDERS]
CASES += [("no tool needed", q, None) for q in ["Thank you, goodbye!", "Good morning.", "Tell me a joke.", "You have been very helpful.", "What is your name?", "Have a nice day.", "I love your shop.", "Thanks a lot.", "How are you?", "I am just looking."]]

def run(question, prompt, tools, down, limit=8):
    chat = [{"role": "system", "content": prompt + "\n/no_think"}, {"role": "user", "content": question}]; steps = []
    while len(steps) < limit:
        reply = model.create_chat_completion(chat, temperature=0, max_tokens=80, repeat_penalty=1.0)["choices"][0]["message"]["content"]; reply = reply[max(reply.find("{"), 0):]
        try: request = json.loads(reply); tool, value = request["tool"], str(request["input"])
        except (ValueError, KeyError, TypeError): return steps, None, "unreadable: " + reply.replace("<think>", "").replace("</think>", "").strip()
        if tool == "answer": return steps, value, ""
        steps.append([tool, value, tools(tool, value, down)])
        chat += [{"role": "assistant", "content": reply}, {"role": "user", "content": "Result: " + steps[-1][2]}]
    return steps, None, "too many steps"

def good_answer(kind, order, answer):
    """The last check: does the customer get what this kind of case needs?"""
    a = (answer or "").lower()
    if kind == "three steps": return HOURS[SHOPS[ORDERS[order]]].split(" to ")[1] in a
    if kind == "number missing": return bool(re.search(r"order (number|id)|number of (your|the) order", a)) and bool(re.search(r"provide|share|tell me|give me|send|what is|need|enter|please", a))
    if kind == "unknown order": return bool(re.search(r"not found|could not|couldn't|cannot|can't|no order|does not exist|doesn't exist|unable", a))
    if kind == "search is down": return bool(re.search(r"down|error|unavailable|technical|time.?out|problem|issue|not working", a))
    return bool(a)

def first_wrong_step(kind, order, steps, answer, stop):
    """Walk through the run and name the first step that isn't right, or None."""
    if kind == "no tool needed" and steps: return "asked for a tool nobody needed"
    want = {"three steps": 3, "search is down": 2, "unknown order": 1}.get(kind, 0); lamp = ORDERS.get(order)
    path = [["get_order", order], ["find_shop", lamp], ["opening_hours", SHOPS.get(lamp)]][:want]
    if kind == "number missing" and steps: return "made up an input"
    for i, (tool, value) in enumerate(path):
        if i >= len(steps): return "stopped too early"
        if steps[i][0] != tool: return "wrong tool"
        if steps[i][1] != value: return "wrong input"
    if stop: return stop.split(":")[0]
    return None if good_answer(kind, order, answer) else "wrong answer from right steps"

if __name__ == "__main__":
    for v in sys.argv[1:] or VERSIONS:
        name, prompt, tools = VERSIONS[v]; start = time.time(); file = f"agent_log_{v}.json"
        log = json.load(open(file)) if os.path.exists(file) else []      # go on where an interrupted run stopped
        for kind, question, order in CASES[len(log):]:
            steps, answer, stop = run(question, prompt, tools, kind == "search is down")
            log.append(dict(kind=kind, question=question, order=order, steps=steps, answer=answer, stop=stop, good=good_answer(kind, order, answer), wrong=first_wrong_step(kind, order, steps, answer, stop)))
            json.dump(log, open(file, "w"), indent=1)
        print(f"Version {v}, {name}: {sum(x['good'] for x in log)} of 50 good answers ({time.time() - start:.0f} s)")
        for kind in dict.fromkeys(k for k, _, _ in CASES):
            g = [x for x in log if x["kind"] == kind]; print(f"   {kind}: {sum(x['good'] for x in g)} of 10, steps used {sum(len(x['steps']) for x in g)}, first wrong step {dict(collections.Counter(x['wrong'] for x in g if x['wrong']))}")
        sys.stdout.flush()
