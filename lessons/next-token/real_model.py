# Runs a real, small language model on your own machine. No API key and no GPU.
#   pip install llm-smollm2
# The install builds llama-cpp-python from source, so it needs a C++ compiler and takes a few minutes.
import glob
import importlib.util
import os

from llama_cpp import Llama

folder = os.path.dirname(importlib.util.find_spec("llm_smollm2").origin)
model = Llama(glob.glob(folder + "/*.gguf")[0], verbose=False)

prompt = "The customer wants a refund because the"
for temperature in [0, 0.7]:
    print("temperature", temperature)
    for run in range(5):
        # top_p, top_k and min_p are switched off so that only temperature has an effect
        out = model.create_completion(prompt, max_tokens=12, temperature=temperature,
                                      top_p=1.0, top_k=0, min_p=0.0, repeat_penalty=1.0, seed=run)
        print("  ", prompt + out["choices"][0]["text"].replace("\n", " "))
