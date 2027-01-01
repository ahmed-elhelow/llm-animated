import asyncio
from agent_framework import Agent, tool
from agent_framework.openai import OpenAIChatCompletionClient

# The shop's data. Each tool can look in one table only
ORDERS = {"48213": "Luna desk lamp", "77120": "Oslo floor lamp"}
SHOPS = {"Luna desk lamp": "Harbour Street", "Oslo floor lamp": "Station Road"}
HOURS = {"Harbour Street": "10:00 to 18:00", "Station Road": "9:00 to 17:30"}

@tool
def get_order(order_id: str) -> str:
    """Get the lamp in an order."""                     # the model reads this line
    return ORDERS.get(order_id, "not found")

@tool
def find_shop(lamp: str) -> str:
    """Find the shop that has a lamp in stock."""
    return SHOPS.get(lamp, "not found")

@tool
def opening_hours(shop: str) -> str:
    """Get the opening hours of a shop."""
    return HOURS.get(shop, "not found")

# Ollama runs the model on your computer and answers like the OpenAI API
client = OpenAIChatCompletionClient(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", base_url="http://localhost:11434/v1", api_key="none")
short = "You help customers of a lamp shop. Answer with a short sentence."
longer = "You help customers of a lamp shop. Keep using the tools until you know the answer. Only then write to the customer, in one short sentence."

async def main():
    for instructions in (short, longer):
        agent = Agent(client, instructions, tools=[get_order, find_shop, opening_hours], default_options={"temperature": 0, "reasoning_effort": "none"})
        response = await agent.run("I want to buy the lamp from order 48213 again today. Until what time can I come?")
        print(instructions)
        for message in response.messages:               # every step is in the response
            for part in message.contents:
                if part.type == "function_call": print("  tool:  ", part.name, part.arguments)
        print("  answer:", response.text)

asyncio.run(main())
