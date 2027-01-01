import json
from typing import Literal
from langchain_ollama import ChatOllama
from langgraph.store.memory import InMemoryStore
from pydantic import BaseModel, Field

model = ChatOllama(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", temperature=0, reasoning=False)

class Card(BaseModel):
    """What the customer says about themselves. Leave out every field they did not talk about."""
    address: str | None = Field(None, description="the customer's address")
    bulb: str | None = Field(None, description="the bulb type their lamps need")
    light: Literal["warm", "cool"] | None = Field(None, description="the colour of light they like")

# The memory: one card for each customer. In a real shop, use a store that keeps its data in a database
store = InMemoryStore()
store.put(("customers",), "1042", {"address": "5 Station Road"})

# 1. A chat ends. The model fills in the card, and the code keeps only what the customer wrote
chat = """Customer: I moved. My new address is 14 Mill Lane.
Shop: Thanks, noted.
Customer: Is the Luna desk lamp in stock?
Shop: Yes, 6 in stock today."""
new = model.with_structured_output(Card).invoke("Fill in the card from this chat.\n\n" + chat).model_dump(exclude_none=True)
said = " ".join(line for line in chat.split("\n") if line.startswith("Customer:"))
new = {k: v for k, v in new.items() if v in said}
store.put(("customers",), "1042", {**store.get(("customers",), "1042").value, **new})       # a new value replaces the old one
card = store.get(("customers",), "1042").value
print("Saved:", new)
print("Card: ", card)

# 2. Weeks later, a new chat. The model remembers nothing, so the code adds the card to the prompt
question = ("human", "Please send the bulbs to my home. Which address will you use?")
answer = "You help customers of a lamp shop. Answer in one short sentence."
print("Without the card:", model.invoke([("system", answer), question]).content)
print("With the card:   ", model.invoke([("system", answer + "\nWhat we know about this customer: " + json.dumps(card)), question]).content)
