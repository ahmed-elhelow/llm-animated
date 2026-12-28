"""What a vector search returns when you add a filter, on Postgres with pgvector.

    docker run --rm -d -p 5433:5432 -e POSTGRES_PASSWORD=test pgvector/pgvector:0.8.7-pg17
    pip install numpy fastembed "psycopg[binary]"
    python filter_test.py "host=localhost port=5433 user=postgres password=test"

Run it again with another pgvector image to compare versions. The first run makes the embeddings,
which takes a while without a GPU, and saves them in vectors.npz.
Data: SQuAD 2.0 by Stanford (CC BY-SA 4.0), downloaded from GitHub and cut into sentences.
"""
import json, os, random, re, sys, time, urllib.request
import numpy as np
import psycopg

URL = "https://raw.githubusercontent.com/rajpurkar/SQuAD-explorer/master/dataset/train-v2.0.json"
WANT = 10

def prepare():
    from fastembed import TextEmbedding
    sentences, article, questions = {}, [], []
    for number, a in enumerate(json.load(urllib.request.urlopen(URL))["data"]):
        for p in a["paragraphs"]:
            for s in re.split(r"(?<=[.!?])\s+(?=[A-Z\"'(])", p["context"]):
                s = s.strip()
                if 40 <= len(s) <= 400 and s not in sentences:
                    sentences[s] = True
                    article.append(number)
            questions += [(q["question"].strip(), number) for q in p["qas"] if not q["is_impossible"]]
    random.seed(9)
    questions = random.sample(questions, 300)
    model = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
    embed = lambda texts: np.array(list(model.embed(texts, batch_size=128)), dtype=np.float32)
    np.savez("vectors.npz", V=embed(list(sentences)), A=np.array(article),
             Q=embed([q for q, _ in questions]), QA=np.array([n for _, n in questions]))

if not os.path.exists("vectors.npz"):
    prepare()
data = np.load("vectors.npz")
V, article, Q, question_article = data["V"], data["A"], data["Q"], data["QA"]
text = lambda v: "[" + ",".join(f"{x:.6f}" for x in v) + "]"

# g2, g10 ... are random groups, so "g10 = 0" keeps about 1 row in 10
rng = np.random.default_rng(4)
groups = {f"g{n}": rng.integers(0, n, len(V)) for n in (2, 10, 100, 1000)}
groups["article"] = article

db = psycopg.connect(sys.argv[1], autocommit=True)
db.execute("CREATE EXTENSION IF NOT EXISTS vector")
version = db.execute("SELECT extversion FROM pg_extension WHERE extname = 'vector'").fetchone()[0]
db.execute("DROP TABLE IF EXISTS items")
db.execute(f"CREATE TABLE items (id int PRIMARY KEY, {', '.join(g + ' int' for g in groups)}, embedding vector({V.shape[1]}))")
with db.cursor().copy(f"COPY items (id, {', '.join(groups)}, embedding) FROM STDIN") as copy:
    for i, v in enumerate(V):
        copy.write_row([i, *(int(g[i]) for g in groups.values()), text(v)])
db.execute("SET maintenance_work_mem = '1GB'")
start = time.time()
db.execute("CREATE INDEX ON items USING hnsw (embedding vector_cosine_ops)")
db.execute("VACUUM ANALYZE items")
print(f"pgvector {version}, {len(V):,} rows, {len(Q)} questions, index built in {time.time() - start:.0f} s")

def run(label, column, value):
    """value(i) is the group that question i asks for."""
    sql = f"SELECT id FROM items WHERE {column} = %s ORDER BY embedding <=> %s::vector LIMIT {WANT}" if column else \
          f"SELECT id FROM items ORDER BY embedding <=> %s::vector LIMIT {WANT}"
    counts, times, right, possible = [], [], 0, 0
    for i, q in enumerate(Q):
        args = (value(i), text(q)) if column else (text(q),)
        start = time.perf_counter()
        ids = [r[0] for r in db.execute(sql, args, prepare=False)]
        times.append((time.perf_counter() - start) * 1000)
        rows = np.flatnonzero(groups[column] == value(i)) if column else np.arange(len(V))
        best = rows[np.argsort(-(V[rows] @ q))[:WANT]]
        counts.append(len(ids)); right += len(set(ids) & set(best.tolist())); possible += len(best)
    plan = "\n".join(r[0] for r in db.execute("EXPLAIN " + sql, args, prepare=False))
    used = "vector index" if "hnsw" in plan or "items_embedding" in plan else "filter index" if "Bitmap" in plan or "Index Scan" in plan else "no index"
    print(f"   {label:32} {np.mean(counts):5.1f} results   empty {np.mean(np.array(counts) == 0):4.0%}   short {np.mean(np.array(counts) < WANT):4.0%}"
          f"   true top {WANT} found {right / possible:4.0%}   {np.median(times):6.1f} ms   {used}", flush=True)

def every_filter():
    run("no filter", None, None)
    for n in (2, 10, 100, 1000):
        run(f"random filter, 1 row in {n}", f"g{n}", lambda i: 0)
    run("the question's own article", "article", lambda i: int(question_article[i]))
    run("some other article", "article", lambda i: int((question_article[i] + 200) % (article.max() + 1)))

print("Only the vector index"); every_filter()
for g in groups:
    db.execute(f"CREATE INDEX ON items ({g})")
db.execute("ANALYZE items")
print("With a B-tree index on each filter column"); every_filter()
