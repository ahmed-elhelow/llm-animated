import asyncio, json
from agent_framework import Agent, AgentSession, tool
from agent_framework.openai import OpenAIChatCompletionClient

ORDERS = {"48213": "Luna desk lamp", "77120": "Oslo floor lamp"}
SHOPS = {"Luna desk lamp": "Harbour Street", "Oslo floor lamp": "Station Road"}

@tool
def get_order(order_id: str) -> str:
    """Get the lamp in an order."""
    return ORDERS.get(order_id, "not found")

@tool
def find_shop(lamp: str) -> str:
    """Find the shop that has a lamp in stock."""
    return SHOPS.get(lamp, "not found")

client = OpenAIChatCompletionClient(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", base_url="http://localhost:11434/v1", api_key="none")
agent = Agent(client, "You help customers of a lamp shop. Answer with a short sentence.", tools=[get_order, find_shop], default_options={"temperature": 0, "reasoning_effort": "none"})

async def ask(text, session=None):
    print("  ", text, "->", (await agent.run(text, session=session)).text)

chat = ["Hi, my order number is 48213. Which lamp is in it?", "Which shop has it?", "Can I pay by card there?", "Do you sell light bulbs too?"]

async def main():
    print("No session")
    await ask(chat[0])
    await ask("What was my order number?")

    print("One session for this customer")
    session = agent.create_session()
    for text in chat: await ask(text, session)
    await ask("What was my order number?", session)

    print("Saved to a file and loaded again")
    with open("session.json", "w") as f: json.dump(session.to_dict(), f)
    with open("session.json") as f: loaded = AgentSession.from_dict(json.load(f))
    await ask("What was my order number?", loaded)

    print("Another customer, first in the same session and then in a new one")
    await ask("Hi, which lamp did I order?", session)             # the mistake
    await ask("Hi, which lamp did I order?", agent.create_session())

asyncio.run(main())
