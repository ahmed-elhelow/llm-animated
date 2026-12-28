"""Four things to know before you trust a similarity score.

    pip install fastembed rank_bm25
    python limits_test.py

Data for part 4: NTREX-128 (CC BY-SA 4.0), downloaded from GitHub.
"""
import os, random, re, urllib.request
import numpy as np
from fastembed import TextEmbedding
from fastembed.common.model_description import ModelSource, PoolingType
from rank_bm25 import BM25Okapi

TextEmbedding.add_custom_model("multilingual-e5-small", pooling=PoolingType.MEAN, normalization=True, dim=384,
                               sources=ModelSource(hf="Xenova/multilingual-e5-small"), model_file="onnx/model_quantized.onnx")
english = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", specific_model_path=os.environ.get("MINILM_DIR"))
multi = TextEmbedding("multilingual-e5-small", specific_model_path=os.environ.get("E5_DIR"))
E = lambda texts: np.array(list(english.embed(texts)))
M = lambda texts, kind: np.array(list(multi.embed([f"{kind}: {t}" for t in texts])))     # this model expects a prefix
random.seed(7)

print("1. Opposites")
things = ("card printer account website app elevator camera heater phone router door alarm engine lamp fridge "
          "speaker keyboard scanner pump fan radio clock lock battery oven").split()
forms = [("The {} is working.", "The {} is not working.", "The {} runs without any problems."),
         ("You can cancel the {} order.", "You cannot cancel the {} order.", "It is possible to call off the {} order."),
         ("The {} is included in the price.", "The {} is not included in the price.", "The price covers the {} as well."),
         ("Please turn the {} on.", "Please turn the {} off.", "Please switch on the {}.")]
closer = 0
for form in forms:
    a, opposite, same = (E([f.format(t) for t in things]) for f in form)
    closer += int(((a * opposite).sum(1) > (a * same).sum(1)).sum())
print(f"   the opposite scored higher than the rewording in {closer} of {len(forms) * len(things)}")
a, b = E(["The card is working.", "The card is not working."])
print(f"   The card is working / is not working: {a @ b:.2f}")

print("2. Exact numbers")
numbers = random.sample(range(10000, 100000), 700)
listed, missing = numbers[:500], numbers[500:]
docs = [f"Order {n} was shipped on Monday." for n in listed]
D = E(docs)
S = E([f"Where is order {n}?" for n in listed]) @ D.T
bm = BM25Okapi([re.findall(r"\w+", d.lower()) for d in docs])
by_words = sum(int(bm.get_scores(["where", "is", "order", str(n)]).argmax()) == i for i, n in enumerate(listed))
print(f"   right order found first, out of 500: meaning {(S.argmax(1) == np.arange(500)).sum()}, words {by_words}")
gone = (E([f"Where is order {n}?" for n in missing]) @ D.T).max(1)
print(f"   middle top score: {np.median(S.max(1)):.2f} when the order is in the list, {np.median(gone):.2f} when it is not")

print("3. Scores from two models")
NTREX = "https://raw.githubusercontent.com/MicrosoftTranslator/NTREX/main/NTREX-128/newstest2019-"
read = lambda name: urllib.request.urlopen(NTREX + name).read().decode("utf-8").splitlines()
en, ar = [t.strip() for t in read("src.eng.txt")], [t.strip() for t in read("ref.arb.txt")]
pairs = np.triu_indices(len(en), 1)
v, w = E(en), M(en, "query")
print(f"   middle score of two different news sentences: English model {np.median((v @ v.T)[pairs]):.2f}, multilingual model {np.median((w @ w.T)[pairs]):.2f}")

print(f"4. An Arabic sentence, looking for its English original among {len(en)}")
for label, q, d in (("English model", E(ar), v), ("multilingual model", M(ar, "query"), M(en, "passage"))):
    s = q @ d.T
    order = (s >= np.diag(s)[:, None]).sum(1)
    print(f"   {label:19} first: {(order == 1).sum()} ({(order == 1).mean():.1%})   in the first five: {(order <= 5).sum()} ({(order <= 5).mean():.1%})")
