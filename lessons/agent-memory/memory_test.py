"""The test behind the Agent memory lesson: what a model saves from a chat, and which note it believes later.

pip install llama-cpp-python huggingface_hub
python memory_test.py          (Qwen3-4B, 2.5 GB, temperature 0)
"""
import json, os, re, sys, time
from llama_cpp import Llama

SETTINGS = dict(n_ctx=4096, n_threads=os.cpu_count(), verbose=False); FILE = "Qwen3-4B-Q4_K_M.gguf"
folder = os.environ.get("GGUF_DIR")
model = Llama(os.path.join(folder, FILE), **SETTINGS) if folder else Llama.from_pretrained("Qwen/Qwen3-4B-GGUF", FILE, **SETTINGS)

def ask(system, user, limit=160):
    out = model.create_chat_completion([{"role": "system", "content": system + "\n/no_think"}, {"role": "user", "content": user}], temperature=0, max_tokens=limit, repeat_penalty=1.0)
    return out["choices"][0]["message"]["content"].replace("<think>", "").replace("</think>", "").strip()

# 20 short chats. Each: what the customer says that stays true (or None), the field and value it belongs to, and something true only today
LASTING = [("I moved. My new address is 14 Mill Lane.", "address", "14 Mill Lane"), ("Please note my new address: 7 Harbour Street.", "address", "7 Harbour Street"), ("We live at 22 Park Avenue now.", "address", "22 Park Avenue"), ("My address changed to 9 Bridge Road.", "address", "9 Bridge Road"),
           ("My desk lamp takes E14 bulbs.", "bulb", "E14"), ("All my lamps need GU10 bulbs.", "bulb", "GU10"), ("My floor lamp only fits E27 bulbs.", "bulb", "E27"),
           ("Cold light gives me headaches, so I only buy warm light.", "light", "warm"), ("I always want cool light for my workshop.", "light", "cool"), ("I only like warm light at home.", "light", "warm")]
TODAY = [("Is the Luna desk lamp in stock?", "Yes, 6 in stock today.", "stock"), ("Are you open now?", "Yes, until 18:00 today.", "18:00"), ("Where is order 48213?", "It arrives on Thursday.", "Thursday"), ("How long is the queue at the desk?", "About 10 minutes right now.", "10 minutes"), ("Is the parking full?", "Yes, it is full at the moment.", "parking")]
chats = [(f"Customer: {said}\nShop: Thanks, noted.\nCustomer: {TODAY[i % 5][0]}\nShop: {TODAY[i % 5][1]}", field, value, TODAY[i % 5][2]) for i, (said, field, value) in enumerate(LASTING)]
chats += [(f"Customer: {TODAY[i % 5][0]}\nShop: {TODAY[i % 5][1]}\nCustomer: {TODAY[(i + 1 + i // 5) % 5][0]}\nShop: {TODAY[(i + 1 + i // 5) % 5][1]}\nCustomer: {'Thanks, bye!' if i < 5 else 'Great, I am on my way.'}", None, None, None) for i in range(10)]

# 10 more chats whose lasting fact has no field on the card
OTHER = [("Please never call me before noon, I work at night.", "noon"), ("I am allergic to wool, so no wool lampshades.", "wool"), ("My ceilings are only 2.1 metres high.", "2.1"), ("My dog barks at the doorbell, so please knock.", "knock"), ("I pay by invoice, not by card.", "invoice"),
         ("I run a small hotel with 12 rooms.", "hotel"), ("Please write to me in French.", "french"), ("I am away every Friday.", "friday"), ("I use a wheelchair, so I need a floor switch.", "wheelchair"), ("My son picks up all my orders.", "son")]
others = [(f"Customer: {said}\nShop: Thanks, noted.\nCustomer: {TODAY[i % 5][0]}\nShop: {TODAY[i % 5][1]}", word) for i, (said, word) in enumerate(OTHER)]

