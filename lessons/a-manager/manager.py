import asyncio
from agent_framework import Agent, AgentExecutor, tool
from agent_framework.openai import OpenAIChatCompletionClient
from agent_framework.orchestrations import GroupChatBuilder

client = OpenAIChatCompletionClient(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", base_url="http://localhost:11434/v1", api_key="none")

@tool
def find_order(email: str) -> str:
    """Find a customer's order by their email address."""
    return "Order 48213: one desk lamp, delivered 3 days ago."
@tool
def refund(order_id: str) -> str:
    """Send the money for an order back to the customer."""
    print("   money sent for order", order_id); return "45 dollars are on the way. They arrive in 5 days."

def agent(name, description, instructions, tools=None):
    return Agent(client, "You work for a lamp shop. " + instructions, name=name, description=description, tools=tools,
                 require_per_service_call_history_persistence=True, default_options={"temperature": 0, "reasoning_effort": "none"})

def team():
    orders = agent("orders", "Finds the customer's order.", "Use find_order with the customer's email. Then say the order number and the lamp in one short sentence.", [find_order])
    refunds = agent("refunds", "Sends the money back. Needs the order number.", "Use refund with the order number from the conversation. Then tell the customer the order number, the amount and when it arrives, in one short sentence.", [refund])
    # Without this option, the small model goes on with the other agent's words, and calls no tool
    return [AgentExecutor(a, id=a.name, ensure_trailing_user_turn=True) for a in (orders, refunds)]

def take_turns(state):                            # a manager can be a plain function: first orders, then refunds
    return ["orders", "refunds"][state.current_round]

async def show(title, **manager):
    people = team(); message = "My lamp arrived broken. Please give me my money back. My email is sara@example.com."
    print(title); result = await GroupChatBuilder(participants=people, output_from=[people[1]], **manager).build().run(message)
    for o in result.get_outputs(): print(f"   {o.messages[-1].author_name or 'manager'}: {o.text.strip()}")

async def main():
    await show("A function picks", selection_func=take_turns, max_rounds=2)
    boss = agent("manager", "Leads the team.", "You lead a small team. Pick who works next. When the customer's request is done, finish with a final message to the customer.")
    await show("A model picks", orchestrator_agent=boss, max_rounds=6)

asyncio.run(main())
