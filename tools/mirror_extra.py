#!/usr/bin/env python3
"""Fetch remaining Vite preload chunks + recursive imports, then refresh MD5 manifest."""
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import mirror

ROOT = mirror.ROOT
preload = json.load(open(os.path.join(ROOT, "..", "build", "preload_list.json"), encoding="utf-8"))
existing = json.load(open(os.path.join(ROOT, "manifest.json"), encoding="utf-8"))["files"]
seen = set()
queue = list(preload)

from concurrent.futures import ThreadPoolExecutor, as_completed

while queue:
    batch = [p for p in queue if p not in seen and not (os.path.exists(os.path.join(ROOT, p.replace("/", os.sep))) and os.path.getsize(os.path.join(ROOT, p.replace("/", os.sep))) > 0 and p in existing and existing[p]["bytes"] > 0)]
    queue = []
    if not batch:
        break
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(mirror.fetch, p): p for p in batch}
        for fut in as_completed(futs):
            p = futs[fut]
            seen.add(p)
            res = fut.result()
            if not res:
                continue
            path, size, ct = res
            existing[path] = {"bytes": size, "type": ct}
            if size > 0 and (path.endswith((".js", ".mjs", ".css", ".html", ".webmanifest")) or "text" in ct):
                with open(os.path.join(ROOT, path.replace("/", os.sep)), "rb") as f:
                    for ref in mirror.extract_refs(path, f.read()):
                        if ref not in seen:
                            queue.append(ref)
    print(f"batch done, total={len(existing)}, queued={len(queue)}", flush=True)

ok = {k: v for k, v in existing.items() if v["bytes"] > 0}
bad = {k: v for k, v in existing.items() if v["bytes"] <= 0}
print("OK=", len(ok), "FAIL=", len(bad))
if bad:
    print("FAILED:", json.dumps(bad, ensure_ascii=False, indent=2))
lines = []
for path in sorted(ok):
    full = os.path.join(ROOT, path.replace("/", os.sep))
    md5 = hashlib.md5(open(full, "rb").read()).hexdigest()
    lines.append(f"{md5}  {ok[path]['bytes']:>9}  {path}")
open(os.path.join(ROOT, "MIRROR.md5"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
json.dump({"base": mirror.BASE, "files": existing}, open(os.path.join(ROOT, "manifest.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
