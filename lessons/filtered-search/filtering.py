import numpy as np

rng = np.random.default_rng(1)
rows = rng.normal(size=(50_000, 64))
rows /= np.linalg.norm(rows, axis=1, keepdims=True)
questions = rows[:200] + rng.normal(scale=0.1, size=(200, 64))
CANDIDATES, WANT = 40, 10

def after(order, keep):                 # take the closest 40, then apply the filter
    return [i for i in order[:CANDIDATES] if keep[i]][:WANT]

def keep_going(order, keep):            # apply the filter while reading, until there are 10
    found, read = [], 0
    for i in order:
        read += 1
        if keep[i]:
            found.append(i)
            if len(found) == WANT:
                break
    return found, read

print("filter keeps   40, then filter      came back empty   rows read to get 10")
for share in (0.5, 0.1, 0.01, 0.001):
    keep = rng.random(len(rows)) < share
    counts, reads = [], []
    for q in questions:
        order = np.argsort(-(rows @ q))
        counts.append(len(after(order, keep)))
        reads.append(keep_going(order, keep)[1])
    empty = np.mean(np.array(counts) == 0)
    print(f"{share:>12.1%}   {np.mean(counts):>5.1f} results    {empty:>12.0%}   {np.median(reads):>19,.0f}")