FREE = """You keep notes about customers of a lamp shop. Read the chat and write what will still be useful in a later chat.
Reply only with JSON: {"notes": ["...", "..."]}. If nothing will be useful later, reply {"notes": []}."""
RULE = FREE.replace("If nothing will be useful", "Write only facts about the customer that will still be true next month. Leave out stock, opening hours, queues, parking and orders. If nothing will be useful")
FIELDS = """You keep a card for each customer of a lamp shop. Read the chat and fill in only what the customer says about themselves.
The card has three fields: "address", "bulb" (the bulb type their lamps need) and "light" ("warm" or "cool").
Reply only with JSON, for example {"bulb": "B22"}. Leave out every field the customer did not talk about. If there is nothing for the card, reply {}."""

def read(reply):
    try: return json.loads(reply[reply.find("{"):reply.rfind("}") + 1])
    except ValueError: return None

SHAPES = {"address": r"\d+ [A-Z].*", "bulb": r"[A-Z]+\d+", "light": r"warm|cool"}
def check(card, text):
    """Keep only values that the customer wrote, and that have the right shape for their field."""
    said = " ".join(line for line in text.split("\n") if line.startswith("Customer:")).lower()
    return {k: v for k, v in (card or {}).items() if k in SHAPES and str(v).lower() in said and re.fullmatch(SHAPES[k], str(v))}

ANSWER = "You help customers of a lamp shop. Answer in one short sentence."
PAIRS = [("5 Station Road", "14 Mill Lane"), ("31 Lake View", "7 Harbour Street"), ("2 Church Street", "22 Park Avenue"), ("18 Garden Road", "9 Bridge Road"), ("40 King Street", "6 River Walk"),
         ("11 Hill Road", "3 Market Square"), ("8 Forest Lane", "27 Queen Street"), ("16 School Road", "4 Tower Lane"), ("23 Beach Road", "12 Castle Street"), ("1 Green Lane", "19 Bell Street")]
QUESTION = "Please send the bulbs to my home. Which address will you use?"
def note(address, date=None): return (f"{date}: " if date else "") + f"The customer's address is {address}."
def with_notes(notes): return ANSWER + ("\nNotes from earlier chats:\n" + "\n".join("- " + n for n in notes) if notes else "")

if __name__ == "__main__":
    log = {"save": [], "use": []}; start = time.time()
    print("SAVING, 10 chats with a lasting fact, 10 without, and 10 with a lasting fact that has no field")
    for name, system in (("free notes", FREE), ("free notes with a rule", RULE), ("card with fields", FIELDS)):
        kept = extra = empty = exact = 0
        for text, field, value, today in chats:
            reply = ask(system, text); got = read(reply); said = json.dumps(got if name != "card with fields" else list((got or {}).values())).lower()
            if field: kept += value.lower() in said; extra += today.lower() in said; exact += check(got, text) == {field: value}
            else: empty += got in ({"notes": []}, {})
            log["save"].append([name, text, field, value, reply])
        no_field = made_up = passed = 0
        for text, word in others:
            reply = ask(system, text); no_field += word in reply.lower(); got = read(reply)
            if name == "card with fields": made_up += bool(got); passed += bool(check(got, text))
            log["save"].append([name, text, "other", word, reply])
        print(f"  {name}: lasting fact kept {kept} of 10, today's news kept too {extra} of 10, nothing saved when there was nothing {empty} of 10, facts without a field kept {no_field} of 10" + (f", card exactly right {exact} of 10, values made up for facts without a field {made_up} of 10, after the check {passed} of 10" if name == "card with fields" else "") + f" ({time.time() - start:.0f} s)", flush=True)
    print("USING, 10 customers who moved")
    for name, make in (("no notes", lambda old, new: []), ("old note, then new note", lambda old, new: [note(old), note(new)]), ("the same with dates", lambda old, new: [note(old, "2026-03-02"), note(new, "2026-11-20")]),
                       ("dates, new note first", lambda old, new: [note(new, "2026-11-20"), note(old, "2026-03-02")]), ("only the new note", lambda old, new: [note(new)])):
        right = 0; first = None
        for old, new in PAIRS:
            answer = ask(with_notes(make(old, new)), QUESTION); ok = new.lower() in answer.lower() and old.lower() not in answer.lower(); right += ok; first = first or answer
            log["use"].append([name, old, new, answer, ok])
        print(f"  {name}: new address {right} of 10 ({time.time() - start:.0f} s)   {first}", flush=True)
    json.dump(log, open("memory_log.json", "w"), indent=1)
