"""Builds ../slides.html (the deck) and ../speaker-notes/notes.html (Persian speaker notes).

Sources: src/deck.html, src/engine.js, src/deck.js, src/data.json.
The notes page is generated from each slide's <aside class="notes">, so the two never drift apart.
"""
import base64
import html
import json
import pathlib
import re

src = pathlib.Path(__file__).parent
out_dir = src.parent  # presentation/

deck = (src / "deck.html").read_text()
data = json.loads((src / "data.json").read_text())
built = (deck.replace("/*ENGINE*/", (src / "engine.js").read_text())
             .replace("/*DATA*/", json.dumps(data, separators=(",", ":")))
             .replace("/*DECK*/", (src / "deck.js").read_text())
             .replace("/*LOGO*/", "data:image/png;base64," + base64.b64encode((out_dir / "assets" / "arak-university-logo.png").read_bytes()).decode()))
(out_dir / "slides.html").write_text(built)

PARTS = {
    "0": ("Intro", "شروع", "۵ دقیقه"),
    "1": ("Part 1 · The algorithm", "بخش ۱: الگوریتم", "۱۵ دقیقه"),
    "2": ("Part 2 · Problem + demo", "بخش ۲: مسئله و دمو", "۳۰ دقیقه"),
    "3": ("Part 3 · Python code", "بخش ۳: کد پایتون", "۱۰ دقیقه"),
}


def words(fragment):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", fragment)).split())


sections = re.findall(r'<section class="([^"]*)" data-part="(\d)"[^>]*>(.*?)</section>', deck, re.S)
cards, last_part = [], None
for i, (cls, part, body) in enumerate(sections, 1):
    if part != last_part:
        en, fa, mins = PARTS[part]
        cards.append(f'<h2 class="part"><span dir="ltr">{en}</span><small>{fa} · حدود {mins}</small></h2>')
        last_part = part
    title = re.search(r"<h[12][^>]*>(.*?)</h[12]>", body, re.S)
    eyebrow = re.search(r'<p class="eb[^"]*">(.*?)</p>', body, re.S)
    notes = re.search(r'<aside class="notes">(.*?)</aside>', body, re.S)
    t = words(title.group(1)) if title else ""
    e = words(eyebrow.group(1)) if eyebrow else ("Section" if "sec" in cls else "")
    note = notes.group(1).strip() if notes else ""
    keys = sorted(set(re.findall(r"<b>(.*?)</b>", note)), key=str.lower)
    chips = "".join(f'<span dir="ltr">{k}</span>' for k in keys)
    keys_html = f'<div class="keys"><em>کلیدواژه‌ها:</em>{chips}</div>' if chips else ""
    cards.append(f'''<article id="s{i}">
 <header><span class="n">{i}</span><div dir="ltr"><small>{e}</small><h3>{t}</h3></div></header>
 <p>{note}</p>
 {keys_html}
</article>''')

notes_page = f'''<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Speaker notes · Exam seating with Tabu Search</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700;800&display=swap" rel="stylesheet">
<style>
:root{{--ink:#0D1A3A;--soft:#3A4A6F;--muted:#6E80A3;--line:#D8E1F3;--blue:#2457E6;--bg:#F5F8FF}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--bg);color:var(--ink);font:400 18px/2 Vazirmatn,Tahoma,sans-serif}}
main{{max-width:880px;margin:0 auto;padding:48px 24px 80px}}
h1{{font-size:34px;line-height:1.4;margin:0 0 6px}}
.sub{{color:var(--muted);margin:0 0 30px}}
.how{{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 20px;margin-bottom:34px;color:var(--soft)}}
.how b{{color:var(--blue)}}
h2.part{{display:flex;flex-direction:column;gap:2px;margin:46px 0 14px;font-size:26px;color:var(--blue)}}
h2.part small{{font-size:16px;color:var(--muted);font-weight:500}}
article{{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px 24px 20px;margin:0 0 16px;break-inside:avoid}}
article header{{display:flex;align-items:center;gap:16px;margin-bottom:6px}}
.n{{flex:none;width:44px;height:44px;border-radius:12px;background:var(--blue);color:#fff;font:800 20px/44px Vazirmatn,sans-serif;text-align:center}}
article header div{{text-align:left;flex:1}}
article small{{color:var(--muted);font-size:14px}}
article h3{{margin:0;font-size:21px;line-height:1.4}}
article p{{margin:0}}
article p b{{color:var(--blue);font-weight:700;unicode-bidi:isolate;direction:ltr;white-space:nowrap;background:#EEF3FF;border-radius:6px;padding:0 5px}}
.keys{{display:flex;flex-wrap:wrap;gap:6px 8px;margin-top:10px;font-size:14px;align-items:center}}
.keys em{{font-style:normal;color:var(--muted)}}
.keys span{{background:#F1F4FB;border:1px solid var(--line);border-radius:999px;padding:0 10px;color:var(--soft)}}
@media print{{body{{background:#fff;font-size:15px}}main{{padding:0}}article{{border-color:#ccd}}.how{{display:none}}}}
</style>
</head>
<body>
<main>
<h1>یادداشت‌های ارائه</h1>
<p class="sub" dir="ltr" style="text-align:right">Who sits next to whom? · Exam seating with Tabu Search · {len(sections)} slides</p>
<p class="how">هر کارت با شماره‌ی همان اسلاید است. کلمه‌های <b>آبی</b> دقیقاً همان کلمه‌های انگلیسی روی اسلایدند؛ وقتی به آن‌ها رسیدید، روی صفحه نشانشان بدهید. داخل خود اسلایدها هم با کلید N همین یادداشت‌ها باز می‌شوند.</p>
{chr(10).join(cards)}
</main>
</body>
</html>
'''
(out_dir / "speaker-notes" / "notes.html").write_text(notes_page)
print(out_dir / "slides.html", len(built) // 1024, "KB;", out_dir / "speaker-notes" / "notes.html", len(notes_page) // 1024, "KB;", len(sections), "slides")
