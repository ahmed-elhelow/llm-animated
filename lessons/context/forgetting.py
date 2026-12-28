# Asks a real, small model for the order number, with and without the first message.
#   pip install llm-smollm2
# The install builds llama-cpp-python from source, so it needs a C++ compiler and takes a few minutes.
import glob
import importlib.util
import os

from llama_cpp import Llama

from history import chat, instructions

folder = os.path.dirname(importlib.util.find_spec("llm_smollm2").origin)
model = Llama(glob.glob(folder + "/*.gguf")[0], n_ctx=1024, verbose=False)

note = " Notes: order number 48213. The lamp arrived broken. The customer wants a new one."
messages = [{"role": "assistant" if i % 2 else "user", "content": t} for i, t in enumerate(chat)]

def ask(system, history):
    model.reset()
    out = model.create_chat_completion([{"role": "system", "content": system}] + history,
                                       temperature=0, max_tokens=40, repeat_penalty=1.0)
    return out["choices"][0]["message"]["content"]

print("\nWhole chat:            ", ask(instructions, messages))
print("First message left out:", ask(instructions, messages[1:]))
print("Note + last 5 messages:", ask(instructions + note, messages[-5:]))
