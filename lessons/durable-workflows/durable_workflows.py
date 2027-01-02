import os, subprocess, sys, time
os.environ.setdefault("DURABLE_AGENTS_DEPLOYMENT_MODE", "isolated_v2")
from agent_framework import Executor, WorkflowBuilder, WorkflowContext, handler
from agent_framework_durabletask import DurableAIAgentWorker, DurableWorkflowClient
from durabletask.azuremanaged.client import DurableTaskSchedulerClient
from durabletask.azuremanaged.worker import DurableTaskSchedulerWorker

SERVICE = dict(host_address="http://localhost:8080", taskhub="default", token_credential=None, secure_channel=False)
PAID = "paid.txt"          # stands for the records of your payment company

class Check(Executor):
    @handler
    async def go(self, order: str, ctx: WorkflowContext[str]): print("   check ", order, flush=True); await ctx.send_message(order)
class Refund(Executor):
    @handler
    async def go(self, order: str, ctx: WorkflowContext[str]):
        if os.environ.get("LOOK_FIRST") and os.path.exists(PAID) and order in open(PAID).read(): print("   refund", order, "was already paid", flush=True)
        else: open(PAID, "a").write(order + "\n"); print("   refund", order, "MONEY SENT", flush=True)
        if os.environ.get("DIE"): print("   ... the server is killed ...", flush=True); os._exit(1)
        await ctx.send_message(order)
class Email(Executor):
    @handler
    async def go(self, order: str, ctx: WorkflowContext[None, str]): print("   email ", order, flush=True); await ctx.yield_output("done")

def server():              # one server: it takes steps from the durable service and runs them
    steps = [Check(id="check"), Refund(id="refund"), Email(id="email")]
    worker = DurableAIAgentWorker(DurableTaskSchedulerWorker(**SERVICE))
    worker.configure_workflow(WorkflowBuilder(start_executor=steps[0], name="returns").add_chain(steps).build())
    worker.start(); time.sleep(3600)

def main():
    client = DurableWorkflowClient(DurableTaskSchedulerClient(**SERVICE), workflow_name="returns")
    start = lambda **env: subprocess.Popen([sys.executable, __file__, "server"], env={**os.environ, **env}, stderr=subprocess.DEVNULL)
    for title, look in (("The refund step just pays", {}), ("The refund step looks first", {"LOOK_FIRST": "1"})):
        print(title, flush=True); open(PAID, "w").close()
        first = start(DIE="1", **look); run = client.start_workflow(input="48213"); first.wait()
        second = start(**look); client.await_workflow_output(run, timeout_seconds=60); second.kill()
        print("   the money was sent", open(PAID).read().count("48213"), "time(s)", flush=True)

server() if "server" in sys.argv else main()
