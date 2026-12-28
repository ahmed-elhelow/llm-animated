# How many tokens does Arabic need, compared with the same text in English?
#   pip install tiktoken
# Data: NTREX-128 (Microsoft), 1,997 news sentences with human translations, CC BY-SA 4.0.
# The script downloads the two text files. They are not stored in this repo.
import statistics
import urllib.request

import tiktoken

BASE = "https://raw.githubusercontent.com/MicrosoftTranslator/NTREX/main/NTREX-128/"

def lines(name):
    return urllib.request.urlopen(BASE + name).read().decode("utf-8").splitlines()

english = lines("newstest2019-src.eng.txt")
arabic = lines("newstest2019-ref.arb.txt")
assert len(english) == len(arabic)
print(len(english), "sentence pairs")

for name in ["o200k_base", "cl100k_base"]:
    enc = tiktoken.get_encoding(name)
    en = [len(enc.encode(t)) for t in english]
    ar = [len(enc.encode(t)) for t in arabic]
    ratio = [a / e for a, e in zip(ar, en)]
    cut = statistics.quantiles(ratio, n=20)          # 5%, 10%, ... 95%
    print(f"{name}: median {statistics.median(ratio):.2f}, "
          f"middle 80% of sentences {cut[1]:.2f} to {cut[17]:.2f}, "
          f"all text together {sum(ar) / sum(en):.2f}, "
          f"Arabic shorter in {sum(r < 1 for r in ratio)}")
