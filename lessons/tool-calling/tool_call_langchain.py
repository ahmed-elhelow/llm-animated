from langchain.tools import tool
from langchain_ollama import ChatOllama

# The shop's own code. The model never sees it and can't run it
orders = {"48213": "shipped on Monday", "77120": "still being packed"}
hours = {"Monday": "10:00 to 19:00", "Sunday": "closed"}

@tool
def order_status(order_id: str) -> str:
    """Get the status of an order."""
    return orders.get(order_id, "not found")

@tool
def opening_hours(day: str) -> str:
    """Get the opening hours for a day of the week."""
    return hours.get(day, "not found")

tools = {"order_status": order_status, "opening_hours": opening_hours}
model = ChatOllama(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", temperature=0, reasoning=False)
with_tools = model.bind_tools(list(tools.values()))          # sends the names, descriptions and inputs with each message
system = ("system", "You help customers of a lamp shop. Answer in one short sentence.")

for message in ["Where is my order 77120?", "Where is my order?"]:
    print("\nCustomer:", message)
    # 1. The model writes a request. Nothing has run yet
    reply = with_tools.invoke([system, ("human", message)])
    if not reply.tool_calls:
        print("Model:    no request.", reply.content)
        continue
    call = reply.tool_calls[0]
    print("Model:   ", call["name"], call["args"])
    # 2. The code checks it: every value must be in the customer's message
    if not all(str(v) in message for v in call["args"].values()):
        print("Code:     not run. Ask the customer for the missing part.")
        continue
    # 3. The code runs it, and 4. the model writes the answer from the result
    result = tools[call["name"]].invoke(call)
    print("Code:    ", result.content)
    print("Answer:  ", with_tools.invoke([system, ("human", message), reply, result]).content)
