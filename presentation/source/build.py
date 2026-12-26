"""Builds ../slides.html, one self-contained file, from deck.html, engine.js, algos.js, deck.js and data.json."""
import base64
import json
import pathlib

src = pathlib.Path(__file__).parent
out_dir = src.parent  # presentation/

deck = (src / "deck.html").read_text()
data = json.loads((src / "data.json").read_text())
built = (deck.replace("/*ENGINE*/", (src / "engine.js").read_text() + "\n" + (src / "algos.js").read_text())
             .replace("/*DATA*/", json.dumps(data, separators=(",", ":")))
             .replace("/*DECK*/", (src / "deck.js").read_text())
             .replace("/*LOGO*/", "data:image/png;base64," + base64.b64encode((out_dir / "assets" / "arak-university-logo.png").read_bytes()).decode()))
(out_dir / "slides.html").write_text(built)

print(out_dir / "slides.html", len(built) // 1024, "KB")
