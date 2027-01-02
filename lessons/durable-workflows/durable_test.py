"""The test behind the Durable workflows lesson: the server is killed halfway. Is the work finished, and finished once?

pip install agent-framework-core==1.29.0 agent-framework-openai==1.19.1 agent-framework-durabletask==1.0.0 durabletask.azuremanaged==1.14.0
docker run -d -p 8080:8080 -p 8082:8082 mcr.microsoft.com/dts/dts-emulator:latest
ollama pull hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M
python durable_test.py          (the log is durable_log.json, delete it to start again)
"""
import asyncio, json, os, re, subprocess, sys, time
os.environ.setdefault("DURABLE_AGENTS_DEPLOYMENT_MODE", "isolated_v2")
from agent_framework import Agent, Executor, FileCheckpointStorage, WorkflowBuilder, WorkflowContext, handler
from agent_framework.openai import OpenAIChatCompletionClient

ORDERS = ["48213", "77120", "30954", "65008", "91347", "52276", "18490", "83615", "27031", "64592"]
POINTS = {"before the refund": "before refund", "inside the refund": "after money", "before the email": "before email"}
VERSIONS = {"start again": "the new server runs the message again from the first step",
            "checkpoints": "the workflow saves its state in a file after every step, and our code starts it again from there",
            "durable": "the durable service keeps the state, and gives the rest to the new server",
            "durable, and the refund checks": "the same, and the refund step looks first if this order was paid"}

def note(step): open("steps.txt", "a").write(step + "\n")       # what really happened, also after a crash
def die(point):
    if os.environ.get("DIE") == point: note("KILLED"); os._exit(1)

class Read(Executor):
    @handler
    async def go(self, message: str, ctx: WorkflowContext[str]):
        client = OpenAIChatCompletionClient(model=os.environ.get("MODEL", "hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M"), base_url="http://localhost:11434/v1", api_key="none")
        r = await Agent(client, 'Find the order number in the message. Reply only with JSON: {"order": "..."}.', default_options={"temperature": 0, "reasoning_effort": "none"}).run(message)
        note("read"); await ctx.send_message(re.search(r"\d{5}", r.text)[0])
class Check(Executor):
    @handler
    async def go(self, order: str, ctx: WorkflowContext[str]): note("check"); await ctx.send_message(order)
class Refund(Executor):
    @handler
    async def go(self, order: str, ctx: WorkflowContext[str]):
        die("before refund")
        if os.environ.get("LOOK_FIRST") and f"money {order}" in open("steps.txt").read().splitlines(): note("already paid")
        else: note(f"money {order}")                            # here the money leaves
        die("after money"); await ctx.send_message(order)
class Email(Executor):
    @handler
    async def go(self, order: str, ctx: WorkflowContext[None, str]): die("before email"); note(f"email {order}"); await ctx.yield_output(f"done {order}")

def build(storage=None):
    steps = [Read(id="read"), Check(id="check"), Refund(id="refund"), Email(id="email")]
    return WorkflowBuilder(start_executor=steps[0], name="returns", checkpoint_storage=storage).add_chain(steps).build()
def service(): return dict(host_address="http://localhost:8080", taskhub="default", token_credential=None, secure_channel=False)

# One server process. It ends when the work is done, or when it is killed
async def plain(message): print((await build().run(message)).get_outputs())
async def checkpoints(message):
    store = FileCheckpointStorage("checkpoints"); last = await store.get_latest(workflow_name="returns"); flow = build(store)
    print((await (flow.run(checkpoint_id=last.checkpoint_id) if last else flow.run(message))).get_outputs())
def durable():
    from agent_framework_durabletask import DurableAIAgentWorker
    from durabletask.azuremanaged.worker import DurableTaskSchedulerWorker
    worker = DurableAIAgentWorker(DurableTaskSchedulerWorker(**service())); worker.configure_workflow(build()); worker.start(); note("ready"); time.sleep(3600)

def server(kind, message="", **env): return subprocess.Popen([sys.executable, __file__, kind, message], env={**os.environ, **env}, stdout=subprocess.DEVNULL, stderr=open("errors.txt", "a"))
def one(version, point, order):
    message = f"My lamp arrived broken. Please refund order {order}."
    open("steps.txt", "w").close(); subprocess.run(["rm", "-rf", "checkpoints"])
    if version.startswith("durable"):
        from agent_framework_durabletask import DurableWorkflowClient
        from durabletask.azuremanaged.client import DurableTaskSchedulerClient
        look = {"LOOK_FIRST": "1"} if "checks" in version else {}; client = DurableWorkflowClient(DurableTaskSchedulerClient(**service()), workflow_name="returns")
        first = server("durable", DIE=POINTS[point], **look); run = client.start_workflow(input=message); first.wait(120)
        killed = time.time(); second = server("durable", **look)
        try: done = client.await_workflow_output(run, timeout_seconds=120) == [f"done {order}"]
        except Exception as e: done = False; print(repr(e)[:200])
        second.kill(); second.wait()
    else:
        kind = "plain" if version == "start again" else "checkpoints"
        server(kind, message, DIE=POINTS[point]).wait(120); killed = time.time(); done = server(kind, message).wait(120) == 0
    steps = [s for s in open("steps.txt").read().splitlines() if s != "ready"]
    money, mail = steps.count(f"money {order}"), steps.count(f"email {order}")
    return dict(version=version, point=point, order=order, steps=steps, done=done, paid=money, emails=mail, right=done and money == 1 and mail == 1, seconds=round(time.time() - killed, 1))

def main():
    log = json.load(open("durable_log.json")) if os.path.exists("durable_log.json") else []
    for v, p, o in [(v, p, o) for v in VERSIONS for p in POINTS for o in ORDERS][len(log):]:
        log.append(one(v, p, o)); json.dump(log, open("durable_log.json", "w"), indent=1)
    for v in VERSIONS:
        g = [x for x in log if x["version"] == v]; print(f"{v}: right {sum(x['right'] for x in g)} of {len(g)}, finished {sum(x['done'] for x in g)}, paid twice {sum(x['paid'] > 1 for x in g)}, asked the model {sum(x['steps'].count('read') for x in g)} times")
        for p in POINTS: h = [x for x in g if x["point"] == p]; print(f"   killed {p}: right {sum(x['right'] for x in h)} of {len(h)}, for example {h[0]['steps']}, {max(x['seconds'] for x in h)} s at most")

if len(sys.argv) < 2: main()
elif sys.argv[1] == "durable": durable()
else: asyncio.run({"plain": plain, "checkpoints": checkpoints}[sys.argv[1]](sys.argv[2]))
