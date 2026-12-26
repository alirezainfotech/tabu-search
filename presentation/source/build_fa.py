"""Builds ../slides-fa.html: the same deck in Persian, right to left, in Vazirmatn.

Slide text comes from fa_text.py (English block -> Persian block). Text that widgets write
at run time is translated by fa_i18n.js. Code, formulas and charts stay left to right.
"""
import base64
import json
import pathlib
import re

from fa_text import FA

src = pathlib.Path(__file__).parent
out_dir = src.parent

deck = (src / "deck.html").read_text()
a = deck.index("<!-- 1 · cover -->")
b = deck.index('</div></div>\n<div id="hud">')
head, body, tail = deck[:a], deck[a:b], deck[b:]

# Protect code, formulas and drawings from translation.
keep = []
def stash(m):
    keep.append(m.group(0))
    return f"\x00{len(keep) - 1}\x00"
body = re.sub(r"<pre.*?</pre>|<math.*?</math>|<svg.*?</svg>|<script.*?</script>", stash, body, flags=re.S)

pat = re.compile(r'<(p|h1|h2|h3|dd|li|td|th|span|dt|div)( [^>]*)?>((?:(?!<(?:p|h1|h2|h3|dd|li|td|th|div|span class="chip)[ >]).)*?)</\1>', re.S)
missing = set()
def sub(m):
    t, attrs, inner = m.group(1), m.group(2) or "", m.group(3)
    key = inner.strip()
    if key in FA:
        return m.group(0).replace(inner, inner.replace(key, FA[key]), 1)
    if re.search("[A-Za-z]{2,}", re.sub("<[^>]+>|\x00\\d+\x00", "", inner)) and "\x00" not in inner:
        missing.add(key)
    return m.group(0)

prev = None
while prev != body:          # nested blocks: translate the innermost first, then the rest
    prev = body
    body = pat.sub(sub, body)
body = body.replace("→", "←")
body = re.sub("\x00(\\d+)\x00", lambda m: keep[int(m.group(1))], body)

head = head.replace('<html lang="en" dir="ltr">', '<html lang="fa" dir="rtl">')
head = re.sub(r"<title>.*?</title>", "<title>چه کسی کنار چه کسی؟ · چیدمان صندلی‌های امتحان با جست‌وجوی ممنوعه</title>", head)
head = head.replace("</head>", (src / "fa.css").read_text().join(["<style>\n", "</style>\n</head>"]), 1)
head = head.replace("<body>", "<body>\n<script>" + (src / "fa_i18n.js").read_text() + "</script>", 1)

deck = head + body + tail
data = json.loads((src / "data.json").read_text())
built = (deck.replace("/*ENGINE*/", (src / "engine.js").read_text() + "\n" + (src / "algos.js").read_text())
             .replace("/*DATA*/", json.dumps(data, separators=(",", ":")))
             .replace("/*DECK*/", (src / "deck.js").read_text())
             .replace("/*LOGO*/", "data:image/png;base64," + base64.b64encode((out_dir / "assets" / "arak-university-logo.png").read_bytes()).decode()))
(out_dir / "slides-fa.html").write_text(built)
print(out_dir / "slides-fa.html", len(built) // 1024, "KB")
if missing:
    print("untranslated blocks:", len(missing))
    for k in sorted(missing)[:60]:
        print("  ", k[:100])
