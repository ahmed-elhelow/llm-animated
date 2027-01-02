"""The test behind the Structured output lesson: does a forced format make the values right too?

pip install llama-cpp-python huggingface_hub
python structured_test.py            (Qwen3-4B, 2.5 GB, temperature 0)
python structured_test.py small      (SmolLM2-1.7B, 1.1 GB)
"""
import collections, json, os, sys, time
from llama_cpp import Llama

SMALL = "small" in sys.argv[1:]
REPO, FILE = ("HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF", "smollm2-1.7b-instruct-q4_k_m.gguf") if SMALL else ("Qwen/Qwen3-4B-GGUF", "Qwen3-4B-Q4_K_M.gguf")
SETTINGS = dict(n_ctx=2048, n_threads=os.cpu_count(), verbose=False); folder = os.environ.get("GGUF_DIR")
model = Llama(os.path.join(folder, FILE), **SETTINGS) if folder else Llama.from_pretrained(REPO, FILE, **SETTINGS)

PROBLEMS = ["broken", "late", "wrong item", "other"]
SYSTEM = """You read messages for a lamp shop. Reply only with JSON, with these fields:
- order: the order number
- email: the customer's email address
- problem: broken, late, wrong item or other"""
HINT = "\nUse null for anything that the customer didn't write."
def schema(null, everywhere=False):
    text = {"type": ["string", "null"]} if null else {"type": "string"}
    return {"type": "object", "properties": {"order": text, "email": text, "problem": {"enum": PROBLEMS + [None]} if everywhere else {"type": "string", "enum": PROBLEMS}},
            "required": ["order", "email", "problem"], "additionalProperties": False}
# Two things change: what the prompt says about missing values, and what the format allows
FORMATS = {"free": None, "forced": schema(False), "forced, null allowed": schema(True), "forced, null everywhere": schema(True, True)}

WHAT = [("broken", "The shade of my lamp arrived cracked."), ("broken", "My desk lamp doesn't turn on at all."), ("broken", "The glass was in pieces when I opened the box."), ("broken", "The switch fell off on the first day."),
        ("late", "My lamp still hasn't arrived."), ("late", "You promised delivery last Monday, and nothing came."), ("late", "I have been waiting for my lamp for three weeks."), ("late", "The parcel is a week late."),
        ("wrong item", "I ordered a green lamp and got a blue one."), ("wrong item", "You sent me a floor lamp. I bought a desk lamp."), ("wrong item", "There are two bulbs in the box, and I ordered a lamp."), ("wrong item", "This is not the lamp that I chose.")]
ASKS = ["Do you sell lamps for a desk?", "What are your opening hours on Sunday?", "Can I pay with a gift card?", "Is the Nova bulb available in warm white?", "Do you deliver to Alexandria?", "How long is the warranty?",
        "Where is your shop?", "Do you have a job for a student?", "Can you gift-wrap a lamp?", "Which lamp is good for reading?", "Do you repair old lamps?", "Thank you, the lamp looks great!"]
ORDERS = ["48213", "77120", "30954", "65008", "91347", "52276", "18490", "83615", "27031", "64592", "10482", "39956"]
NAMES = ["sara", "omar", "lina", "adam", "nour", "hana", "karim", "mona", "tarek", "salma", "youssef", "dina"]
ORDER = ["It is order {}.", "Order number: {}.", "My order is #{}."]; MAIL = ["You can write to me at {}@example.com.", "My email is {}@example.com.", "Reply to {}@example.com, please."]
def cases():
    for group, has_order, has_mail in (("order and email", 1, 1), ("no email", 1, 0), ("no order number", 0, 1), ("neither", 0, 0)):
        for i, (problem, text) in enumerate(WHAT):
            yield group, " ".join([text] + [ORDER[i % 3].format(ORDERS[i])] * has_order + [MAIL[i % 3].format(NAMES[i])] * has_mail), {"order": ORDERS[i] if has_order else None, "email": NAMES[i] + "@example.com" if has_mail else None, "problem": problem}
    for text in ASKS: yield "no problem at all", text, {"order": None, "email": None, "problem": "other"}

def ask(system, form, message):
    extra = {"response_format": {"type": "json_object", "schema": form}} if form else {}
    chat = [{"role": "system", "content": system + ("" if SMALL else "\n/no_think")}, {"role": "user", "content": message}]
    return model.create_chat_completion(chat, temperature=0, max_tokens=150, repeat_penalty=1.0, **extra)["choices"][0]["message"]["content"]
def read(out):
    """The JSON in the answer, or None. Text around it is allowed."""
    try: r = json.loads(out[out.index("{"):out.rindex("}") + 1]); return r if isinstance(r, dict) else None
    except ValueError: return None
EMPTY = ("", "null", "none", "n/a", "unknown", "not provided")                       # a text that means: nothing here
def judge(r, want, message, form):
    """For each answer: is the shape right, is every value right, and what was made up?"""
    # With null everywhere, a question may have "other" or nothing as its problem
    allowed = PROBLEMS + [None] * (form == "forced, null everywhere"); same = lambda p: p == want["problem"] or (p is None and None in allowed and want["problem"] == "other")
    shape = r is not None and set(r) == {"order", "email", "problem"} and r["problem"] in allowed and all(r[k] is None or isinstance(r[k], str) for k in ("order", "email"))
    r = r or {}; value = {k: r.get(k) for k in ("order", "email")}
    made_up = [k for k, v in value.items() if v is not None and str(v).lower() not in EMPTY and str(v) not in message]
    words = [k for k, v in value.items() if isinstance(v, str) and v.lower() in EMPTY]
    return dict(shape=shape, right=bool(r) and value["order"] == want["order"] and value["email"] == want["email"] and same(r.get("problem")), made_up=made_up, words=words, problem=same(r.get("problem")),
                lost=[k for k in value if want[k] and (value[k] is None or str(value[k]) != want[k])])

if __name__ == "__main__":
    file = "structured_log_small.json" if SMALL else "structured_log.json"; log = json.load(open(file)) if os.path.exists(file) else []; have = {(x["hint"], x["form"], x["message"]) for x in log}; start = time.time()
    for hint in (False, True):
        for form, s in FORMATS.items():
            if form == "forced, null everywhere" and not hint: continue
            for group, message, want in cases():
                if (hint, form, message) in have: continue
                out = ask(SYSTEM + HINT * hint, s, message); log.append(dict(hint=hint, form=form, group=group, message=message, want=want, out=out, **judge(read(out), want, message, form))); json.dump(log, open(file, "w"), indent=1)
            g = [x for x in log if x["hint"] == hint and x["form"] == form]
            print(f"{'prompt says use null' if hint else 'prompt says nothing '} | {form:23}| shape {sum(x['shape'] for x in g)}, all right {sum(x['right'] for x in g)}, with a made-up value {sum(bool(x['made_up']) for x in g)}, the word null {sum(bool(x['words']) for x in g)}, lost a value {sum(bool(x['lost']) for x in g)}, problem right {sum(x['problem'] for x in g)}, of {len(g)} ({time.time() - start:.0f} s)", flush=True)
