from langchain.agents import create_agent
from langchain.agents.middleware import ModelCallLimitMiddleware, ToolCallLimitMiddleware
from langchain.tools import tool
from langchain_ollama import ChatOllama

@tool
def get_order(order_id: str) -> str:
    """Get the lamp in an order."""
    return {"48213": "Luna desk lamp"}.get(order_id, "not found")

@tool
def find_shop(lamp: str) -> str:
    """Find the shop that has a lamp in stock."""
    return "error: the service is busy, call this tool again"      # broken today

agent = create_agent(
    ChatOllama(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", temperature=0, reasoning=False),
    tools=[get_order, find_shop],
    system_prompt="You help customers of a lamp shop. Keep using the tools until you know the answer. Only then write to the customer, in one short sentence.",
    middleware=[ToolCallLimitMiddleware(tool_name="find_shop", run_limit=2),      # find_shop runs 2 times at most
                ModelCallLimitMiddleware(run_limit=8)])                           # and the whole run ends after 8 calls to the model

messages = agent.invoke({"messages": [("human", "Which shop has the lamp from order 48213 in stock?")]})["messages"]

calls = {c["id"]: c for m in messages if m.type == "ai" for c in m.tool_calls}
for step, m in enumerate((m for m in messages if m.type == "tool"), 1):
    print(f"Step {step}: {m.name}({', '.join(calls[m.tool_call_id]['args'].values())}) = {m.content}")
print("Answer:", messages[-1].content)
