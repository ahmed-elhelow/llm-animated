# pip install tiktoken
import tiktoken

enc = tiktoken.get_encoding("o200k_base")

instructions = "You are a support assistant for a lamp shop. Answer in one short sentence."
chat = [
    "Hi, my order number is 48213. The lamp arrived broken.",
    "I'm sorry about that. I can send a new one or refund you. Which do you prefer?",
    "A new one, please. How long will it take?",
    "It takes three working days. Should I send it to the same address?",
    "Yes, the same address. Can it come in the morning?",
    "Yes, I can ask for a morning delivery, between 9 and 12.",
    "Great. Do I have to return the broken lamp?",
    "No, you can recycle it. You don't need to send it back.",
    "Thanks. What was my order number?",
]

def count(text):
    return len(enc.encode(text))

total = 0
for i in range(0, len(chat), 2):              # customer messages are at 0, 2, 4 ...
    sent = [instructions] + chat[:i + 1]      # everything so far goes in again
    tokens = sum(count(t) for t in sent)
    total += tokens
    print(f"call {i // 2 + 1}: new message {count(chat[i])}, model reads {tokens}, total read {total}")
