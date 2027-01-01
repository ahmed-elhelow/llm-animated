from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_ollama import ChatOllama

question = "How many months is a gift card valid?"
chunks = [
    "Customers have 53 days to ask for a refund. Refunds go back to the original payment card.",
    "A gift card is valid for 30 months. Standard delivery takes 80 days. A tracking link is sent by email.",
    "A repair takes 65 weeks. Repairs are done at the main workshop.",
    "The lamp warranty lasts 23 months. It covers faults, not accidents.",
    "A gift card is valid for 30 months. Gift cards can be used online and in the shop.",
]

prompt = ChatPromptTemplate([("system", "Answer the question in one short sentence, using only the passages."),
                             ("human", "Passages:\n{passages}\n\nQuestion: {question}")])
answer = prompt | ChatOllama(model="hf.co/Qwen/Qwen3-4B-GGUF:Q4_K_M", temperature=0, reasoning=False) | StrOutputParser()

def inputs(some): return {"question": question, "passages": "\n".join(f"[{i}] {c}" for i, c in enumerate(some, 1))}

print("All five:", answer.invoke(inputs(chunks)))
print("\nRemove one chunk, ask again")
for i, text in enumerate(answer.batch([inputs(chunks[:i] + chunks[i + 1:]) for i in range(5)]), 1):      # batch: many inputs, one call
    print(f"  without {i}: {text}")
print("\nAsk with one chunk alone")
for i, text in enumerate(answer.batch([inputs([c]) for c in chunks]), 1):
    print(f"  only {i}:    {text}")
