from langchain.agents import create_agent
from langchain.tools import tool
from langchain_ollama import ChatOllama

orders = {"48213": "Luna desk lamp", "65008": "Vega ceiling lamp"}
shops = {"Luna desk lamp": "Harbour Street", "Vega ceiling lamp": "Station Road"}
hours = {"Harbour Street": "10:00 to 18:00", "Station Road": "9:00 to 17:30"}

@tool
def get_order(order_id: str) -> str:
    """Get the lamp in an order."""
    return orders.get(order_id, "not found")

@tool
def find_shop(lamp: str) -> str:
    """Find the shop that has a lamp in stock."""
    return shops.get(lamp, "not found")

@tool
def opening_hours(shop: str) -> str:
    """Get the opening hours of a shop."""
    return hours.get(shop, "not found")

model = ChatOllama(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", temperature=0, reasoning=False)

def run(question, instructions):
    """One run of the agent. Every step is in its messages."""
    agent = create_agent(model, tools=[get_order, find_shop, opening_hours], system_prompt=instructions)
    messages = agent.invoke({"messages": [("human", question)]})["messages"]
    return [(c["name"], *c["args"].values()) for m in messages if m.type == "ai" for c in m.tool_calls], messages[-1].content

# The test set: a question, the steps it needs, and words that a right answer must have
question = "I want to buy the lamp from order {} again today. Until what time can I come?"
cases = [(question.format(o), [("get_order", o), ("find_shop", orders[o]), ("opening_hours", shops[orders[o]])], hours[shops[orders[o]]][-5:]) for o in orders]

for name, instructions in [("Before", "You help customers of a lamp shop. Answer with a short sentence."),
                           ("After", "You help customers of a lamp shop. Keep using the tools until you know the answer. Only then write to the customer, in one short sentence.")]:
    print(name)
    for text, expected, must_have in cases:
        steps, answer = run(text, instructions)
        # the first step that isn't the expected one
        wrong = next((f"step {i + 1} was {s}, not {e}" for i, (s, e) in enumerate(zip(steps + [None] * 3, expected)) if s != e), "none")
        print("  answer", "ok   " if must_have in answer else "WRONG", "| first wrong step:", wrong, "|", answer)
