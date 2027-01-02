"""The test behind the lesson "A manager": one of them picks who works next. Who answers the customer, and what does it cost?

Two agents, the same in every version: "orders" looks up the order, and "refunds" sends the money. The managers:
  function   plain code: first orders, then refunds
  plain      the same, without ensure_trailing_user_turn
  model      a model reads the chat, and picks
  magentic   a model that writes a plan first (MagenticBuilder)
We keep what the manager says at the end, and what the refunds agent said. A good answer has the order number, the amount and the days.

MODEL=qwen3-4b python manager_test.py 10      # customers for each version
"""
import asyncio, json, os, sys, time
from agent_framework import Agent, AgentExecutor, chat_middleware, tool
from agent_framework.openai import OpenAIChatCompletionClient
from agent_framework.orchestrations import GroupChatBuilder, MagenticBuilder

SHOP = [("sara@example.com", "48213", "desk lamp", 45), ("omar@example.com", "99408", "floor lamp", 120), ("lena@example.com", "10482", "wall lamp", 38), ("tom@example.com", "77120", "table lamp", 52), ("nadia@example.com", "30954", "reading lamp", 27),
        ("ivan@example.com", "65031", "ceiling lamp", 99), ("maya@example.com", "21877", "night lamp", 19), ("paul@example.com", "54390", "garden lamp", 64), ("hana@example.com", "83615", "clip lamp", 23), ("karim@example.com", "40726", "kitchen lamp", 71)]
paid, count = [], [0]

@chat_middleware
async def counting(context, call_next): count[0] += 1; await call_next()
client = OpenAIChatCompletionClient(model=os.environ.get("MODEL", "hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M"), base_url="http://localhost:11434/v1", api_key="none", middleware=[counting])

@tool
def find_order(email: str) -> str:
    """Find a customer's order by their email address."""
    return next((f"Order {c[1]}: one {c[2]}, delivered 3 days ago." for c in SHOP if c[0] == email.strip().lower()), "No order for this email.")
@tool
def refund(order_id: str) -> str:
    """Send the money for an order back to the customer."""
    c = next((c for c in SHOP if c[1] == order_id.strip()), None)
    if not c: return "No such order."
    paid.append(c[1]); return f"{c[3]} dollars are on the way. They arrive in 5 days."

def make(name, instructions, tools=None, description=None):
    return Agent(client, instructions, name=name, description=description, tools=tools, require_per_service_call_history_persistence=True, default_options={"temperature": 0, "reasoning_effort": "none"})
def team(go_on):
    orders = make("orders", "You work for a lamp shop. Use find_order with the customer's email. Then say the order number and the lamp in one short sentence.", [find_order], "Finds the customer's order.")
    refunds = make("refunds", "You work for a lamp shop. Use refund with the order number from the conversation. Then tell the customer the order number, the amount and when it arrives, in one short sentence.", [refund], "Sends the money back. Needs the order number.")
    # In a group chat, the last message comes from another agent. Without this option, the model goes on with it and calls no tool
    return [AgentExecutor(a, id=a.name, ensure_trailing_user_turn=go_on) for a in (orders, refunds)]

def build(kind):
    orders, refunds = team(kind != "plain"); both = dict(participants=[orders, refunds], output_from=[refunds])
    if kind in ("function", "plain"): return GroupChatBuilder(**both, selection_func=lambda state: ["orders", "refunds"][state.current_round], max_rounds=2).build()
    manager = make("manager", "You lead a small team in a lamp shop. Pick who works next. When the customer's request is done, finish with a final message to the customer.")
    if kind == "model": return GroupChatBuilder(**both, orchestrator_agent=manager, max_rounds=6).build()
    return MagenticBuilder(**both, manager_agent=manager, max_round_count=6, max_stall_count=2).build()

LOG = "manager_log.json"; log = json.load(open(LOG)) if os.path.exists(LOG) else {}
async def main(n):
    for i, c in enumerate(SHOP[:n]):
        for kind in os.environ.get("KINDS", "function plain model magentic").split():
            key = f"{kind}/{i}"
            if key in log: continue
            paid.clear(); count[0] = 0; t = time.time(); said = []; order = []
            try:
                async for e in build(kind).run(f"My lamp arrived broken. Please give me my money back. My email is {c[0]}.", stream=True):
                    if e.type == "output":
                        who = (e.executor_id, e.data.message_id)      # one entry for each message
                        if not said or said[-1][0] != who: said.append([who, ""])
                        said[-1][1] += e.data.text or ""
                    if type(e.data).__name__ == "GroupChatRequestSentEvent": order.append(e.data.participant_name)        # whom the manager picked
                error = None
            except Exception as x: error = f"{type(x).__name__}: {x}"[:300]
            good = lambda text: all(x in text for x in (c[1], str(c[3]), "5 days"))
            last = said[-1][1].strip() if said and said[-1][0][0] != "refunds" else ""; worker = next((x[1].strip() for x in reversed(said) if x[0][0] == "refunds" and x[1].strip()), "")
            log[key] = dict(manager=last, refunds=worker, manager_good=good(last), refunds_good=good(worker), paid=list(paid), calls=count[0], order=order, seconds=round(time.time() - t, 1), error=error)
            json.dump(log, open(LOG, "w"), indent=1, ensure_ascii=False); print(key, log[key], flush=True)
    for kind in ("function", "plain", "model", "magentic"):
        rows = [v for k, v in log.items() if k.startswith(kind)]
        if rows: print(f"{kind:9} manager's words good: {sum(r['manager_good'] for r in rows)}  refunds agent's words good: {sum(r['refunds_good'] for r in rows)}  paid once: {sum(len(r['paid']) == 1 for r in rows)}  of {len(rows)}   model calls: {sum(r['calls'] for r in rows) / len(rows):.1f}   seconds: {sum(r['seconds'] for r in rows) / len(rows):.0f}")

if __name__ == "__main__": asyncio.run(main(int(sys.argv[1]) if len(sys.argv) > 1 else 10))
