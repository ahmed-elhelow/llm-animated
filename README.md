# LLMs, animated

Short animated lessons on how language models work. Each lesson takes one idea and explains it from zero: the problem, an animation you can step through, code to run, and two questions to check yourself.

## Lessons

| Lesson | Question | Status |
|---|---|---|
| [Tokens](lessons/tokens/) | How does a model read text? | Ready |
| [Next token](lessons/next-token/) | How does it write an answer? | Ready |
| [Context and memory](lessons/context/) | Why does it forget, and why do long chats cost more? | Ready |
| [Attention](lessons/attention/) | How does it connect words to each other? | Ready |
| [Embeddings](lessons/embeddings/) | How can meaning become numbers? | Ready |
| [The idea of RAG](lessons/rag/) | How does a model answer from a document it never saw? | Ready |
| [Chunking](lessons/chunking/) | How do you cut a document into pieces? | Ready |
| [Filtered search](lessons/filtered-search/) | Why can a search with a filter come back almost empty? | Ready |
| [Reranking](lessons/reranking/) | When does a second look at the results help? | Ready |
| [Measuring retrieval](lessons/measuring-retrieval/) | How do you know it found the right piece? | Ready |
| [Trace a wrong answer](lessons/trace/) | Which chunk caused it? | Ready |
| [Tool calling](lessons/tool-calling/) | How does a model use a tool it can’t run itself? | Ready |
| [Structured output](lessons/structured-output/) | The JSON is valid. Are the values right? | Ready |
| [The agent loop](lessons/agent-loop/) | How does one question become many steps? | Ready |
| [When to stop](lessons/when-to-stop/) | What ends the loop, and what if nothing does? | Ready |
| [Agent memory](lessons/agent-memory/) | What does it keep after the chat ends? | Ready |
| [Human approval](lessons/human-approval/) | Which actions should wait for a person? | Ready |
| [Prompt injection](lessons/prompt-injection/) | What if a document gives the agent orders? | Ready |
| [Testing agents](lessons/testing-agents/) | The result is wrong. Which step went wrong? | Ready |
| [First agent](lessons/first-agent/) | What does a framework do for you, and what is still your job? | Ready |
| [Sessions](lessons/sessions/) | How does it remember the chat? | Ready |
| [Approval](lessons/approval/) | How does a tool wait for a person? | Ready |
| [Edges](lessons/workflows/) | Your code picks the next step. When is that better? | Ready |
| [State](lessons/maf-state/) | What does the next step know, and who told it? | Ready |
| [Handoff](lessons/several-agents/) | The agent picks who goes on. What does the next one know? | Ready |
| [A manager](lessons/a-manager/) | A manager picks who works next. Who answers the customer? | Ready |
| [Trace and test](lessons/trace-and-test/) | How do you record every step and check it? | Ready |
| [Durable workflows](lessons/durable-workflows/) | The server stops halfway. What happens to the work? | Ready |
| [Full project](lessons/full-workflow/) | Everything together, in one app that you can run | Ready |
| [Where to run it](lessons/where-to-run/) | Your computer, Azure or Foundry: what does each one cost? | Ready |
| Agent or graph | When is a ready agent enough, and when do you draw the steps? | Planned |
| State | What does each step see, and what can it change? | Planned |
| Checkpoints | How does it remember the chat, and go on after a stop? | Planned |
| Interrupts | Why can code before a pause run twice? | Planned |
| Subgraphs | How do several agents share one job? | Planned |
| Retries | Which step should be tried again, and which should not? | Planned |
| Side by side | The same agent in plain Python, Microsoft Agent Framework and LangGraph: what changes? | Planned |
| Do you need it? | A better prompt, RAG, or fine-tuning? | Planned |
| Training data | What makes a good example, and how many do you need? | Planned |
| LoRA | How do you train a big model by changing a small part? | Planned |
| QLoRA | How does the training fit on one GPU? | Planned |
| How long to train | When does it start memorizing the examples? | Planned |
| Before and after | What got better, and what got worse? | Planned |

The first four are the Foundations track, the next seven are the RAG track, and the eight after them are the Agents track. These 19 are ready. The next eleven use Microsoft Agent Framework, in three groups: one agent, connect the steps, and run it safely. These are ready too. The LangChain and LangGraph track (seven) and the Fine-tuning track (six) are planned. Both lists may change.

## Run it locally

The site is plain HTML, CSS and JavaScript with no build step.

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Folders

- `index.html`: the home page and the list of lessons
- `lessons/<name>/`: one folder per lesson, with its page, its script and its Python example. The RAG and Agents lessons have the same example in [LangChain](https://github.com/langchain-ai/langchain) (MIT) too, in the file that ends with `_langchain.py`
- `ar/lessons/<name>/`: the Arabic version of a lesson: its page and its words. It uses the same script as the English one. All 29 lessons and the home page have one
- `assets/`: the shared look, the animation player and the in-browser tokenizer

## Credits

`assets/vendor/o200k_base.js` is the o200k_base vocabulary as packaged by [js-tiktoken](https://github.com/dqbd/tiktoken) 1.0.21 (MIT).

`assets/vendor/goatcounter.js` is the visit counter from [GoatCounter](https://github.com/arp242/goatcounter) (ISC). `assets/visits.js` loads it on the public site only, so a fork or a local copy counts nothing. It sets no cookies.

The model outputs in the Next token, Context, Attention, RAG, Chunking and Trace lessons come from [SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) (Apache 2.0), in the 4-bit version packaged by [llm-smollm2](https://pypi.org/project/llm-smollm2/) 0.1.2. The Tool calling lesson uses the larger [SmolLM2-1.7B-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF) (Apache 2.0), in the 4-bit version from its authors. The agent loop lesson uses it too, next to [Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B-GGUF) (Apache 2.0) by Qwen, also in the 4-bit version from its authors. The Structured output lesson uses both too. The later Agents lessons use Qwen3-4B alone, and so do the Microsoft Agent Framework lessons, which run it with [Ollama](https://ollama.com) and [Microsoft Agent Framework](https://github.com/microsoft/agent-framework) (MIT). The scripts download the models, and neither is stored here.

The Arabic ratio in the Tokens lesson was measured on [NTREX-128](https://github.com/MicrosoftTranslator/NTREX) (CC BY-SA 4.0). The data is not stored here.

The Embeddings lesson uses [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) (Apache 2.0) and [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small) (MIT). Its search test uses [BANKING77](https://github.com/PolyAI-LDN/task-specific-datasets) by PolyAI (CC BY 4.0), and its Arabic test uses NTREX-128. The RAG, Chunking, Filtered search, Reranking and Measuring retrieval lessons use all-MiniLM-L6-v2 too, and their tests use [SQuAD 2.0](https://rajpurkar.github.io/SQuAD-explorer/) (CC BY-SA 4.0). The Chunking lesson also uses the [FastAPI docs](https://github.com/fastapi/fastapi) (MIT), and the Filtered search lesson tests [pgvector](https://github.com/pgvector/pgvector) (PostgreSQL License). The Reranking and Measuring retrieval lessons also use [ms-marco-MiniLM-L6-v2](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2) (Apache 2.0). The scripts download the data, and none of it is stored here.

## Licence

Code: [MIT](LICENSE). Lesson text, animations and images: [CC BY 4.0](LICENSE-CONTENT.md).
