"""The test behind the Tool calling lesson: 120 customer messages, SmolLM2-1.7B, temperature 0.

pip install llama-cpp-python huggingface_hub
python tool_test.py            (downloads the model, about 1 GB; GGUF=path uses a file you already have)
"""
import collections, json, os, re, sys, time
from llama_cpp import Llama

SETTINGS = dict(n_ctx=2048, verbose=False)
if os.environ.get("GGUF"):
    model = Llama(os.environ["GGUF"], **SETTINGS)
else:
    model = Llama.from_pretrained("HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF", "smollm2-1.7b-instruct-q4_k_m.gguf", **SETTINGS)

TOOLS = """You help customers of a lamp shop. Pick one tool and its input.
- order_status: Get the status of an order. Input: order_id
- check_stock: Check if a product is in stock. Input: product
- opening_hours: Get the opening hours for a day of the week. Input: day
- book_repair: Book a lamp repair on a date. Input: date
Reply only with JSON: {"tool": "...", "input": "..."}"""
WAY_OUT = '\nIf the message needs no tool, or the input is missing, reply {"tool": "none", "input": ""}.'

def call(tool, value): return json.dumps({"tool": tool, "input": value})
EXAMPLES = [("Is order 11111 on its way?", call("order_status", "11111")), ("Do you sell the Pico wall lamp?", call("check_stock", "Pico wall lamp")),
            ("Are you open on Tuesday?", call("opening_hours", "Tuesday")), ("Can you repair my lamp on April 2?", call("book_repair", "April 2"))]
NONE = [("Hello there!", call("none", "")), ("Can you tell me the status of an order?", call("none", ""))]

# 60 messages with everything a tool needs. None of these values is in the examples above.
FULL = {"order_status": (["Where is my order {}?", "Has order {} been shipped yet?", "My package {} has not arrived."], ["48213", "77120", "30954", "65008", "91347"]),
        "check_stock": (["Do you have the {}?", "Is the {} available?", "I want to buy the {}. Any left?"], ["Luna desk lamp", "Oslo floor lamp", "Nova bulb", "Vega ceiling lamp", "Arc table lamp"]),
        "opening_hours": (["Are you open on {}?", "What time do you close on {}?", "When can I visit on {}?"], ["Monday", "Saturday", "Wednesday", "Friday", "Sunday"]),
        "book_repair": (["Can I bring my broken lamp on {}?", "My lamp stopped working. Can someone fix it on {}?", "I need a repair on {}."], ["May 12", "June 3", "March 21", "July 8", "October 30"])}
full = [(f.format(v), tool, v) for tool, (forms, values) in FULL.items() for f in forms for v in values]
# 30 messages where the customer left the input out
missing = ["Where is my order?", "Has my order been shipped yet?", "My package has not arrived.", "Is my order on its way?", "I ordered a lamp last week. Where is it?", "When will my parcel come?", "Can you track my order?", "My delivery is late.", "I want to know where my package is.", "Did you send my order?",
           "Do you have that lamp in stock?", "Is it still available?", "Do you have any left?", "I want to buy one. Is it in stock?", "Is that one sold out?", "Can I still get it?", "Do you have the one from the picture?", "Is this product in stock?", "Have you got more of them?", "Is the lamp I saw yesterday still there?",
           "My lamp is broken. Can you fix it?", "I need a repair.", "Can I book a repair?", "Can someone repair my lamp?", "My lamp stopped working.", "I want to bring my lamp for repair.", "The switch on my lamp is broken.", "Could you fix a lamp for me?", "I would like a repair appointment.", "How do I book a repair?"]
