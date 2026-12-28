# LLMs, animated

Short animated lessons on how language models work. Each lesson takes one idea and explains it from zero: the problem, an animation you can step through, code to run, and two questions to check yourself.

## Lessons

| Lesson | Question | Status |
|---|---|---|
| [Tokens](lessons/tokens/) | How does a model read text? | Ready |
| [Next token](lessons/next-token/) | How does it write an answer? | Ready |
| [Context and memory](lessons/context/) | Why does it forget, and why do long chats cost more? | Ready |
| [Attention](lessons/attention/) | How does it connect words to each other? | Ready |

A RAG track comes next, then agents and fine-tuning.

## Run it locally

The site is plain HTML, CSS and JavaScript with no build step.

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Folders

- `index.html`: the home page and the list of lessons
- `lessons/<name>/`: one folder per lesson, with its page, its script and its Python example
- `assets/`: the shared look, the animation player and the in-browser tokenizer

## Credits

`assets/vendor/o200k_base.js` is the o200k_base vocabulary as packaged by [js-tiktoken](https://github.com/dqbd/tiktoken) 1.0.21 (MIT).

`assets/vendor/goatcounter.js` is the visit counter from [GoatCounter](https://github.com/arp242/goatcounter) (ISC). `assets/visits.js` loads it on the public site only, so a fork or a local copy counts nothing. It sets no cookies.

The model outputs in the Next token, Context and Attention lessons come from [SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) (Apache 2.0), in the 4-bit version packaged by [llm-smollm2](https://pypi.org/project/llm-smollm2/) 0.1.2.

The Arabic ratio in the Tokens lesson was measured on [NTREX-128](https://github.com/MicrosoftTranslator/NTREX) (CC BY-SA 4.0). The data is not stored here.

## Licence

Code: [MIT](LICENSE). Lesson text, animations and images: [CC BY 4.0](LICENSE-CONTENT.md).
