from langchain.agents import create_agent
from langchain.tools import tool
from langchain_ollama import ChatOllama

# The shop's data. Each tool can look in one table only
ORDERS = {"48213": "Luna desk lamp", "77120": "Oslo floor lamp"}
SHOPS = {"Luna desk lamp": "Harbour Street", "Oslo floor lamp": "Station Road"}
HOURS = {"Harbour Street": "10:00 to 18:00", "Station Road": "9:00 to 17:30"}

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

agent = create_agent(                                        # the loop is inside
    ChatOllama(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", temperature=0, reasoning=False),
    tools=[get_order, find_shop, opening_hours],
    system_prompt="You help customers of a lamp shop. Keep using the tools until you know the answer. Only then write to the customer, in one short sentence.")

question = "I want to buy the lamp from order 48213 again today. Until what time can I come?"
messages = agent.invoke({"messages": [("human", question)]})["messages"]

calls = {c["id"]: c for m in messages if m.type == "ai" for c in m.tool_calls}
for step, m in enumerate((m for m in messages if m.type == "tool"), 1):
    print(f"Step {step}: {m.name}({', '.join(calls[m.tool_call_id]['args'].values())}) = {m.content}")
print("Answer:", messages[-1].content)
