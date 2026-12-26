#!/usr/bin/env python3
"""Split corpus into translation chunks with stable indices."""
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
IN = os.path.join(ROOT, "dict", "in")
OUT = os.path.join(ROOT, "dict", "chunks")
os.makedirs(OUT, exist_ok=True)

items = json.load(open(os.path.join(IN, "corpus.json"), encoding="utf-8"))
# keep original order; ~460 entries per chunk
SIZE = 460
chunks = [items[i:i + SIZE] for i in range(0, len(items), SIZE)]
for idx, ch in enumerate(chunks, 1):
    payload = [{"i": i, "s": it["section"], "en": it["en"]} for i, it in enumerate(ch)]
    path = os.path.join(OUT, f"chunk_{idx:02d}.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=0)
    print(f"chunk_{idx:02d}: {len(ch)} entries, {sum(len(x['en']) for x in ch)} chars")
print("total chunks:", len(chunks), "total entries:", len(items))
