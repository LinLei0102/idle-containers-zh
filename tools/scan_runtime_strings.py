#!/usr/bin/env python3
"""Scan JS bundles for runtime-interpolated template literals and hardcoded English prose."""
import glob
import json
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSETS = os.path.join(ROOT, "site", "assets")
OUT = os.path.join(ROOT, "dict", "in")


def load_sections(path):
    s = open(path, encoding="utf-8").read()
    m = re.search(r"var e=`(.*)`;export", s, re.S)
    body = (m.group(1) if m else s).replace("\\r\\n", "\n").replace("\\r", "\n").replace("\\n", "\n")
    sec = None
    d = {"[text]": {}, "[patterns]": {}}
    for ln in body.split("\n"):
        if ln in ("[text]", "[patterns]"):
            sec = ln
            continue
        if " => " in ln and not ln.startswith("#"):
            k, v = ln.split(" => ", 1)
            d[sec][k] = v
    return d


zh = load_sections(os.path.join(ROOT, "dict", "zh.txt"))
zh_text = zh["[text]"]
zh_pat = zh["[patterns]"]

# template literals with ${...} containing prose (spaces + multiple words)
LIT = re.compile(r"`([^`\n]*\$\{[^`\n]*)`")
NORM = re.compile(r"\$\{[^}]*\}")

candidates = {}
for p in sorted(glob.glob(os.path.join(ASSETS, "*.js"))):
    fn = os.path.basename(p)
    if re.match(r"^(de|es|pl)-", fn):
        continue
    try:
        s = open(p, encoding="utf-8", errors="replace").read()
    except Exception:
        continue
    for m in LIT.finditer(s):
        raw = m.group(1)
        # skip code/CSS/HTML-ish strings
        if "<" in raw or raw.strip().startswith(("assets/", "var ", "function", "return", "import")):
            continue
        words = re.findall(r"[A-Za-z]{2,}", raw)
        if len(words) < 2 or " " not in raw:
            continue
        # Must look like English prose, not JS expressions
        if raw.count("=") > 0 or raw.count(";") > 0 or "=>" in raw:
            continue
        # Strip ${...} to normalized key with {0#}/{0?}
        norm = NORM.sub("{0#}", raw)
        # escape dollars (e.g. \${1})
        if norm in zh_text or norm in zh_pat:
            continue
        # avoid files/identifiers
        if re.search(r"\.(js|css|png|svg|json)\b", raw):
            continue
        candidates.setdefault(norm, []).append((fn, raw))

print("prose template literals not in dictionary:", len(candidates))
for norm, occ in sorted(candidates.items())[:120]:
    print("  ", norm[:170])
with open(os.path.join(OUT, "runtime_templates.json"), "w", encoding="utf-8") as f:
    json.dump([{"norm": k, "raw": v[0][1], "file": v[0][0]} for k, v in sorted(candidates.items())],
              f, ensure_ascii=False, indent=1)
