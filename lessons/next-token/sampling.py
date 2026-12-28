# No packages needed.
import math
import random

# The model's real scores for the six most likely tokens after
# "The customer wants a refund because the"
scores = {" product": 19.96, " item": 19.76, " customer": 19.44,
          " seller": 19.37, " original": 19.33, " company": 18.93}

def to_probabilities(scores, temperature):
    weights = {t: math.exp(s / temperature) for t, s in scores.items()}
    total = sum(weights.values())
    return {t: w / total for t, w in weights.items()}

random.seed(1)
for temperature in [0.1, 0.7, 1.5]:
    p = to_probabilities(scores, temperature)
    picks = random.choices(list(p), weights=list(p.values()), k=8)
    print("temperature", temperature)
    print("  chances:", {t: f"{v:.0%}" for t, v in p.items()})
    print("  8 picks:", picks)
