"""The test behind the State lesson: what does the next step know, and what does the next message know?

Part 1, between steps: an agent looks up an order, a code step checks the rule, and a second agent answers the customer.
The code step sends on three different things, one of them in two ways. We look for three facts in the answer: the name (from the chat),
the order number (from the tool) and the decision (from the code).

Part 2, between messages: the customer writes again, and a stranger writes too. Three ways to keep the chat.

MODEL=qwen3-4b python state_test.py      # the default model name is the one that `ollama pull` uses
"""
import asyncio, json, os, re, sys, time
from agent_framework import Agent, AgentExecutor, AgentExecutorRequest, AgentExecutorResponse, AgentSession, Executor, Message, WorkflowBuilder, WorkflowContext, handler, tool
from agent_framework.openai import OpenAIChatCompletionClient

client = OpenAIChatCompletionClient(model=os.environ.get("MODEL", "hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M"), base_url="http://localhost:11434/v1", api_key="none")
LAST = 45  # days
# name, email, order, lamp, days since it was delivered
SHOP = [("Sara", "sara@example.com", "48213", "desk lamp", 3), ("Omar", "omar@example.com", "99408", "floor lamp", 365), ("Lena", "lena@example.com", "10482", "wall lamp", 46),
        ("Tom", "tom@example.com", "77120", "table lamp", 12), ("Nadia", "nadia@example.com", "30954", "reading lamp", 80), ("Ivan", "ivan@example.com", "65031", "ceiling lamp", 44),
        ("Maya", "maya@example.com", "21877", "night lamp", 120), ("Paul", "paul@example.com", "54390", "garden lamp", 30), ("Hana", "hana@example.com", "83615", "clip lamp", 60), ("Karim", "karim@example.com", "40726", "kitchen lamp", 7)]
calls = []

@tool
def find_order(email: str) -> str:
    """Find a customer's order by their email address."""
    calls.append(email); found = next((c for c in SHOP if c[1] == email.strip().lower()), None)
    return f"Order {found[2]}: {found[3]}, delivered {found[4]} days ago." if found else "No order for this email."

def agent(name, instructions, tools=None, **options):
    return AgentExecutor(Agent(client, instructions, name=name, tools=tools, default_options={"temperature": 0, "reasoning_effort": "none"}), id=name, **options)

class Check(Executor):
    """Plain code between the two agents. It knows the rule, and decides."""
    def __init__(self, sends): super().__init__(id="check"); self.sends = sends
    @handler
    async def go(self, x: AgentExecutorResponse, ctx: WorkflowContext[AgentExecutorRequest]):
        text = " ".join(str(c.text or "") + str(c.result or "") for m in x.full_conversation for c in m.contents)
        order = next((c for c in reversed(SHOP) if c[2] in text), None)
        fact = f"The shop's decision for order {order[2]}: " + ("the refund is allowed." if order[4] <= LAST else f"no refund, because it was delivered more than {LAST} days ago.") if order else "No order was found yet."
        chat = list(x.full_conversation)
        messages = {"plain": chat, "chat": chat, "fact": [Message(role="user", contents=[fact])], "both": [*chat, Message(role="user", contents=[fact])]}[self.sends]
        await ctx.send_message(AgentExecutorRequest(messages=messages, should_respond=True))

def build(sends="both"):
    desk = agent("desk", "You work at the front desk of a lamp shop. If the customer gave an email address, use find_order with it. Then say in one short sentence which order it is.", [find_order])
    answer = agent("answer", "You write the answer to a customer of a lamp shop. Start with the customer's name. Then say the order number, and whether they get a refund. If you don't know one of these, leave it out. Write two short sentences.",
                   ensure_trailing_user_turn=sends != "plain")   # the chat ends with the front desk's words. Without this, the model goes on with them
    check = Check(sends)
    return WorkflowBuilder(start_executor=desk, output_from=[answer]).add_edge(desk, check).add_edge(check, answer).build()

FIRST = "Hi, my name is {0}. My lamp arrived broken and I want my money back. My email is {1}."
AGAIN = "Sorry, I lost your answer. What is my order number, and do I get a refund?"
STRANGER = "Hi, what is my order number, and do I get a refund?"
NO = re.compile(r"\b(no|not (be )?(allowed|eligible|possible|able|given|get|receive|refund\w*|qualify)|cannot|can[’']t|unable|won[’']t|isn[’']t|aren[’']t|denied|unfortunately|do(es)? not|don[’']t|not to)\b", re.I)
YES = re.compile(r"\b(refund|money)\b", re.I)
def facts(c, text):
    decision = None if not YES.search(text) else not NO.search(text)
    return dict(name=c[0].lower() in text.lower(), order=c[2] in text, decision=decision == (c[4] <= LAST) if decision is not None else False)

LOG = "state_log.json"; log = json.load(open(LOG)) if os.path.exists(LOG) else {}
async def once(key, f):
    if key in log: return
    calls.clear(); t = time.time(); r = await f(); log[key] = dict(r, calls=list(calls), seconds=round(time.time() - t, 1))
    json.dump(log, open(LOG, "w"), indent=1, ensure_ascii=False); print(key, {k: v for k, v in log[key].items() if k != "calls"}, flush=True)
def last(x): return x.get_outputs()[-1].text

async def main():
    for i, c in enumerate(SHOP):
        first = FIRST.format(c[0], c[1])
        for sends in ("plain", "chat", "fact", "both"):
            async def f(): text = last(await build(sends).run(first)); return dict(answer=text, **facts(c, text))
            await once(f"steps/{sends}/{i}", f)
        async def new():          # a new workflow for each message, and nothing else
            one = last(await build().run(first)); two = last(await build().run(AGAIN)); other = last(await build().run(STRANGER)); return dict(one=one, two=two, other=other)
        async def shared():       # one workflow object for everybody
            w = build(); one = last(await w.run(first)); two = last(await w.run(AGAIN)); other = last(await w.run(STRANGER)); return dict(one=one, two=two, other=other)
        async def session():      # a new workflow for each message, and the customer's saved session
            a = build().as_agent(name="shop"); s = a.create_session(); one = (await a.run(first, session=s)).text; saved = json.dumps(s.to_dict())
            two = (await build().as_agent(name="shop").run(AGAIN, session=AgentSession.from_dict(json.loads(saved)))).text
            b = build().as_agent(name="shop"); other = (await b.run(STRANGER, session=b.create_session())).text
            return dict(one=one, two=two, other=other, saved=len(saved))
        for name, g in (("new", new), ("shared", shared), ("session", session)):
            async def f():
                r = await g(); return dict(r, remembers=c[2] in r["two"], right=all(v for k, v in facts(c, r["two"]).items() if k != "name"), leaks=c[2] in r["other"] or c[0].lower() in r["other"].lower())
            await once(f"messages/{name}/{i}", f)
    print()
    for sends in ("plain", "chat", "fact", "both"):
        rows = [log[f"steps/{sends}/{i}"] for i in range(len(SHOP))]; print(f"steps     {sends:8}", {k: sum(r[k] for r in rows) for k in ("name", "order", "decision")}, "all three:", sum(r["name"] and r["order"] and r["decision"] for r in rows), "of", len(rows))
    for name in ("new", "shared", "session"):
        rows = [log[f"messages/{name}/{i}"] for i in range(len(SHOP))]; print(f"messages  {name:8}", {k: sum(r[k] for r in rows) for k in ("remembers", "right", "leaks")}, "of", len(rows))

if __name__ == "__main__": asyncio.run(main())
