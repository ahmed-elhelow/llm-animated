from langchain_text_splitters import MarkdownHeaderTextSplitter, RecursiveCharacterTextSplitter

page = """# Lamp shop guide

## Returns
You can return a lamp within 45 days of delivery. Keep the box. We send the refund to the same card.

## Repairs
We repair lamps for free in the first two years. After that, a repair costs 25 euros. Bring the receipt, or a photo of it.

## Delivery
Standard delivery takes three working days. Express delivery takes one working day and costs 9 euros.

## Opening hours
The shop is open from Monday to Saturday, from 10 in the morning to 7 in the evening."""

line = "We reviewed this page in December 2026."
edited = page.replace("guide\n", "guide\n\n" + line + "\n", 1)      # one new line under the title

size = RecursiveCharacterTextSplitter(chunk_size=110, chunk_overlap=0)       # up to 110 characters, and it prefers to cut at an empty line or a space
heading = MarkdownHeaderTextSplitter([("#", "page"), ("##", "part")], strip_headers=False)

for name, cut in (("up to 110 characters", size.split_text), ("by heading", lambda t: [d.page_content for d in heading.split_text(t)])):
    before, after = cut(page), cut(edited)
    new = [c for c in after if c not in before]
    print(f"\n{name}: {len(before)} chunks")
    for chunk in before:
        print("  ", repr(chunk[:30]), "...", repr(chunk[-22:]))
    print(f"   after adding one line at the top: {len(new)} of {len(after)} chunks need a new embedding")
