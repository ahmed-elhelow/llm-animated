import json
from llama_cpp import Llama

model = Llama.from_pretrained("Qwen/Qwen3-4B-GGUF", "Qwen3-4B-Q4_K_M.gguf", n_ctx=2048, verbose=False)

system = """You read messages for a lamp shop. Reply only with JSON, with these fields:
- order: the order number
- email: the customer's email address
- problem: broken, late, wrong item or other
Use null for anything that the customer didn't write.
/no_think"""

# The format. The model can only write JSON with this shape
def card(text):
    return {"type": "object", "required": ["order", "email", "problem"], "properties": {
        "order": text, "email": text, "problem": {"type": "string", "enum": ["broken", "late", "wrong item", "other"]}}}
formats = {"Every field is text": card({"type": "string"}),
           "A field can be null": card({"type": ["string", "null"]})}

message = "My lamp still hasn't arrived. My email is nour@example.com."
print("Customer:", message)
for name, form in formats.items():
    out = model.create_chat_completion([{"role": "system", "content": system}, {"role": "user", "content": message}],
                                       temperature=0, max_tokens=150, repeat_penalty=1.0, response_format={"type": "json_object", "schema": form})
    reply = json.loads(out["choices"][0]["message"]["content"])            # the shape is always right
    print(f"\n{name}\n  Model:", reply)
    # The shape says nothing about the values. So look for each one in the message
    for field in ("order", "email"):
        if reply[field] is not None and reply[field] not in message:
            print(f"  Code:  {field} {reply[field]!r} is not in the message. Ask the customer.")
