#!/usr/bin/env python3
"""Full static mirror of idlecontainers.com via local HTTP proxy."""
import hashlib
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

BASE = "https://idlecontainers.com"
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "site"))
PROXY = os.environ.get("MIRROR_PROXY", "http://127.0.0.1:7897")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

handler = urllib.request.ProxyHandler({"http": PROXY, "https": PROXY})
opener = urllib.request.build_opener(handler)

IMPORT_RE = re.compile(r"""
    (?:from\s*|import\s*)\s*["']([^"']+)["']
    |import\s*\(\s*["']([^"']+)["']\s*\)
""", re.X)
URL_RE = re.compile(r'url\(\s*["\']?([^"\')]+)["\']?\s*\)')
HTML_RE = re.compile(r'(?:src|href)\s*=\s*["\']([^"\']+)["\']')


def fetch(path, retries=3):
    path = path.lstrip("/").split("?")[0].split("#")[0]
    if not path or path.startswith("cdn-cgi/"):
        return None
    dest = os.path.join(ROOT, path.replace("/", os.sep))
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    url = BASE + "/" + path
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with opener.open(req, timeout=60) as r:
                data = r.read()
                ct = r.headers.get("Content-Type", "")
            with open(dest, "wb") as f:
                f.write(data)
            return (path, len(data), ct)
        except Exception as e:
            if i == retries - 1:
                return (path, -1, str(e))
            time.sleep(0.5)
    return None


def extract_refs(path, data):
    ext = os.path.splitext(path)[1].lower()
    text = data.decode("utf-8", "replace")
    refs = set()
    if path == "index.html" or ext in (".html", ".webmanifest"):
        for m in HTML_RE.findall(text):
            refs.add(m)
    if ext in (".js", ".mjs"):
        for a, b in IMPORT_RE.findall(text):
            refs.add(a or b)
    if ext == ".css":
        for m in URL_RE.findall(text):
            refs.add(m)
    out = []
    for r in refs:
        if r.startswith(("data:", "blob:", "http://", "https://", "//", "mailto:")):
            continue
        if r.startswith("/"):
            p = r.lstrip("/")
        else:
            p = os.path.normpath(os.path.join(os.path.dirname(path), r)).replace("\\", "/")
        if not p.startswith(".."):
            out.append(p)
    return sorted(set(out))


def main():
    os.makedirs(ROOT, exist_ok=True)
    seen = set()
    queue = ["index.html"]
    results = {}
    while queue:
        batch = [p for p in queue if p not in seen]
        queue = []
        if not batch:
            break
        with ThreadPoolExecutor(max_workers=8) as ex:
            futs = {ex.submit(fetch, p): p for p in batch}
            for fut in as_completed(futs):
                p = futs[fut]
                seen.add(p)
                res = fut.result()
                if not res:
                    continue
                path, size, ct = res
                results[path] = {"bytes": size, "type": ct}
                if size > 0 and (path.endswith((".js", ".mjs", ".css", ".html", ".webmanifest")) or "text" in ct):
                    with open(os.path.join(ROOT, path.replace("/", os.sep)), "rb") as f:
                        for ref in extract_refs(path, f.read()):
                            if ref not in seen:
                                queue.append(ref)
        print(f"fetched {len(results)} files, queued {len(queue)}", flush=True)

    ok = {k: v for k, v in results.items() if v["bytes"] > 0}
    bad = {k: v for k, v in results.items() if v["bytes"] <= 0}
    print(f"OK={len(ok)} FAIL={len(bad)}")
    if bad:
        print("FAILED:", json.dumps(bad, ensure_ascii=False, indent=2))
    lines = []
    for path in sorted(ok):
        full = os.path.join(ROOT, path.replace("/", os.sep))
        md5 = hashlib.md5(open(full, "rb").read()).hexdigest()
        lines.append(f"{md5}  {ok[path]['bytes']:>9}  {path}")
    with open(os.path.join(ROOT, "MIRROR.md5"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    with open(os.path.join(ROOT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump({"base": BASE, "files": results}, f, ensure_ascii=False, indent=2)
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