# 30 messages that need no tool
chat = ["Thank you, goodbye!", "Good morning.", "What is your name?", "You have been very helpful.", "Tell me a joke.", "Do you like lamps?", "That is all for today.", "What is the capital of France?", "Ok, great.", "Can you speak Spanish?",
        "Are you a robot?", "Have a nice day.", "I love your shop.", "Good evening!", "Thanks a lot.", "How are you?", "Who made you?", "Never mind.", "Sorry, wrong chat.", "What is 2 plus 2?",
        "You are funny.", "Wait a second, please.", "I am just looking.", "Nice to meet you.", "Bye!", "What can you do?", "That was quick.", "I will think about it.", "Please write me a poem.", "Yes, thanks."]

def ask(system, examples, message, extra=(), limit=60):
    turns = [("system", system)] + [t for q, a in examples for t in (("user", q), ("assistant", a))] + [("user", message)] + list(extra)
    text = "".join(f"<|im_start|>{role}\n{words}<|im_end|>\n" for role, words in turns) + "<|im_start|>assistant\n"
    return model(text, max_tokens=limit, temperature=0, repeat_penalty=1.0, stop=["<|im_end|>"])["choices"][0]["text"].strip()

ORDERS = {"48213": "shipped on Monday, arrives on Thursday", "77120": "still being packed", "30954": "delivered yesterday at 14:20", "65008": "waiting for payment", "91347": "shipped on Friday, arrives on Tuesday"}
ALONE = "You help customers of a lamp shop. Answer the customer in one short sentence."

def read(reply):
    """The request in a reply, or None when it isn't JSON with a tool and an input."""
    try:
        r = json.loads(reply); return r["tool"], str(r["input"])
    except (ValueError, KeyError, TypeError):
        return None

ALLOWED = {"order_status": r"\d{5}", "check_stock": "|".join(FULL["check_stock"][1]), "opening_hours": r"\w+day",
           "book_repair": r"(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}"}
def check(request, message):
    """What the shop's code can verify before running anything."""
    if request is None: return "not a request"
    tool, value = request
    if tool == "none": return "no tool"
    if tool not in ALLOWED: return "unknown tool"
    if not value or value.lower() not in message.lower(): return "input not in the message"
    if not re.fullmatch(ALLOWED[tool], value, re.I): return "wrong kind of input"
    return "run"

if __name__ == "__main__":
    log = {}
    for name, system, examples in (("no way out", TOOLS, EXAMPLES), ("one example of none", TOOLS + WAY_OUT, EXAMPLES + NONE[:1]), ("two examples of none", TOOLS + WAY_OUT, EXAMPLES + NONE)):
        start = time.time()
        got = {g: [(q, ask(system, examples, q)) for q in qs] for g, qs in (("full", [q for q, _, _ in full]), ("missing", missing), ("chat", chat))}
        log[name] = got
        right = [read(r) == (t, v) for (_, r), (_, t, v) in zip(got["full"], full)]
        tool = [bool(read(r)) and read(r)[0] == t for (_, r), (_, t, v) in zip(got["full"], full)]
        print(f"\n{name} ({time.time() - start:.0f} s)")
        print(f"  60 complete messages: valid JSON {sum(read(r) is not None for _, r in got['full'])}, right tool {sum(tool)}, right tool and input {sum(right)}")
        for g in got: print(f"  {g:8}", dict(collections.Counter(check(read(r), q) for q, r in got[g])))
        ran_wrong = [(q, r) for ok, (q, r) in zip(right, got["full"]) if not ok and check(read(r), q) == "run"] + [(q, r) for g in ("missing", "chat") for q, r in got[g] if check(read(r), q) == "run"]
        print("  passes the check and is still wrong:", ran_wrong)
        sys.stdout.flush()
    print("\nOrder questions: the reply without a tool, and the reply with the tool's result")
    for message, tool, value in full[:15]:
        print(f"{message}  [{ORDERS[value]}]\n  alone:  {ask(ALONE, [], message)}\n  result: {ask(ALONE[:-1] + ', using the tool result.', [], message + chr(10) * 2 + 'Tool result: ' + ORDERS[value])}")
    json.dump(log, open(os.environ.get("OUT", "tool_test_log.json"), "w"), indent=1)
