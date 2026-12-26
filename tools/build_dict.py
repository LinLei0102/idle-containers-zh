#!/usr/bin/env python3
"""Validate translated chunks and compile zh.txt / zh.json in native game pack format."""
import json
import os
import re
from collections import Counter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
IN = os.path.join(ROOT, "dict", "in")
OUT = os.path.join(ROOT, "dict", "out")
DICT = os.path.join(ROOT, "dict")

PH = re.compile(r"\\?\$\{\d+\}|\{\d+(?:[#?])?(?:\|[^}]*)?\}")
IDX = re.compile(r"\{(\d+)(?:[#?])?(?:\|[^}]*)?\}")

# Whitelist: symbols, units, brands, commands, and literal identifiers that must stay as-is
KEEP_EN = {
    "HP", "XP", "KG", "km", "kn", "Lv", "LV", "VS", "Online", "AI", "Discord",
    "Logi", "TND", "TND-", "Esc", "fps", "WebGL", "NPC", "BIG HOLD", "ADMIN_EMAILS",
    "Deutsch", "Español", "Polski", "JetBrains", "Mono", "Variable", "monospace",
    "npm", "you@example.com", "Neo-Panamax", "Lo-Fi", "yard", "xp",
}
WHITELIST_UNTRANSLATED = re.compile(
    r"^(?:LV|Lv|L\{|XP|\{0|\d|\$|/|AI$|Discord$|Online$|VS$|Logi$|TND-|npm run|you@example\.com|JetBrains Mono|\\?\$\{0|\+?\{[nv]\})"
)


def ph_tokens(s):
    # Normalize {0#}/{0?} -> {0} and \${0} -> {0} (game's Y() only consumes {N})
    return Counter(re.sub(r"[#?]", "", t.replace("\\$", "").replace("$", "")) for t in PH.findall(s or ""))


def idx_tokens(s):
    return sorted(int(x) for x in IDX.findall(s or ""))


