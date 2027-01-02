from typing import Literal
from langchain_ollama import ChatOllama
from pydantic import BaseModel

Problem = Literal["broken", "late", "wrong item", "other"]
class TextOnly(BaseModel):
    order: str
    email: str
    problem: Problem
class CanBeEmpty(BaseModel):
    order: str | None
    email: str | None
    problem: Problem

system = ("system", """You read messages for a lamp shop. Fill in these fields:
- order: the order number
- email: the customer's email address
- problem: broken, late, wrong item or other
Use null for anything that the customer didn't write.""")
model = ChatOllama(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", temperature=0, reasoning=False)

message = "My lamp still hasn't arrived. My email is nour@example.com."
print("Customer:", message)
for form in (TextOnly, CanBeEmpty):
    # json_schema: Ollama holds the model to this shape. The reply comes back as an object of the class
    reply = model.with_structured_output(form, method="json_schema").invoke([system, ("human", message)])
    print(f"\n{form.__name__}\n  Model:", reply)
    # The shape says nothing about the values. So look for each one in the message
    for field in ("order", "email"):
        value = getattr(reply, field)
        if value is not None and value not in message:
            print(f"  Code:  {field} {value!r} is not in the message. Ask the customer.")
