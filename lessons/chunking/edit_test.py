"""Add one line to a page. How many of its chunks change?

    pip install langchain-text-splitters
    python edit_test.py

Pages: the tutorial and advanced guides in the FastAPI docs (MIT), at one fixed commit.
"""
import io, re, urllib.request, zipfile
from langchain_text_splitters import RecursiveCharacterTextSplitter

COMMIT = "3c09ba28f63082a0ff1ab44ad699596d7f4d3673"
data = urllib.request.urlopen(f"https://github.com/fastapi/fastapi/archive/{COMMIT}.zip").read()
with zipfile.ZipFile(io.BytesIO(data)) as z:
    pages = [z.read(n).decode("utf-8") for n in sorted(z.namelist())
             if re.search(r"/docs/en/docs/(tutorial|advanced)/.*\.md$", n)]

SIZE = 1000
LINE = "This page was reviewed in December 2026."
splitter = RecursiveCharacterTextSplitter(chunk_size=SIZE, chunk_overlap=0)

def outside_code(lines):
    """Line numbers that are not inside a block of code."""
    inside = False
    for i, line in enumerate(lines):
        if line.startswith("```"):
            inside = not inside
        elif not inside:
            yield i

def every(text):
    return [text[i:i + SIZE] for i in range(0, len(text), SIZE)]

def by_heading(text):
    lines = text.split("\n")
    starts = [i for i in outside_code(lines) if re.match(r"#{1,3} ", lines[i])]
    cuts = [0] + [i for i in starts if i > 0] + [len(lines)]
    sections = ["\n".join(lines[a:b]) for a, b in zip(cuts, cuts[1:])]
    return [chunk for s in sections for chunk in splitter.split_text(s)]

def add_line(text, share):
    """Put LINE in a gap between paragraphs. share 0 is right under the title, 0.5 is the middle."""
    lines = text.split("\n")
    free = list(outside_code(lines))
    if share == 0:
        at = next(i for i in free if lines[i].startswith("# ")) + 1
    else:
        start = [0]
        for line in lines:
            start.append(start[-1] + len(line) + 1)
        at = min((i for i in free if lines[i] == ""), key=lambda i: abs(start[i] - share * len(text)))
    return "\n".join(lines[:at] + ["", LINE] + lines[at:])

print(f"{len(pages)} pages, one line added to each")
for name, cut in ((f"every {SIZE} characters", every), ("paragraphs first", splitter.split_text), ("headings, then paragraphs", by_heading)):
    print(f"{name}: {sum(len(cut(p)) for p in pages)} chunks")
    for where, share in (("at the top", 0), ("in the middle", .5), ("near the end", .9)):
        new = total = 0
        for p in pages:
            old, now = set(cut(p)), cut(add_line(p, share))
            total += len(now)
            new += sum(c not in old for c in now)
        print(f"   line {where:13} {new:4} of {total:4} chunks changed ({new / total:.0%})")
