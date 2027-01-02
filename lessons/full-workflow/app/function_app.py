import json, os, re
from dataclasses import dataclass
import azure.functions as func
from agent_framework import Agent, Case, Default, Executor, WorkflowBuilder, WorkflowContext, handler, response_handler
from agent_framework.openai import OpenAIChatCompletionClient
from agent_framework_azurefunctions import AgentFunctionApp

DATA = os.environ["DATA"]                             # a folder that stands for the shop's own systems
ORDERS = json.load(open(f"{DATA}/orders.json"))       # for each order: days since it was delivered, and if it was refunded before
client = OpenAIChatCompletionClient(model=os.environ["MODEL"], base_url=os.environ["MODEL_URL"], api_key="none")
def agent(instructions): return Agent(client, instructions, default_options={"temperature": 0, "reasoning_effort": "none"})
def note(step, order, **more): open(f"{DATA}/log.jsonl", "a").write(json.dumps(dict(step=step, order=order, **more)) + "\n")

def bank(order, key):                                 # the payment company: it pays once for each key
    try: open(f"{DATA}/paid-{key}", "x").close()
    except FileExistsError: return "already paid"
    note("MONEY SENT", order); return "paid"

@dataclass
class Job: order: str = ""; result: str = ""

class Read(Executor):                                 # 1. the model reads, and code checks what it found
    @handler
    async def go(self, message: str, ctx: WorkflowContext[Job]):
        r = await agent('Find every order number in the message. Reply only with JSON: {"orders": ["..."]}.').run(message)
        found = [n for n in dict.fromkeys(re.findall(r"\d{5}", r.text)) if n in message]
        job = Job(found[0]) if len(found) == 1 else Job(result="we can only handle one order in each message. Please write one message for each order")
        note("read", ", ".join(found)); await ctx.send_message(job)
class Check(Executor):                                # 2. the rules are code
    @handler
    async def go(self, job: Job, ctx: WorkflowContext[Job]):
        o = ORDERS.get(job.order)
        job.result = "we don't know this order" if not o else "it was refunded before" if o["refunded"] else f"it was delivered {o['days']} days ago, and the limit is 45 days" if o["days"] > 45 else ""
        note("check", job.order, result=job.result or "allowed"); await ctx.send_message(job)
class Ask(Executor):                                  # 3. a person says yes or no, in a minute or in a week
    @handler
    async def go(self, job: Job, ctx: WorkflowContext[Job]): note("ask a person", job.order); await ctx.request_info({"refund order": job.order}, bool)
    @response_handler
    async def answer(self, asked: dict, yes: bool, ctx: WorkflowContext[Job]):
        job = Job(asked["refund order"], "" if yes else "our team looked at it and said no")
        note("the person said " + ("yes" if yes else "no"), job.order); await ctx.send_message(job)
class Refund(Executor):                               # 4. the order number is the key, so a repeated step can't pay twice
    @handler
    async def go(self, job: Job, ctx: WorkflowContext[Job]): note("refund", job.order, bank=bank(job.order, key=job.order)); await ctx.send_message(job)
class Email(Executor):                                # 5. the model writes, from a fact that the code gives it
    @handler
    async def go(self, job: Job, ctx: WorkflowContext[None, str]):
        fact = f"Nothing was refunded{' for order ' + job.order if job.order else ''}, because {job.result}." if job.result else f"We refunded order {job.order}. The money was sent."
        r = await agent("You write emails for a lamp shop. Write one short, friendly sentence to the customer with this fact. Add nothing else.").run(fact)
        note("email", job.order, text=r.text); await ctx.yield_output(r.text)

read, check, ask, refund, email = Read(id="read"), Check(id="check"), Ask(id="ask"), Refund(id="refund"), Email(id="email")
def fine(job): return not job.result
workflow = (WorkflowBuilder(start_executor=read, name="returns")
            .add_switch_case_edge_group(read, [Case(condition=fine, target=check), Default(target=email)])
            .add_switch_case_edge_group(check, [Case(condition=fine, target=ask), Default(target=email)])
            .add_switch_case_edge_group(ask, [Case(condition=fine, target=refund), Default(target=email)])
            .add_edge(refund, email).build())

app = AgentFunctionApp(workflow=workflow, http_auth_level=func.AuthLevel.ANONYMOUS)      # on your computer only. Online, use FUNCTION or your own sign-in
