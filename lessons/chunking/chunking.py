import re

page = """# Lamp shop guide

## Returns
You can return a lamp within 45 days of delivery. Keep the box. We send the refund to the same card.

## Repairs
We repair lamps for free in the first two years. After that, a repair costs 25 euros. Bring the receipt, or a photo of it.

## Delivery
Standard delivery takes three working days. Express delivery takes one working day and costs 9 euros.

## Opening hours
The shop is open from Monday to Saturday, from 10 in the morning to 7 in the evening."""

def every(text, size):                          # cut after a fixed number of characters
    return [text[i:i + size] for i in range(0, len(text), size)]

def by_heading(text):                           # cut before each heading that starts with ##
    return re.split(r"\n\n(?=## )", text)

line = "We reviewed this page in December 2026."
edited = page.replace("guide\n", "guide\n\n" + line + "\n", 1)      # one new line under the title

for name, cut in (("every 110 characters", lambda t: every(t, 110)), ("by heading", by_heading)):
    before, after = cut(page), cut(edited)
    new = [c for c in after if c not in before]
    print(f"\n{name}: {len(before)} chunks")
    for chunk in before:
        print("  ", repr(chunk[:30]), "...", repr(chunk[-22:]))
    print(f"   after adding one line at the top: {len(new)} of {len(after)} chunks need a new embedding")
