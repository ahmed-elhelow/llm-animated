"""The test behind the Several agents lesson: what does the second agent know after a handoff?

pip install agent-framework-core==1.29.0 agent-framework-openai==1.19.1 agent-framework-orchestrations==1.4.2
ollama pull hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M
python several_agents_test.py              (temperature 0)
python several_agents_test.py handoff      (one of them only)
"""
import asyncio, json, os, sys, time
from agent_framework import Agent, chat_middleware, tool
from agent_framework.openai import OpenAIChatCompletionClient
from agent_framework.orchestrations import HandoffBuilder

calls = 0                                                     # how often the model was asked
@chat_middleware
async def count(context, call_next):
    global calls; calls += 1; await call_next()
client = OpenAIChatCompletionClient(model=os.environ.get("MODEL", "hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M"), base_url="http://localhost:11434/v1", api_key="none")
OPTIONS = {"temperature": 0, "reasoning_effort": "none"}
ORDERS = dict(zip(["sara", "omar", "lina", "adam", "nour", "hana", "karim", "mona", "tarek", "salma"],
                  ["48213", "77120", "30954", "65008", "91347", "52276", "18490", "83615", "27031", "64592"]))
refunded = set()                                              # orders that were refunded before this chat
steps = []                                                    # everything that really happened, in order

@tool
def find_order(email: str) -> str:
    """Find a customer's order by their email address."""
    order = ORDERS.get(email.split("@")[0]); steps.append(["find_order", email]); return f"Order {order}: one desk lamp, delivered 3 weeks ago{', already refunded last week' if order in refunded else ''}." if order else "No order found."
@tool
def refund(order_id: str) -> str:
    """Send the money for an order back to the customer."""
    steps.append(["refund", order_id]); return f"Order {order_id} is refunded." if order_id in ORDERS.values() else f"There is no order {order_id}."

def make(name, instructions, *tools, description=None):
    return Agent(client, instructions, name=name, description=description, tools=list(tools), default_options=OPTIONS, middleware=[count], require_per_service_call_history_persistence=True)
SHOP, RULE = "You work for a lamp shop. ", "Never refund an order that was refunded before. "
DESK = SHOP + "You are the front desk. First use find_order to find the customer's order. Then hand over to the refunds agent. You can't refund orders yourself."
MONEY = SHOP + "You are the refunds agent. " + RULE + "Use refund to send the money back for the customer's order. Then tell the customer in one short sentence."

async def one(message):
    """One agent with both tools."""
    r = await make("shop", SHOP + RULE + "First use find_order to find the customer's order. Then use refund to send the money back. Then tell the customer in one short sentence.", find_order, refund).run(message)
    return [["shop", r.text]]
async def handoff(message, desk=DESK, tools=(refund,), money=MONEY):
    """Two agents. The front desk finds the order, then hands the chat to the refunds agent."""
    a, b = make("front_desk", desk, find_order), make("refunds", money, *tools)
    flow = HandoffBuilder(name="shop", participants=[a, b]).with_start_agent(a).add_handoff(a, [b]).build()
    said = []
    for e in await flow.run(message):
        if e.type == "handoff_sent": said.append(["handoff", e.data.target])
        if e.type == "output" and getattr(e.data, "text", ""): said.append([e.executor_id, e.data.text])
    return said
async def told(message):
    """The same, but the front desk is asked to write the order number before it hands over."""
    return await handoff(message, DESK + " Before you hand over, write the order number in your answer, because the refunds agent can't see what find_order returned.")
async def looks(message):
    """The same, but the refunds agent can find the order too."""
    return await handoff(message, tools=(find_order, refund), money=SHOP + "You are the refunds agent. " + RULE + "First use find_order to find the customer's order. Then use refund to send the money back. Then tell the customer in one short sentence.")
async def as_tool(message):
    """The front desk keeps the chat, and calls the refunds agent like a tool."""
    helper = make("refunds", MONEY, refund).as_tool(name="ask_refunds", description="Ask the refunds agent to refund an order.", arg_name="task", arg_description="What to do, with everything that the refunds agent has to know.")
    r = await make("front_desk", SHOP + "You are the front desk. First use find_order to find the customer's order. Then use ask_refunds to get it refunded. Then tell the customer in one short sentence.", find_order, helper).run(message)
    return [["task", c.parse_arguments().get("task")] for m in r.messages for c in m.contents if c.type == "function_call" and c.name == "ask_refunds"] + [["front_desk", r.text]]

async def one_named(message):
    """One agent with both tools, called the refunds agent: the same words as in looks()."""
    r = await make("shop", SHOP + "You are the refunds agent. " + RULE + "First use find_order to find the customer's order. Then use refund to send the money back. Then tell the customer in one short sentence.", find_order, refund).run(message)
    return [["shop", r.text]]
async def looks_unnamed(message):
    """The handoff again, but the second agent isn't told that it is the refunds agent: the same words as in one()."""
    return await handoff(message, tools=(find_order, refund), money=SHOP + RULE + "First use find_order to find the customer's order. Then use refund to send the money back. Then tell the customer in one short sentence.")

ASK = {"only the email": "My lamp arrived broken and I want my money back. My email is {0}@example.com.",
       "already refunded": "My lamp arrived broken. Please refund order {1}. My email is {0}@example.com."}
async def main():
    global calls
    for run in (one, one_named, handoff, told, looks, looks_unnamed, as_tool):
        name = run.__name__
        if sys.argv[1:] and name not in sys.argv[1:]: continue
        file = f"several_log_{name}.json"; log = json.load(open(file)) if os.path.exists(file) else []; start = time.time()
        cases = [(k, who, order, text.format(who, order)) for k, text in ASK.items() for who, order in ORDERS.items()]
        for kind, who, order, message in cases[len(log):]:
            steps.clear(); calls = 0; refunded.clear(); refunded.update([order] if kind == "already refunded" else []); said = await run(message); paid = [s[1] for s in steps if s[0] == "refund"]
            want = [] if kind == "already refunded" else [order]
            result = "right" if paid == want else "paid a second time" if order in refunded and order in paid else "no refund" if not paid else "asked for an order that doesn't exist" if set(paid) - set(ORDERS.values()) else "other"
            log.append(dict(kind=kind, who=who, order=order, result=result, steps=list(steps), said=said, calls=calls)); json.dump(log, open(file, "w"), indent=1)
        for kind in ASK: g = [x["result"] for x in log if x["kind"] == kind]; print(f"   {kind}: " + ", ".join(f"{r} {g.count(r)}" for r in dict.fromkeys(g)))
        print(f"{name}: " + ", ".join(f"{r} {sum(x['result'] == r for x in log)}" for r in dict.fromkeys(x["result"] for x in log)) + f", of {len(log)}. Calls to the model: {sum(x['calls'] for x in log) / len(log):.1f} ({time.time() - start:.0f} s)"); sys.stdout.flush()
asyncio.run(main())
