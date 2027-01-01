"""The test behind the Sessions lesson: a chat of five messages with ten customers, kept in different ways.

pip install agent-framework-core==1.29.0 agent-framework-openai==1.19.1
ollama pull hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M
python sessions_test.py              (every version, temperature 0, about 50 minutes on 2 CPU cores)
python sessions_test.py window       (one version only)
"""
import asyncio, json, os, re, subprocess, sys, time
from agent_framework import Agent, AgentSession, CompactionProvider, ContextProvider, InMemoryHistoryProvider, SlidingWindowStrategy, tool
from agent_framework.openai import OpenAIChatCompletionClient

client = OpenAIChatCompletionClient(model=os.environ.get("MODEL", "hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M"), base_url="http://localhost:11434/v1", api_key="none")
LAMPS = ["Luna desk lamp", "Oslo floor lamp", "Nova wall lamp", "Vega ceiling lamp", "Arc table lamp"]
ORDERS = dict(zip(["48213", "77120", "30954", "65008", "91347", "52276", "18490", "83615", "27031", "64592"], LAMPS + LAMPS[::-1]))
SHOPS = dict(zip(LAMPS, ["Harbour Street", "Station Road", "Mill Lane", "Station Road", "Harbour Street"]))

@tool
def get_order(order_id: str) -> str:
    """Get the lamp in an order."""
    return ORDERS.get(order_id, "not found")
@tool
def find_shop(lamp: str) -> str:
    """Find the shop that has a lamp in stock."""
    return SHOPS.get(lamp, "not found")

class OrderNote(ContextProvider):
    """Code keeps the order number in the session and adds it to the instructions of every call."""
    def __init__(self): super().__init__("order_note")
    async def before_run(self, *, agent, session, context, state):
        found = re.findall(r"\b\d{5}\b", " ".join(m.text for m in context.input_messages))
        if found: state["order"] = found[-1]
        if "order" in state: context.extend_instructions(self.source_id, f"The customer's order number is {state['order']}.")

INSTRUCTIONS = "You help customers of a lamp shop. Answer with a short sentence."
CHAT = ["Hi, my order number is {}. Which lamp is in it?", "Which shop has it?", "Can I pay by card there?", "Do you sell light bulbs too?", "What was my order number?"]
STRANGER = "Hi, which lamp did I order?"                      # another customer, who gave no order number
OTHER_WORDS = "Hi, what did I buy last time?"

def make(version):
    short = version.startswith("short")                        # two messages and one tool
    version = version.removeprefix("short ")
    window = CompactionProvider(before_strategy=SlidingWindowStrategy(keep_last_groups=4))      # only the newest parts of the chat go to the model
    providers = {"window": [InMemoryHistoryProvider(), window], "note": [InMemoryHistoryProvider(), window, OrderNote()], "only note": [InMemoryHistoryProvider(), OrderNote()]}.get(version)
    return Agent(client, INSTRUCTIONS, tools=[get_order] if short else [get_order, find_shop], context_providers=providers, default_options={"temperature": 0, "reasoning_effort": "none"})

async def say(agent, text, session, turns):
    r = await agent.run(text, session=session)
    turns.append(dict(text=text, steps=[[c.name, c.arguments] for m in r.messages for c in m.contents if c.type == "function_call"], answer=r.text, read=(r.usage_details or {}).get("input_token_count")))

async def customer(version, order):
    agent, turns = make(version), []; session = agent.create_session()
    for text in CHAT[:4] if version == "resume" else CHAT[::4] if version.startswith("short") else CHAT:
        await say(agent, text.format(order), None if version == "none" else session, turns)
    if version == "resume":                                    # save, and let a new program go on
        json.dump(session.to_dict(), open("session.json", "w"))
        turns.append(json.loads(subprocess.run([sys.executable, __file__, "continue"], capture_output=True, text=True).stdout.splitlines()[-1]))
    if version.endswith("shared"): await say(agent, STRANGER, session, turns)                   # the next customer, in the same session
    if version == "shared, other words": await say(agent, OTHER_WORDS, session, turns)
    if version == "own": await say(agent, STRANGER, agent.create_session(), turns)
    return turns

async def main():
    if sys.argv[1:] == ["continue"]:
        turns = []; await say(make("session"), CHAT[4], AgentSession.from_dict(json.load(open("session.json"))), turns); print(json.dumps(turns[0])); return
    for version in sys.argv[1:] or ["none", "session", "window", "note", "resume", "shared", "own", "shared, other words", "short session", "short only note", "short shared"]:
        file = f"sessions_log_{version}.json"; log = json.load(open(file)) if os.path.exists(file) else []; start = time.time()
        for order in list(ORDERS)[len(log):]:
            log.append(dict(order=order, turns=await customer(version, order))); json.dump(log, open(file, "w"), indent=1)
        last = [x["turns"][1 if version.startswith("short") else 4] for x in log]; knows = sum(x["order"] in t["answer"] for x, t in zip(log, last))
        line = f"{version}: {knows} of 10 know the order number, {sum(t['read'] or 0 for x in log for t in x['turns'][:5]) // 10} tokens read for each chat"
        if "shared" in version or version == "own": line += f"; the stranger hears about another customer's order {sum(ORDERS[x['order']].split()[0] in x['turns'][-1]['answer'] or x['order'] in x['turns'][-1]['answer'] for x in log)} of 10"
        print(line, f"({time.time() - start:.0f} s)", flush=True)
asyncio.run(main())
