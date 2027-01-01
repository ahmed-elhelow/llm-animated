"""The test behind the First agent lesson: 20 questions that need three tools, five versions of one agent.

pip install agent-framework-core==1.29.0 agent-framework-openai==1.19.1
ollama pull hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M
python first_agent_test.py           (temperature 0, about 30 minutes on 2 CPU cores)
python first_agent_test.py 2         (version 2 only)
"""
import asyncio, json, os, re, sys, time
from agent_framework import Agent, tool
from agent_framework.openai import OpenAIChatCompletionClient

client = OpenAIChatCompletionClient(model=os.environ.get("MODEL", "hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M"), base_url="http://localhost:11434/v1", api_key="none")
OPTIONS = {"temperature": 0, "reasoning_effort": "none"}        # answer directly, without the long thinking text

# The shop's data, the same as in the Agent loop lesson
LAMPS = ["Luna desk lamp", "Oslo floor lamp", "Nova wall lamp", "Vega ceiling lamp", "Arc table lamp"]
ORDERS = dict(zip(["48213", "77120", "30954", "65008", "91347", "52276", "18490", "83615", "27031", "64592"], LAMPS + LAMPS[::-1]))
SHOPS = dict(zip(LAMPS, ["Harbour Street", "Station Road", "Mill Lane", "Station Road", "Harbour Street"]))
HOURS = {"Harbour Street": "10:00 to 18:00", "Station Road": "9:00 to 17:30", "Mill Lane": "11:00 to 20:00"}

@tool
def get_order(order_id: str) -> str:
    """Get the lamp in an order."""
    return ORDERS.get(order_id, "not found")
@tool
def find_shop(lamp: str) -> str:
    """Find the shop that has a lamp in stock."""
    return SHOPS.get(lamp, "not found")
@tool
def opening_hours(shop: str) -> str:
    """Get the opening hours of a shop."""
    return HOURS.get(shop, "not found")
@tool
def shop_for_order_named(order_id: str) -> dict:
    """Get the lamp in an order, the shop that has it in stock, and the opening hours of that shop."""
    lamp = ORDERS.get(order_id)
    return {"lamp": lamp, "shop": SHOPS[lamp], "opening hours": HOURS[SHOPS[lamp]]} if lamp else {"error": "not found"}
@tool
def shop_for_order(order_id: str) -> str:
    """Get the lamp in an order, the shop that has it in stock, and the opening hours of that shop."""
    lamp = ORDERS.get(order_id)
    return f"{lamp}, {SHOPS[lamp]}, {HOURS[SHOPS[lamp]]}" if lamp else "not found"

SHORT = "You help customers of a lamp shop. Answer with a short sentence."
LONGER = "You help customers of a lamp shop. Keep using the tools until you know the answer. Only then write to the customer, in one short sentence."
THREE = [get_order, find_shop, opening_hours]
VERSIONS = {"1": ("short instructions", SHORT, THREE), "2": ("longer instructions", LONGER, THREE), "3": ("the code sends it back", LONGER, THREE), "4": ("one tool for all three steps", SHORT, [shop_for_order]), "5": ("the same tool with named fields", SHORT, [shop_for_order_named])}
QUESTIONS = ["I want to buy the lamp from order {} again today. Until what time can I come?", "What are the opening hours of the shop that has the lamp from order {}?"]

def calls(response): return [[c.name, json.loads(c.arguments) if isinstance(c.arguments, str) else c.arguments] for m in response.messages for c in m.contents if c.type == "function_call"]
def good_answer(order, answer):
    """The closing time must be in the answer, written as 17:30 or as 5:30 PM."""
    hour, minute = HOURS[SHOPS[ORDERS[order]]].split(" to ")[1].split(":")
    return bool(re.search(rf"\b{hour}:{minute}\b|\b{int(hour) - 12}(:{minute}){'?' if minute == '00' else ''}\s*p\.?m", answer, re.I))

async def ask(version, question):
    _, instructions, tools = VERSIONS[version]
    agent = Agent(client, instructions, tools=tools, default_options=OPTIONS); session = agent.create_session()
    response = await agent.run(question, session=session); steps, texts = calls(response), [response.text]
    while version == "3" and "opening_hours" not in [name for name, _ in steps] and len(texts) < 4:       # the code knows what "finished" means
        response = await agent.run("You have not answered yet. Use the next tool.", session=session); steps += calls(response); texts.append(response.text)
    return steps, texts

async def main():
    for v in sys.argv[1:] or VERSIONS:
        file = f"first_agent_log_{v}.json"; log = json.load(open(file)) if os.path.exists(file) else []; start = time.time()
        for question, order in [(q, o) for q in QUESTIONS for o in ORDERS][len(log):]:
            steps, texts = await ask(v, question.format(order))
            log.append(dict(question=question.format(order), order=order, steps=steps, texts=texts, good=good_answer(order, texts[-1]))); json.dump(log, open(file, "w"), indent=1)
        print(f"Version {v}, {VERSIONS[v][0]}: {sum(x['good'] for x in log)} of 20 good answers, {sum(len(x['steps']) for x in log)} tool calls, sent back {sum(len(x['texts']) - 1 for x in log)} times ({time.time() - start:.0f} s)", flush=True)
asyncio.run(main())
