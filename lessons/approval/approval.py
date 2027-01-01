import asyncio, json
from agent_framework import Agent, AgentSession, Message, tool
from agent_framework.openai import OpenAIChatCompletionClient

paid = []                                                     # every time money leaves the shop

@tool(approval_mode="always_require")                         # the framework stops here and waits for a yes
def refund(order_id: str) -> str:
    """Send the money for an order back to the customer."""
    if CHECK and order_id in paid: return "already refunded"
    paid.append(order_id)
    return "refunded"

client = OpenAIChatCompletionClient(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", base_url="http://localhost:11434/v1", api_key="none")
agent = Agent(client, "You help customers of a lamp shop. Answer with a short sentence.", tools=[refund], default_options={"temperature": 0, "reasoning_effort": "none"})

async def main():
    global CHECK
    for CHECK in (False, True):
        paid.clear()
        session = agent.create_session()
        response = await agent.run("My lamp arrived broken. Please refund order 48213.", session=session)
        request = response.user_input_requests[0]             # what the manager sees
        print("Waiting:", request.function_call.name, request.function_call.arguments, "| paid:", paid)

        saved = json.dumps(session.to_dict())                 # the app keeps the session in its database
        yes = Message(role="user", contents=[request.to_function_approval_response(True)])
        for click in (1, 2):                                  # two clicks, and each one loads the saved session
            response = await agent.run(yes, session=AgentSession.from_dict(json.loads(saved)))
            print(f"Click {click}:", response.text, "| paid:", paid)

asyncio.run(main())
