import json
from llama_cpp import Llama

model = Llama.from_pretrained("Qwen/Qwen3-4B-GGUF", "Qwen3-4B-Q4_K_M.gguf", n_ctx=4096, verbose=False)

def ask(system, user):
    chat = [{"role": "system", "content": system + "\n/no_think"}, {"role": "user", "content": user}]
    out = model.create_chat_completion(chat, temperature=0, max_tokens=160, repeat_penalty=1.0)
    return out["choices"][0]["message"]["content"].replace("<think>", "").replace("</think>", "").strip()

save = """You keep a card for each customer of a lamp shop. Read the chat and fill in only what the customer says about themselves.
The card has three fields: "address", "bulb" (the bulb type their lamps need) and "light" ("warm" or "cool").
Reply only with JSON, for example {"bulb": "B22"}. Leave out every field the customer did not talk about. If there is nothing for the card, reply {}."""

# The memory: one card for each customer. In a real shop this is a table in a database
cards = {"customer 1042": {"address": "5 Station Road"}}
card = cards["customer 1042"]

# 1. A chat ends. The model writes what to keep, and the code puts it on the card
chat = """Customer: I moved. My new address is 14 Mill Lane.
Shop: Thanks, noted.
Customer: Is the Luna desk lamp in stock?
Shop: Yes, 6 in stock today."""
new = json.loads(ask(save, chat))
said = " ".join(line for line in chat.split("\n") if line.startswith("Customer:"))
new = {k: v for k, v in new.items() if k in ("address", "bulb", "light") and v in said}     # only what the customer wrote
card.update(new)                                                                            # a new value replaces the old one
print("Saved:", new)
print("Card: ", card)

# 2. Weeks later, a new chat. The model remembers nothing, so the code adds the card to the prompt
question = "Please send the bulbs to my home. Which address will you use?"
answer = "You help customers of a lamp shop. Answer in one short sentence."
print("Without the card:", ask(answer, question))
print("With the card:   ", ask(answer + "\nWhat we know about this customer: " + json.dumps(card), question))
