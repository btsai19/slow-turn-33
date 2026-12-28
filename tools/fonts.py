"""改了文案之後執行：python tools/fonts.py
從系統裡的 Noto Serif TC / Noto Sans TC（SIL OFL 1.1）取出網站用到的字，存成小檔。"""
import os
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

sys.stdout.reconfigure(encoding="utf-8")
root = Path(__file__).resolve().parent.parent
src = Path(os.environ.get("NOTO_DIR", "C:/Windows/Fonts"))
text = "".join((root / f).read_text("utf-8") for f in ("index.html", "app.js", "scene.js", "records.js"))
text += "".join(chr(c) for c in range(32, 127)) + "一二三四五六七八九十日月星期年"
for name, out, axis in (("NotoSerifTC-VF.ttf", "serif", 900), ("NotoSansTC-VF.ttf", "sans", (400, 700))):
    font = TTFont(src / name)
    opt = subset.Options(); opt.name_IDs = ["*"]; opt.layout_features = ["kern", "liga", "palt", "tnum", "locl", "ccmp", "mark"]
    s = subset.Subsetter(opt); s.populate(text=text); s.subset(font)
    font = instancer.instantiateVariableFont(font, {"wght": axis})
    font.flavor = "woff"; font.save(root / "fonts" / f"{out}.woff")
    print(out, (root / "fonts" / f"{out}.woff").stat().st_size // 1024, "KB", "缺字:", [c for c in sorted(set(text)) if ord(c) > 32 and ord(c) not in font.getBestCmap()])
