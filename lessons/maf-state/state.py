import asyncio, json, re
from agent_framework import Agent, AgentExecutor, AgentExecutorRequest, AgentExecutorResponse, AgentSession, Executor, Message, WorkflowBuilder, WorkflowContext, handler, tool
from agent_framework.openai import OpenAIChatCompletionClient

ORDERS = {"omar@example.com": ("99408", 365)}     # order number, and days since it was delivered
client = OpenAIChatCompletionClient(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", base_url="http://localhost:11434/v1", api_key="none")

@tool
def find_order(email: str) -> str:
    """Find a customer's order by their email address."""
    order, days = ORDERS[email]; return f"Order {order}: floor lamp, delivered {days} days ago."

def agent(name, instructions, tools=None):
    return AgentExecutor(Agent(client, instructions, name=name, tools=tools, default_options={"temperature": 0, "reasoning_effort": "none"}), id=name)

class Check(Executor):                            # plain code between the two agents
    def __init__(self, keep_chat): super().__init__(id="check"); self.keep_chat = keep_chat
    @handler
    async def go(self, x: AgentExecutorResponse, ctx: WorkflowContext[AgentExecutorRequest]):
        chat = x.full_conversation                # everything so far, with the tool results
        text = " ".join(str(c.text or c.result or "") for m in chat for c in m.contents)
        found = next((o for o in ORDERS.values() if o[0] in text), None)
        decision = "No order was found yet." if not found else f"The shop's decision for order {found[0]}: " + (
            "the refund is allowed." if found[1] <= 45 else "no refund, because it was delivered more than 45 days ago.")
        note = Message(role="user", contents=[decision])
        await ctx.send_message(AgentExecutorRequest(messages=[*chat, note] if self.keep_chat else [note], should_respond=True))

def shop(keep_chat=True):                         # build a new one for each message
    desk = agent("desk", "You work at the front desk of a lamp shop. If the customer gave an email address, use find_order with it. Then say in one short sentence which order it is.", [find_order])
    answer = agent("answer", "You write the answer to a customer of a lamp shop. Start with the customer's name. Then say the order number, and whether they get a refund. If you don't know one of these, leave it out. Write two short sentences.")
    check = Check(keep_chat)
    return WorkflowBuilder(start_executor=desk, output_from=[answer]).add_edge(desk, check).add_edge(check, answer).build().as_agent(name="shop")

async def main():
    first = "Hi, my name is Omar. My lamp arrived broken and I want my money back. My email is omar@example.com."
    again = "Sorry, I lost your answer. What is my order number, and do I get a refund?"
    print("The code sends only its decision:\n  ", await shop(keep_chat=False).run(first))

    app = shop(); session = app.create_session()
    print("It sends the chat and its decision:\n  ", await app.run(first, session=session))
    saved = json.dumps(session.to_dict())         # your app keeps this text in its database, for this customer

    print("The next message, without the session:\n  ", await shop().run(again))
    print("The next message, with it:\n  ", await shop().run(again, session=AgentSession.from_dict(json.loads(saved))))

asyncio.run(main())
