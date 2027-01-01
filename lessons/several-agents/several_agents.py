import asyncio
from agent_framework import Agent, tool
from agent_framework.openai import OpenAIChatCompletionClient
from agent_framework.orchestrations import HandoffBuilder

client = OpenAIChatCompletionClient(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", base_url="http://localhost:11434/v1", api_key="none")

@tool
def find_order(email: str) -> str:
    """Find a customer's order by their email address."""
    print("   find_order:", email); return "Order 48213: one desk lamp, delivered 3 weeks ago, already refunded last week."
@tool
def refund(order_id: str) -> str:
    """Send the money for an order back to the customer."""
    print("   refund:    ", order_id); return f"Order {order_id} is refunded."

def make(name, instructions, tools):
    return Agent(client, "You work for a lamp shop. " + instructions, name=name, tools=tools, require_per_service_call_history_persistence=True,
                 default_options={"temperature": 0, "reasoning_effort": "none"})

RULE = "Never refund an order that was refunded before. "
DESK = "You are the front desk. First use find_order to find the customer's order. Then hand over to the refunds agent. You can't refund orders yourself."
PAY = "You are the refunds agent. " + RULE + "Use refund to send the money back for the customer's order. Then tell the customer in one short sentence."
LOOK = "You are the refunds agent. " + RULE + "First use find_order to find the customer's order. Then use refund to send the money back. Then tell the customer in one short sentence."

async def chat(refunds):
    desk = make("front_desk", DESK, [find_order])
    flow = HandoffBuilder(name="shop", participants=[desk, refunds]).with_start_agent(desk).add_handoff(desk, [refunds]).build()
    answer = ""
    async for e in flow.run("My lamp arrived broken. Please refund order 48213. My email is sara@example.com.", stream=True):
        if e.type == "handoff_sent": print("   handoff to:", e.data.target)
        if e.type == "output": answer += e.data.text or ""
    print("   customer reads:", answer)

async def main():
    print("The refunds agent can only refund"); await chat(make("refunds", PAY, [refund]))
    print("The refunds agent can look by itself"); await chat(make("refunds", LOOK, [find_order, refund]))

asyncio.run(main())
