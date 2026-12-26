#!/usr/bin/env python3
"""Normalize placeholder modifiers in translated values and unify duplicate-source terms."""
import json
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "dict", "out")
PH_MOD = re.compile(r"\{(\d+)[#?]\}")
IDX = re.compile(r"\{(\d+)(?:[#?])?(?:\|[^}]*)?\}")

changes = {"modifier": 0, "term": 0, "manual": 0}
for fn in sorted(os.listdir(OUT)):
    if not fn.startswith("chunk_") or not fn.endswith(".json"):
        continue
    path = os.path.join(OUT, fn)
    arr = json.load(open(path, encoding="utf-8"))
    for row in arr:
        zh = row["zh"]
        zh2 = PH_MOD.sub(lambda m: "{" + m.group(1) + "}", zh)
        if zh2 != zh:
            changes["modifier"] += 1
        zh = zh2
        if "船上装有集装箱时不可" in zh:
            zh = zh.replace("船上装有集装箱时不可", "船上载有集装箱时不可")
            changes["term"] += 1
        # Manual readability fixes for quoted in-game labels
        if "「BIG HOLD」" in zh:
            zh = zh.replace("「BIG HOLD」", "「BIG HOLD（大货舱）」")
            changes["manual"] += 1
        if "「Academy 0/6」" in zh:
            zh = zh.replace("「Academy 0/6」", "「学院 0/6」")
            changes["manual"] += 1
        if zh == "{0}后到达":
            zh = "{0} 后到达"
            changes["term"] += 1
        elif zh == "购买{0}":
            zh = "购买 {0}"
            changes["term"] += 1
        row["zh"] = zh
    with open(path, "w", encoding="utf-8") as f:
        json.dump(arr, f, ensure_ascii=False, indent=0)
print("changes:", changes)
