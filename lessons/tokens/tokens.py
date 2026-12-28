# pip install tiktoken
# The first run downloads the vocabulary file, so it needs an internet connection.
import tiktoken

enc = tiktoken.get_encoding("o200k_base")   # the tokenizer tiktoken lists for GPT-4o and GPT-5

texts = [
    "overbooked",
    "I was charged twice for my order. Please send me a refund.",
    "تم خصم المبلغ مرتين على طلبي. من فضلك أعد لي المبلغ.",
]

for text in texts:
    ids = enc.encode(text)
    pieces = [enc.decode([i]) for i in ids]
    print(len(ids), "tokens")
    print(pieces)
    print(ids, "\n")
