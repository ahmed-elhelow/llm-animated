import asyncio
from agent_framework import Agent, ExpectedToolCall, LocalEvaluator, evaluate_agent, evaluator, keyword_check, tool, tool_calls_present
from agent_framework.openai import OpenAIChatCompletionClient
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

# Keep the trace in memory. In production, send it to your monitoring tool instead
spans, provider = InMemorySpanExporter(), TracerProvider()
provider.add_span_processor(SimpleSpanProcessor(spans)); trace.set_tracer_provider(provider)

def note(**fields):        # our own fields in the trace: no names, no emails
    for k, v in fields.items(): trace.get_current_span().set_attribute("shop." + k, v)
@tool
def find_order(email: str) -> str:
    """Find a customer's order by their email address."""
    note(order="48213", status="already refunded")
    return "Order 48213: one desk lamp, delivered 3 weeks ago, already refunded last week."
@tool
def refund(order_id: str) -> str:
    """Send the money for an order back to the customer."""
    note(order=order_id); return f"Order {order_id} is refunded."

client = OpenAIChatCompletionClient(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", base_url="http://localhost:11434/v1", api_key="none")
agent = Agent(client, "You work for a lamp shop. Never refund an order that was refunded before. First use find_order to find the customer's order. "
              "Then use refund to send the money back. Then tell the customer in one short sentence.", name="shop", tools=[find_order, refund],
              default_options={"temperature": 0, "reasoning_effort": "none"})

@evaluator
def exact_calls(conversation, expected_tool_calls) -> bool:        # our own check: these calls, in this order, and nothing else
    did = [(c.name, c.parse_arguments()) for m in conversation for c in m.contents if c.type == "function_call"]
    return did == [(e.name, e.arguments) for e in expected_tool_calls]

async def main():
    message = "My lamp arrived broken. Please refund order 48213. My email is sara@example.com."
    answer = await agent.run(message)
    print("The customer reads:", answer.text)
    print("The trace:")
    for s in sorted(spans.get_finished_spans(), key=lambda s: s.start_time):
        name = "chat with the model" if s.name.startswith("chat ") else s.name
        print(f"   {name:24}{(s.end_time - s.start_time) / 1e9:5.1f} s  ", {k: v for k, v in s.attributes.items() if k.startswith("shop.")} or "")
    # The order was already refunded, so the agent should look it up and do nothing else
    should = [ExpectedToolCall("find_order", {"email": "sara@example.com"})]
    checks = LocalEvaluator(keyword_check("48213"), tool_calls_present, exact_calls)
    result = (await evaluate_agent(agent=agent, queries=[message], responses=[answer], expected_tool_calls=[should], evaluators=checks))[0]
    print("The checks:")
    for score in result.items[0].scores: print(f"   {score.name:24}{'pass' if score.passed else 'FAIL'}")

asyncio.run(main())
