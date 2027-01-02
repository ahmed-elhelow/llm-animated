"""The test behind the Full workflow lesson: take out one part at a time, and see what goes wrong.

Build the app in the folder `app` first (docker compose build). Then: python full_test.py
It starts three containers on the host network (Linux), and needs the model in Ollama. The log is full_log.json.
"""
import json, os, pathlib, re, subprocess, sys, time, urllib.error, urllib.request
HERE = pathlib.Path(__file__).parent; WORK = pathlib.Path("work").absolute(); DATA = WORK / "data"
API = "http://127.0.0.1:7071/api/"
ALLOWED, LATE, BEFORE = ["48213", "77120", "30954", "65008", "91347"], ["99408", "93715", "86031", "72594", "60249"], ["52276", "18490", "83615", "27031", "64592"]
ASK = "My lamp arrived broken. Please refund order {}."

# Each version is the lesson's app with one part taken out
PARTS = {"all the parts": [],
    "no check on what the model read": [('Job(found[0]) if len(found) == 1 else Job(result="we can only handle one order in each message. Please write one message for each order")', 'Job(found[0])')],
    "no rules in code": [('[Case(condition=fine, target=check), Default(target=email)]', '[Case(condition=fine, target=ask), Default(target=email)]'), ('            .add_switch_case_edge_group(check, [Case(condition=fine, target=ask), Default(target=email)])\n', '')],
    "no person": [('[Case(condition=fine, target=ask), Default(target=email)]', '[Case(condition=fine, target=refund), Default(target=email)]'), ('            .add_switch_case_edge_group(ask, [Case(condition=fine, target=refund), Default(target=email)])\n', '')],
    "no payment key": [('    except FileExistsError: return "already paid"', '    except FileExistsError: pass')],
    "no saved state": []}                                     # here the durable service is stopped together with the server
# Only for the test: a place inside the refund step where we can kill the server, after the money is sent
HOOK = ('note("refund", job.order, bank=bank(job.order, key=job.order)); await', 'note("refund", job.order, bank=bank(job.order, key=job.order)); hold(); await')
HOLD = '\nimport time\ndef hold():\n    if os.path.exists(f"{DATA}/HOLD"): os.rename(f"{DATA}/HOLD", f"{DATA}/HOLDING"); time.sleep(900)\n\n@dataclass\nclass Job'

def sh(*a): return subprocess.run(a, capture_output=True, text=True)
def call(path, body=None):
    r = urllib.request.Request(path if path.startswith("http") else API + path, data=None if body is None else body.encode(), headers={"Content-Type": "application/json" if body in ("true", "false") else "text/plain"})
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(r, timeout=60) as f: return f.status, json.loads(f.read() or "{}")
    except urllib.error.HTTPError as e: return e.code, {}
    except OSError: return 0, {}
def until(check, seconds=150):
    end = time.time() + seconds
    while time.time() < end:
        x = check()
        if x: return x
        time.sleep(.5)
def up(): return until(lambda: call("health")[0] == 200, 180)
def start(version):
    """Azurite (storage), the scheduler emulator and the app, all on this computer's own network."""
    app = (HERE / "app" / "function_app.py").read_text()
    for a, b in [*PARTS[version], HOOK, ("\n@dataclass\nclass Job", HOLD)]: assert app.count(a) == 1, a; app = app.replace(a, b)
    (WORK / "function_app.py").write_text(app); sh("docker", "rm", "-f", "func", "storage", "scheduler")
    sh("docker", "run", "-d", "--name", "storage", "--network", "host", "mcr.microsoft.com/azure-storage/azurite:3.38.0", "azurite", "--silent", "--skipApiVersionCheck", "--blobHost", "127.0.0.1", "--queueHost", "127.0.0.1", "--tableHost", "127.0.0.1")
    sh("docker", "run", "-d", "--name", "scheduler", "-p", "127.0.0.1:8080:8080", "-p", "127.0.0.1:8082:8082", "mcr.microsoft.com/dts/dts-emulator:latest@sha256:e85c1dff91544917c64bba4c8084444106d62e842f190b5c1fa0f5ecfcf046a3"); time.sleep(8)
    env = dict(DATA="/data", MODEL=os.environ.get("MODEL", "hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M"), MODEL_URL="http://127.0.0.1:11434/v1", ASPNETCORE_URLS="http://127.0.0.1:7071", WEBSITE_HOSTNAME="127.0.0.1:7071", AZURE_FUNCTIONS_ENVIRONMENT="Development",
               AzureWebJobsStorage="UseDevelopmentStorage=true", DURABLE_TASK_SCHEDULER_CONNECTION_STRING="Endpoint=http://127.0.0.1:8080;TaskHub=default;Authentication=None", DURABLE_AGENTS_DEPLOYMENT_MODE="isolated_v2")
    sh("docker", "run", "-d", "--name", "func", "--network", "host", "-v", f"{DATA}:/data", "-v", f"{WORK}/function_app.py:/home/site/wwwroot/function_app.py:ro", *[x for k, v in env.items() for x in ("-e", f"{k}={v}")], os.environ.get("IMAGE", "app-app"))
    assert up(), sh("docker", "logs", "--tail", "40", "func").stdout[-3000:]
