# No packages needed. The numbers here are made by hand, to keep the idea small.
# A real model learns its own numbers, and uses many more of them.
import math

def softmax(scores):
    weights = [math.exp(s) for s in scores]
    return [w / sum(weights) for w in weights]

NAMES = {"Omar", "Sara"}
question = [4, -4]          # "to" looks for a name (+4), but not a repeated one (-4)

for giver in ["Omar", "Sara"]:
    words = f"When Omar and Sara went to the shop {giver} gave a lamp".split()

    # Each word offers a label: [is it a name?, does it appear twice?]
    labels = [[w in NAMES, words.count(w) > 1] for w in words]

    # Score = how well the label answers the question. Then turn scores into weights.
    scores = [sum(q * k for q, k in zip(question, label)) for label in labels]
    weights = softmax(scores)

    print("... shop", giver, "gave a lamp to")
    for word, weight in zip(words, weights):
        print(f"  {word:5} {weight:4.0%} " + "#" * round(weight * 30))
