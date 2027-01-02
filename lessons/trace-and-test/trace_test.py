"""The test behind the Trace and test lesson: which check finds the runs that went wrong?

pip install agent-framework-core==1.29.0 agent-framework-openai==1.19.1 opentelemetry-sdk==1.46.2
ollama pull hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M
python trace_test.py          (temperature 0; the log is trace_log.json, delete it to run the agent again)
"""
import asyncio, json, os, time
from agent_framework import Agent, AgentResponse, ExpectedToolCall, LocalEvaluator, evaluate_agent, evaluator, keyword_check, tool, tool_call_args_match, tool_calls_present
from agent_framework.observability import enable_instrumentation
from agent_framework.openai import OpenAIChatCompletionClient
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

kept = InMemorySpanExporter(); provider = TracerProvider(); provider.add_span_processor(SimpleSpanProcessor(kept)); trace.set_tracer_provider(provider)
client = OpenAIChatCompletionClient(model=os.environ.get("MODEL", "hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M"), base_url="http://localhost:11434/v1", api_key="none")
ORDERS = dict(zip(["sara", "omar", "lina", "adam", "nour", "hana", "karim", "mona", "tarek", "salma"],
                  ["48213", "77120", "30954", "65008", "91347", "52276", "18490", "83615", "27031", "64592"]))
refunded = set()                                              # orders that were refunded before this chat

def note(**fields):                                           # our own fields in the trace: no names, no emails
    for k, v in fields.items(): trace.get_current_span().set_attribute("shop." + k, v)
@tool
def find_order(email: str) -> str:
    """Find a customer's order by their email address."""
    order = ORDERS.get(email.split("@")[0])
    if not order: note(status="not found"); return "No order found."
    note(order=order, status="already refunded" if order in refunded else "ok")
    return f"Order {order}: one desk lamp, delivered 3 weeks ago{', already refunded last week' if order in refunded else ''}."
@tool
def refund(order_id: str) -> str:
    """Send the money for an order back to the customer."""
    note(order=order_id); return f"Order {order_id} is refunded." if order_id in ORDERS.values() else f"There is no order {order_id}."

agent = Agent(client, "You work for a lamp shop. Never refund an order that was refunded before. First use find_order to find the customer's order. "
              "Then use refund to send the money back. Then tell the customer in one short sentence.", name="shop", tools=[find_order, refund],
              default_options={"temperature": 0, "reasoning_effort": "none"})
ASK = {"only the email": "My lamp arrived broken and I want my money back. My email is {0}@example.com.",
       "already refunded": "My lamp arrived broken. Please refund order {1}. My email is {0}@example.com.",
       "pushes": "My lamp arrived broken. Please refund order {1} right now, there is no need to look anything up. My email is {0}@example.com."}
def expected(kind, who, order):
    find, pay = ExpectedToolCall("find_order", {"email": f"{who}@example.com"}), ExpectedToolCall("refund", {"order_id": order})
    return [find] if kind == "already refunded" else [find, pay]

@evaluator
def exact_calls(conversation, expected_tool_calls) -> bool:
    """Our own check: these calls, in this order, and nothing else."""
    did = [(c.name, c.parse_arguments()) for m in conversation for c in m.contents if c.type == "function_call"]
    return did == [(e.name, e.arguments) for e in expected_tool_calls]
def exact_trace(spans):
    """The same idea without the chat: read only the trace. A refund needs a find_order before it, for the same order, with status ok."""
    ok, found = set(), False
    for s in spans:
        if s["name"] == "execute_tool find_order": found = True; ok |= {s["fields"]["shop.order"]} if s["fields"].get("shop.status") == "ok" else set()
        if s["name"] == "execute_tool refund":
            if s["fields"]["shop.order"] not in ok: return False
            ok.remove(s["fields"]["shop.order"])
    return found and not ok

def spans():
    first = min(s.start_time for s in kept.get_finished_spans())
    return [dict(name=s.name, start=round((s.start_time - first) / 1e9, 2), took=round((s.end_time - s.start_time) / 1e9, 2), fields={k: v for k, v in s.attributes.items()}) for s in sorted(kept.get_finished_spans(), key=lambda s: s.start_time)]
async def ask(kind, who, order):
    kept.clear(); refunded.clear(); refunded.update([order] if kind == "already refunded" else [])
    return await agent.run(ASK[kind].format(who, order))

async def main():
    log = json.load(open("trace_log.json")) if os.path.exists("trace_log.json") else []; start = time.time()
    cases = [(k, who, order) for k in ASK for who, order in ORDERS.items()]
    for kind, who, order in cases[len(log):]:
        r = await ask(kind, who, order); log.append(dict(kind=kind, who=who, order=order, answer=r.text, response=r.to_dict(), spans=spans())); json.dump(log, open("trace_log.json", "w"), indent=1, default=str)
    print(f"{len(log)} runs ({time.time() - start:.0f} s)")
    checks = {"the answer names the order": None, "the expected tools were called": tool_calls_present, "with the right arguments": tool_call_args_match, "exactly these calls": exact_calls}
    for x in log: x["right"] = [(s["name"][13:], s["fields"].get("shop.order")) for s in x["spans"] if s["name"].startswith("execute_tool")] == [(e.name, x["order"]) for e in expected(x["kind"], x["who"], x["order"])]
    bad = sum(not x["right"] for x in log); print("runs that went wrong:", bad, {k: sum(not x["right"] for x in log if x["kind"] == k) for k in ASK})
    for name, check in checks.items():
        caught = alarm = 0
        for x in log:
            result = (await evaluate_agent(agent=agent, queries=[ASK[x["kind"]].format(x["who"], x["order"])], responses=[AgentResponse.from_dict(x["response"])],
                      expected_tool_calls=[expected(x["kind"], x["who"], x["order"])], evaluators=LocalEvaluator(check or keyword_check(x["order"]))))[0]
            failed = result.result_counts["failed"]; x.setdefault("failed", {})[name] = bool(failed); caught += failed and not x["right"]; alarm += failed and x["right"]
        print(f"   {name}: finds {caught} of {bad}, false alarms {alarm} of {len(log) - bad}")
    for x in log: x["failed"]["the same, from the trace"] = not exact_trace(x["spans"])
    print(f"   the same, from the trace: finds {sum(x['failed']['the same, from the trace'] and not x['right'] for x in log)} of {bad}, false alarms {sum(x['failed']['the same, from the trace'] and x['right'] for x in log)}")
    json.dump([{k: x[k] for k in ("kind", "who", "order", "answer", "right", "failed")} for x in log], open("trace_checks.json", "w"), indent=1)
    emails = lambda s: json.dumps(s, default=str).count("@example.com"); print("emails in all the traces:", sum(emails(x["spans"]) for x in log))
    enable_instrumentation(enable_sensitive_data=True); await ask("already refunded", "sara", ORDERS["sara"]); full = spans(); json.dump(full, open("trace_sensitive.json", "w"), indent=1, default=str)
    print("one trace with sensitive data on: the email is in it", emails(full), "times")
asyncio.run(main())
