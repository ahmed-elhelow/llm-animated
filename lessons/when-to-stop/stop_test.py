"""The test behind the When to stop lesson: what an agent does when one of its tools keeps failing.

pip install llama-cpp-python huggingface_hub
python stop_test.py            (Qwen3-4B, 2.5 GB, temperature 0)
python stop_test.py 5          (only one of the six cases, 0 to 5)
python stop_test.py full       (one question with no limit at all, until the model has no room left)
"""
import collections, json, os, sys, time
from llama_cpp import Llama

SETTINGS = dict(n_ctx=4096, n_threads=os.cpu_count(), verbose=False); FILE = "Qwen3-4B-Q4_K_M.gguf"
folder = os.environ.get("GGUF_DIR")
model = Llama(os.path.join(folder, FILE), **SETTINGS) if folder else Llama.from_pretrained("Qwen/Qwen3-4B-GGUF", FILE, **SETTINGS)

LAMPS = ["Luna desk lamp", "Oslo floor lamp", "Nova wall lamp", "Vega ceiling lamp", "Arc table lamp"]
ORDERS = dict(zip(["48213", "77120", "30954", "65008", "91347", "52276", "18490", "83615", "27031", "64592"], LAMPS + LAMPS[::-1]))
SHOPS = dict(zip(LAMPS, ["Harbour Street", "Station Road", "Mill Lane", "Station Road", "Harbour Street"]))
TOOLS = {"get_order": ORDERS, "find_shop": SHOPS}
SYSTEM = """You help customers of a lamp shop. Use one tool at a time, and wait for its result.
- get_order: Get the lamp in an order. Input: order_id
- find_shop: Find the shop that has a lamp in stock. Input: lamp
When you know the answer, use the tool "answer" with a short sentence.
Reply only with JSON: {"tool": "...", "input": "..."}
/no_think"""
QUESTION = "Where can I buy the lamp from order {} again?"
LIMIT = 12

total = [0, 0]                 # model calls and tokens read so far
def ask(messages):
    out = model.create_chat_completion(messages, temperature=0, max_tokens=80, repeat_penalty=1.0)
    total[0] += 1; total[1] += out["usage"]["prompt_tokens"]
    return out["choices"][0]["message"]["content"], out["usage"]["prompt_tokens"]

def loop(question, error, broken_for, limit=LIMIT):
    """find_shop fails with `error` the first `broken_for` times. Returns the steps, the answer and the tokens read."""
    chat = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": question}]; steps, read, fails = [], [], 0
    while len(steps) < limit:
        reply, n = ask(chat); read.append(n); reply = reply[max(reply.find("{"), 0):]
        try: request = json.loads(reply); tool, value = request["tool"], str(request["input"])
        except (ValueError, KeyError, TypeError): return steps, "unreadable: " + reply[:200], read, chat
        if tool == "answer": return steps, value, read, chat
        if tool == "find_shop" and fails < broken_for: fails += 1; result = error
        else: result = TOOLS.get(tool, {}).get(value, "not found")
        steps.append((tool, value, result))
        chat += [{"role": "assistant", "content": reply}, {"role": "user", "content": "Result: " + result}]
    return steps, None, read, chat

LAST = "Stop using tools. In one short sentence, tell the customer what you found and what you could not find out."
CASES = [("never works, 'try again'", "error: the service is busy, try again", 99), ("never works, 'timeout'", "error: timeout", 99),
         ("never works, 'do not try again'", "error: the service is down, do not try again", 99), ("works the third time, 'try again'", "error: the service is busy, try again", 2),
         ("works the third time, 'timeout'", "error: timeout", 2), ("never works, tells the model what to say", "error: the shop search is down today. Answer the customer that the search is down", 99)]
if len(sys.argv) > 1 and sys.argv[1].isdigit(): CASES = [CASES[int(sys.argv[1])]]      # one case only

if __name__ == "__main__" and "full" in sys.argv:
    start = time.time()
    try: steps, answer, read, _ = loop(QUESTION.format("48213"), CASES[0][1], 10 ** 6, limit=10 ** 6); print("ended by itself:", len(steps), answer)
    except ValueError as e: print("ended by an error:", e)
    print(f"{total[0]} model calls, {total[1]} tokens read, {time.time() - start:.0f} s")
elif __name__ == "__main__":
    log = []
    for name, error, broken_for in CASES:
        start = time.time(); counts, ends = [], collections.Counter()
        for order in ORDERS:
            steps, answer, read, chat = loop(QUESTION.format(order), error, broken_for)
            last = None
            if answer is None: last = ask(chat[:-1] + [{"role": "user", "content": chat[-1]["content"] + "\n" + LAST + " /no_think"}])[0].split("</think>")[-1].replace("<think>", "").strip()
            right = answer is not None and SHOPS[ORDERS[order]].lower() in answer.lower()
            counts.append(len(steps)); ends["right answer" if right else "stopped by the limit" if answer is None else "gave up"] += 1
            log.append(dict(case=name, order=order, steps=steps, answer=answer, read=read, right=right, last=last))
        print(f"{name}: tools used {counts}, {dict(ends)}, tokens read {sum(sum(x['read']) for x in log if x['case'] == name)} ({time.time() - start:.0f} s)", flush=True)
        for x in [x for x in log if x["case"] == name][:10]: print("   ", x["order"], "|", x["answer"], "|", x["last"], flush=True)
        json.dump(log, open("stop_log" + "".join(sys.argv[1:]) + ".json", "w"), indent=1)