def main():
    corpus = json.load(open(os.path.join(IN, "corpus.json"), encoding="utf-8"))
    by_i = {i: it for i, it in enumerate(corpus)}
    trans = {}
    dup = []
    for fn in sorted(os.listdir(OUT)):
        if not fn.startswith("chunk_") or not fn.endswith(".json"):
            continue
        chunk_no = int(re.search(r"chunk_(\d+)", fn).group(1))
        arr = json.load(open(os.path.join(OUT, fn), encoding="utf-8"))
        for row in arr:
            i = (chunk_no - 1) * 460 + row["i"]
            if i not in by_i or by_i[i]["section"] != row["s"]:
                raise RuntimeError(f"index/section mismatch: {fn} row {row['i']} -> global {i}")
            if i in trans and trans[i]["zh"] != row["zh"]:
                dup.append((i, trans[i]["zh"], row["zh"]))
            trans[i] = row
    missing = sorted(set(by_i) - set(trans))
    extra = sorted(set(trans) - set(by_i))
    print(f"corpus={len(corpus)} translated={len(trans)} missing={len(missing)} extra={len(extra)} conflicts={len(dup)}")
    if missing[:20]:
        print("missing:", missing[:20])
    if extra[:20]:
        print("extra:", extra[:20])

    issues = []
    LITERAL_KEEP = {"ADMIN_EMAILS", "npm run dev demo", "you@example.com", "JetBrains Mono Variable, monospace"}
    for i, it in by_i.items():
        row = trans.get(i)
        if not row:
            continue
        en, zh = it["en"], row["zh"]
        if any(k in en for k in LITERAL_KEEP):
            continue
        p_en, p_zh = ph_tokens(en), ph_tokens(zh)
        id_en, id_zh = idx_tokens(en), idx_tokens(zh)
        errs = []
        if id_en != id_zh:
            errs.append(f"placeholder indices {id_en} vs {id_zh}")
        if p_en != p_zh:
            errs.append(f"placeholder tokens {dict(p_en)} vs {dict(p_zh)}")
        if en.count("*") % 2 != zh.count("*") % 2:
            errs.append("unbalanced * emphasis")
        if en.count("*") != zh.count("*"):
            errs.append(f"emphasis count {en.count('*')} vs {zh.count('*')}")
        if en.count("·") != zh.count("·"):
            errs.append(f"dot count {en.count('·')} vs {zh.count('·')}")
        if not zh.strip():
            errs.append("empty translation")
        if zh.strip() == en.strip() and not WHITELIST_UNTRANSLATED.match(en.strip()):
            errs.append("untranslated (identical to English)")
        latin = set(re.findall(r"[A-Za-z][A-Za-z0-9\-]*", zh))
        unexpected = {w for w in latin if len(w) > 2 and w not in KEEP_EN and not re.fullmatch(r"[A-Z]{1,4}", w)}
        if unexpected and "「" not in zh:
            errs.append("residual English word: " + ",".join(sorted(unexpected)[:5]))
        if errs:
            issues.append({"i": i, "section": it["section"], "en": en, "zh": zh, "errs": errs})
    print("validation issues:", len(issues))
    for x in issues[:30]:
        print(" ", x["i"], x["errs"], "|", x["en"][:90], "=>", x["zh"][:90])
    with open(os.path.join(DICT, "validation.json"), "w", encoding="utf-8") as f:
        json.dump({"missing": missing, "extra": extra, "conflicts": dup, "issues": issues},
                  f, ensure_ascii=False, indent=1)

    # Build native pack text: [text] then [patterns], CRLF
    lines = [
        "# Simplified Chinese. One text per line: English => Chinese. Idle Containers 汉化。",
        "[text]",
    ]
    for sec in ("text", "patterns"):
        if sec == "patterns":
            lines.append("[patterns]")
        for i, it in by_i.items():
            if it["section"] == sec and i in trans:
                # Shipped packs are JS template literals where \${N} evaluates to
                # literal ${N}; the raw extracted text still carries the backslash.
                lines.append(f"{it['en'].replace(chr(92) + '$', '$')} => {trans[i]['zh'].replace(chr(92) + '$', '$')}")
    extra_path = os.path.join(DICT, "extra.json")
    extra_pack = {}
    if os.path.exists(extra_path):
        extra_pack = json.load(open(extra_path, encoding="utf-8"))
    legal_path = os.path.join(OUT, "legal.json")
    if os.path.exists(legal_path):
        legal_pack = json.load(open(legal_path, encoding="utf-8"))
        extra_pack.update(legal_pack)
    # Insert [text] overrides at the END of the [text] section so they take
    # precedence over base entries (e.g. "Logi => 物流" over "Logi => Logi").
    pidx = lines.index("[patterns]")
    lines[pidx:pidx] = [f"{k.replace(chr(92) + '$', '$')} => {v.replace(chr(92) + '$', '$')}" for k, v in extra_pack.items()]
    lp_path = os.path.join(DICT, "legal_patterns.json")
    runtime_path = os.path.join(DICT, "runtime_extra.json")
    extra_pats = {}
    for path in (lp_path, runtime_path):
        if os.path.exists(path):
            extra_pats.update(json.load(open(path, encoding="utf-8")))
    if extra_pats:
        pidx = lines.index("[patterns]")
        lines[pidx + 1:pidx + 1] = [f"{k.replace(chr(92) + '$', '$')} => {v.replace(chr(92) + '$', '$')}" for k, v in extra_pats.items()]
        extra_pack.update(extra_pats)
    pack = "\r\n".join(lines) + "\r\n"
    with open(os.path.join(DICT, "zh.txt"), "w", encoding="utf-8", newline="") as f:
        f.write(pack)
    zh_map = {by_i[i]["en"].replace(chr(92) + "$", "$"): trans[i]["zh"].replace(chr(92) + "$", "$") for i in trans}
    zh_map.update(extra_pack)
    with open(os.path.join(DICT, "zh.json"), "w", encoding="utf-8") as f:
        json.dump(zh_map, f, ensure_ascii=False, indent=1)
    print("wrote dict/zh.txt", len(pack), "bytes; dict/zh.json", len(zh_map), "entries")
    return 1 if (missing or extra or dup or issues) else 0


if __name__ == "__main__":
    raise SystemExit(main())