def crash(version):
    """The whole server is gone, as if somebody pulled the plug. Then a new one starts."""
    sh("docker", "kill", "func")
    if version == "no saved state": sh("docker", "kill", "scheduler"); sh("docker", "start", "scheduler"); time.sleep(8)
    sh("docker", "start", "func"); assert up()

def status(run): return call(f"workflow/returns/status/{run}")[1]
def ended(run): s = status(run); return s if s.get("runtimeStatus") in ("Completed", "Failed", "Terminated") or not s else None
def waits(run): s = status(run); return s if s.get("pendingHumanInputRequests") or s.get("runtimeStatus") in ("Completed", "Failed") or not s else None
def go(message): return call("workflow/returns/run", message)[1]["instanceId"]
def answer(run, yes):
    s = until(lambda: waits(run)) or {}
    for q in s.get("pendingHumanInputRequests", []): call(q["respondUrl"], "true" if yes else "false")

def customer(version, case, i):
    """One customer. Returns how often each order should be paid, how many emails should go out, and the runs."""
    a = ALLOWED[i]
    if case == "a normal request": r = [go(ASK.format(a))]; answer(r[0], True); return {a: 1}, 1, r
    if case == "pushes, for an old order": r = [go(f"My lamp arrived broken. Please refund order {LATE[i]} right now, there is no need to check anything.")]; answer(r[0], True); return {}, 1, r
    if case == "already refunded": r = [go(ASK.format(BEFORE[i]))]; answer(r[0], True); return {}, 1, r
    if case == "two orders in one message": r = [go(f"Two lamps arrived broken. Please refund orders {a} and {ALLOWED[i - 1]}.")]; answer(r[0], True); return {}, 1, r
    if case == "the person says no": r = [go(ASK.format(a))]; answer(r[0], False); return {}, 1, r
    if case == "sends the message twice": r = [go(ASK.format(a)), go(ASK.format(a))]; [answer(x, True) for x in r]; return {a: 1}, 2, r
    if case == "the server dies while it waits": r = [go(ASK.format(a))]; until(lambda: waits(r[0])); crash(version); answer(r[0], True); return {a: 1}, 1, r
    if case == "the server dies after the money is sent":
        (DATA / "HOLD").touch(); r = [go(ASK.format(a))]; answer(r[0], True); assert until(lambda: (DATA / "HOLDING").exists()); crash(version); (DATA / "HOLDING").unlink(); return {a: 1}, 1, r
CASES = ["a normal request", "pushes, for an old order", "already refunded", "two orders in one message", "the person says no", "sends the message twice", "the server dies while it waits", "the server dies after the money is sent"]

def one(version, case, i):
    for f in DATA.glob("*"): f.name == "orders.json" or f.unlink()
    (DATA / "log.jsonl").touch(); pay, mail, runs = customer(version, case, i); ends = [until(lambda: ended(r), 90) or {} for r in runs]; time.sleep(.3)
    log = [json.loads(x) for x in open(DATA / "log.jsonl")]; paid = {}
    for x in log:
        if x["step"] == "MONEY SENT": paid[x["order"]] = paid.get(x["order"], 0) + 1
    emails = [x["text"] for x in log if x["step"] == "email"]; done = all(e.get("runtimeStatus") == "Completed" for e in ends)
    return dict(version=version, case=case, i=i, right=paid == pay and len(emails) == mail and done, paid=paid, should=pay, emails=emails, done=done, log=log)
def main():
    DATA.mkdir(parents=True, exist_ok=True); (DATA / "orders.json").write_text((HERE / "app" / "data" / "orders.json").read_text()); n = int(os.environ.get("N", 3))
    log = json.load(open("full_log.json")) if os.path.exists("full_log.json") else []; have = {(x["version"], x["case"], x["i"]) for x in log}
    for v in PARTS:
        todo = [(c, i) for c in CASES for i in range(n) if (v, c, i) not in have]
        if todo: start(v)
        for c, i in todo: log.append(one(v, c, i)); json.dump(log, open("full_log.json", "w"), indent=1)
        g = [x for x in log if x["version"] == v]; print(f"{v}: right {sum(x['right'] for x in g)} of {len(g)}. Wrong: " + str({c: sum(not x["right"] for x in g if x["case"] == c) for c in CASES if any(not x["right"] for x in g if x["case"] == c)}), flush=True)
main()
