"""Build isolated candidate; never overwrite tracked originals."""
from pathlib import Path
from PIL import Image, ImageOps
import shutil, re, json, sys
ROOT = Path(__file__).resolve().parents[2]
DEST = Path(sys.argv[1]).resolve()
assert DEST != ROOT and not DEST.exists()
DEST.mkdir(parents=True)
for name in ["index.html","qualificacao.html","online.html","presencial.html","recomeco.html","landing-institucional.html","robots.txt","sitemap.xml"]:
    shutil.copy2(ROOT / name, DEST / name)
for name in ["styles","scripts"]:
    shutil.copytree(ROOT / name, DEST / name)
for source in ROOT.iterdir():
    if source.suffix.lower() in {".jpg",".jpeg",".png",".webp",".ico",".svg"}:
        shutil.copy2(source, DEST / source.name)
html = (DEST / "index.html").read_text(encoding="utf-8")
report = []
for filename in ["hero-lucas.jpg","resultado-1.jpg","resultado-2.jpg","resultado-3.jpg","resultado-4.png"]:
    src = ROOT / filename
    with Image.open(src) as original:
        im = ImageOps.exif_transpose(original)
        im = im.convert("RGBA" if "A" in im.getbands() or "transparency" in im.info else "RGB")
        widths = sorted({min(w,im.width) for w in ([480,800,1200,1920] if filename.startswith("hero") else [400,720,1080])})
        candidates = []
        for w in widths:
            h = round(im.height*w/im.width)
            target = DEST / f"{src.stem}-{w}.webp"
            options = {"quality":88 if filename.startswith("resultado") else 86,"method":6}
            if original.info.get("icc_profile"):
                options["icc_profile"] = original.info["icc_profile"]
            im.resize((w,h),Image.Resampling.LANCZOS).save(target,"WEBP",**options)
            candidates.append((target.name,w,target.stat().st_size))
        sizes = "(max-width: 996px) calc(100vw - 36px), 960px" if filename.startswith("hero") else "(max-width: 380px) 88vw, (max-width: 760px) 82vw, (max-width: 1156px) 33vw, 363px"
        srcset = ", ".join(f"{n} {w}w" for n,w,b in candidates)
        pattern = r'<img\b[^>]*\bsrc="' + re.escape(filename) + r'"[^>]*>'
        matches = list(re.finditer(pattern,html))
        assert len(matches)==1,filename
        tag = re.sub(r'\s(?:width|height)="\d+"',"",matches[0].group())
        tag = tag[:-1] + f' width="{im.width}" height="{im.height}">'
        html = html[:matches[0].start()] + f'<picture><source type="image/webp" srcset="{srcset}" sizes="{sizes}">{tag}</picture>' + html[matches[0].end():]
        report.append({"original":filename,"original_bytes":src.stat().st_size,"variants":[{"path":n,"width":w,"bytes":b} for n,w,b in candidates]})
html = html.replace("</style>",".portrait picture{position:absolute;inset:0;display:block;width:100%;height:100%}.portrait picture img{width:100%;height:100%}.result picture{display:block;width:100%}.result picture img{width:100%;height:auto;aspect-ratio:4/5;object-fit:cover}</style>",1)
(DEST / "index.html").write_text(html,encoding="utf-8")
(DEST / "image-report.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
print(json.dumps(report,indent=2))
