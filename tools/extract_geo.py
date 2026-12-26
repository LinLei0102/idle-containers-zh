#!/usr/bin/env python3
"""Extract all map place names (ports, cities, bases/seas, countries) from game bundles."""
import json
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSETS = os.path.join(ROOT, "site", "assets")
pers = open(os.path.join(ASSETS, "persistence-CzCL57FZ.js"), encoding="utf-8").read()
rend = open(os.path.join(ASSETS, "StageRenderer-fMYsdGoq.js"), encoding="utf-8").read()

out = {"ports": [], "cities": [], "bases": [], "countries": [], "regions": [], "other": []}

# Ports: Fe=[{id:`HAM`,name:`Hamburg`,...}, ...]
m = re.search(r"var Fe=(\[.*?\});", pers, re.S)
if m:
    for name in re.findall(r"name:`([^`]+)`", m.group(1)):
        out["ports"].append(name)

# Cities: ze=[{name:`London`,cc:`GB`,...}, ...]
m = re.search(r"ze=(\[\{name:`[^`]+`,cc:.*?\}\]);", pers, re.S)
if m:
    for name in re.findall(r"name:`([^`]+)`", m.group(1)):
        out["cities"].append(name)

# Bases / sea areas: Te={BASE_NS:{name:`North Sea`,...}, ...}
m = re.search(r"Te=(\{BASE_NS:.*?\}\}),", pers, re.S)
if m:
    for name in re.findall(r"name:`([^`]+)`", m.group(1)):
        out["bases"].append(name)

# Country labels in StageRenderer: look for uppercase country names in label/polys data
for cand in set(re.findall(r"(?:name|label|title|cc|code):`?([A-Z][A-Z ]{3,22})`?", rend)):
    cand = cand.strip()
    if cand.isupper() and " " not in cand and len(cand) >= 3:
        out["countries"].append(cand)
# Also scan for explicit country polys map keys
m = re.search(r"Ot=\{([^;]{100,20000})\};", rend)
if m:
    for key in re.findall(r"([A-Z]{2,20}):\{", m.group(1)):
        out["countries"].append(key)

for k in out:
    out[k] = sorted(set(out[k]))
    print(k, len(out[k]), out[k][:20])

path = os.path.join(ROOT, "dict", "in", "geo.json")
json.dump(out, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("wrote", path)
