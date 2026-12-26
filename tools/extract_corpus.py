#!/usr/bin/env python3
"""Extract full English corpus from shipped language packs and verify $tr key coverage."""
import json
import os
import re
from collections import Counter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSETS = os.path.join(ROOT, "site", "assets")
OUT = os.path.join(ROOT, "dict", "in")
os.makedirs(OUT, exist_ok=True)

PACKS = {
    "de": "de-BX0WEEYT.js",
    "es": "es-C6dne7VM.js",
    "pl": "pl-DQi1rg8c.js",
}


def load_pack(path):
    raw = open(path, encoding="utf-8").read()
    m = re.search(r"var e=`(.*)`;export", raw, re.S)
    if not m:
        raise RuntimeError("cannot find pack payload: " + path)
    body = m.group(1)
    # Shipped packs use literal \r\n sequences inside a JS template string
    body = body.replace("\\r\\n", "\n").replace("\\r", "\n").replace("\\n", "\n")
    section = None
    text, patterns = {}, {}
    dup = []
    for line in body.split("\n"):
        if line in ("[text]", "[patterns]"):
            section = line
            continue
        if line.startswith("#") or " => " not in line:
            continue
        en, tr = line.split(" => ", 1)
        target = text if section == "[text]" else patterns
        if target is None:
            continue
        if en in target and target[en] != tr:
            dup.append((en, target[en], tr))
        target[en] = tr
    return {"text": text, "patterns": patterns, "dup": dup}


def main():
    packs = {k: load_pack(os.path.join(ASSETS, v)) for k, v in PACKS.items()}
    for k, p in packs.items():
        print(k, "text=", len(p["text"]), "patterns=", len(p["patterns"]), "dup=", len(p["dup"]))
    en_keys = {}
    for k, p in packs.items():
        for sec in ("text", "patterns"):
            for en in p[sec]:
                en_keys.setdefault((sec, en), {})[k] = p[sec][en]
    stats = Counter(len(v) for v in en_keys.values())
    print("union:", len(en_keys), "pack coverage:", dict(stats))
    missing = [{"section": s, "en": e, "missing": sorted(set(PACKS) - set(v))}
               for (s, e), v in en_keys.items() if len(v) < 3]
    print("entries missing from >=1 pack:", len(missing))
    if missing[:10]:
        print("sample missing:", missing[:10])

    items = []
    for (sec, en), tr in sorted(en_keys.items(), key=lambda x: (x[0][0], x[0][1])):
        items.append({"section": sec, "en": en, **tr})
    out = os.path.join(OUT, "corpus.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    print("wrote", out, len(items), "entries")

    # Collect $tr("...") / $tr(`...`) literals across all JS bundles
    tr_re = re.compile(r"\$tr\(\s*([\"'`])((?:\\.|(?!\1).)*)\1")
    keys = set()
    js_files = [f for f in os.listdir(ASSETS) if f.endswith(".js")]
    for fn in js_files:
        s = open(os.path.join(ASSETS, fn), encoding="utf-8", errors="replace").read()
        for m in tr_re.finditer(s):
            keys.add(m.group(2))
    known = {e for (s, e) in en_keys if s == "text"}
    uncovered = sorted(keys - known)
    print("$tr literals:", len(keys), "not in [text]:", len(uncovered))
    if uncovered[:30]:
        print("uncovered sample:", uncovered[:30])
    with open(os.path.join(OUT, "tr_literals.json"), "w", encoding="utf-8") as f:
        json.dump({"all": sorted(keys), "uncovered": uncovered}, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
