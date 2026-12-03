"""Download Carine's images from her Readymag site (or use Drive originals already in scripts/raw) and save web-sized WebP copies.

Output: public/img/<project>/<nn>.webp (max 2000 px wide) and <nn>-sm.webp (max 900 px wide),
plus public/img/manifest.json with the width and height of each image.
Run: python3 -I scripts/fetch_images.py
"""
import io, json, pathlib, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = "https://i-p.rmcdn.net/65fc0e15a21f320036fb7891/"
pages = json.loads((ROOT / "scripts/images.json").read_text())
raw_dir = ROOT / "scripts/raw"   # originals, kept out of public/
out_dir = ROOT / "public/img"

def job(args):
    project, i, path = args
    url = BASE + path.replace("/", "/image-", 1)
    # a raw file of any type wins: some Readymag originals were replaced by Carine's Drive files
    raw = next((raw_dir / project).glob(f"{i:02d}.*"), raw_dir / project / f"{i:02d}{pathlib.Path(path).suffix}")
    raw.parent.mkdir(parents=True, exist_ok=True)
    if not raw.exists():
        with urllib.request.urlopen(url, timeout=60) as r:
            raw.write_bytes(r.read())
    im = Image.open(raw)
    im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
    dst = out_dir / project
    dst.mkdir(parents=True, exist_ok=True)
    for suffix, maxw in (("", 2000), ("-sm", 900)):
        c = im.copy()
        if c.width > maxw:
            c = c.resize((maxw, round(c.height * maxw / c.width)), Image.LANCZOS)
        c.save(dst / f"{i:02d}{suffix}.webp", "WEBP", quality=82, method=5)
    return project, i, im.width, im.height

tasks = [(p, i, path) for p, lst in pages.items() for i, path in enumerate(lst)]
manifest = {}
with ThreadPoolExecutor(12) as ex:
    for project, i, w, h in ex.map(job, tasks):
        manifest.setdefault(project, {})[f"{i:02d}"] = [w, h]
(out_dir / "manifest.json").write_text(json.dumps(manifest, indent=1, sort_keys=True))
print("done", len(tasks), "images")
