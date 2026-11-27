"""Cozy Knit: convert raw Blender renders (art/knit_out) into web assets.
  game:  games/cozy-knit/assets/  (plate, cat frames, sprites, layout.json)
  hub:   assets/room/knits/       (per spot: lighting+mask webp, stitch map png) + knits.json
Run with system python:  python art/knit_export.py
"""
import json, os, base64, io
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art", "knit_out")
GAME = os.path.join(ROOT, "games", "cozy-knit", "assets"); HUBK = os.path.join(ROOT, "assets", "room", "knits")
for d in (GAME, HUBK): os.makedirs(d, exist_ok=True)
def rel(p, base): return os.path.relpath(p, base).replace("\\", "/")
def save(im, base, q=82, avif=False, qa=55):
    im.save(base + ".webp", "WEBP", quality=q, method=6)
    if avif: im.save(base + ".avif", "AVIF", quality=qa, speed=4)

def layer_rgba(name, plate_np):
    """Opaque layer render + object mask -> RGBA that reproduces the layer when composited over the plate."""
    L = np.asarray(Image.open(os.path.join(SRC, name + ".png")).convert("RGB")).astype(np.float32)
    m = np.asarray(Image.open(os.path.join(SRC, name + "-mask.png")).convert("RGBA").getchannel("A")).astype(np.float32) / 255
    d = np.abs(L - plate_np).max(axis=2)
    ad = np.clip((d - 3.0) / 14.0, 0, 1)
    ad = np.asarray(Image.fromarray((ad * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
    halo = Image.fromarray((m > 0.02).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(4))
    ad = ad * (np.asarray(halo).astype(np.float32) / 255)
    a = np.maximum(m, ad); a = np.where(a < 0.03, 0, a)
    c = np.clip(plate_np + (L - plate_np) / np.maximum(a, 1e-3)[..., None], 0, 255)
    return Image.fromarray(np.dstack([c, a[..., None] * 255]).astype(np.uint8), "RGBA")

# ---------------------------------------------------------------- game
raw = json.load(open(os.path.join(SRC, "layout-raw.json")))
layout = {}
for fr, f in raw.items():
    W, H = f["w"], f["h"]
    plate = Image.open(os.path.join(SRC, f"plate-{fr}.png")).convert("RGB"); plate_np = np.asarray(plate).astype(np.float32)
    save(plate, os.path.join(GAME, f"plate-{fr}"), q=84, avif=True, qa=62)
    tiny = plate.resize((max(8, W // 60), max(8, H // 60)), Image.LANCZOS)
    b = io.BytesIO(); tiny.save(b, "WEBP", quality=40)
    names = [f"cat-{i}-{fr}" for i in list(range(6)) + ["purr", "bat1", "bat2"]]
    ims = {n: layer_rgba(n, plate_np) for n in names}
    bb = None
    for im in ims.values():
        b2 = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
        if b2: bb = b2 if bb is None else (min(bb[0], b2[0]), min(bb[1], b2[1]), max(bb[2], b2[2]), max(bb[3], b2[3]))
    pad = 6; bb = (max(0, bb[0]-pad), max(0, bb[1]-pad), min(W, bb[2]+pad), min(H, bb[3]+pad))
    frames = {}
    for n, im in ims.items():
        key = n[4:-len(fr)-1]
        save(im.crop(bb), os.path.join(GAME, n), q=84); frames[key] = f"assets/{n}.webp"
    layout[fr] = {
        "w": W, "h": H, "placeholder": "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode(),
        "plate": {"avif": f"assets/plate-{fr}.avif", "webp": f"assets/plate-{fr}.webp"},
        "window": f["window"], "lamp": f["lamp"], "steam": f["steam"], "ball": f["ball"], "seat": f["seat"],
        "cat": {"x": bb[0]/W, "y": bb[1]/H, "w": (bb[2]-bb[0])/W, "h": (bb[3]-bb[1])/H, "frames": [frames[str(i)] for i in range(6)],
                "purr": frames["purr"], "bat": [frames["bat1"], frames["bat2"]]},
    }
json.dump(layout, open(os.path.join(GAME, "layout.json"), "w"), indent=1)

def sprite(name, size=None, q=88):
    im = Image.open(os.path.join(SRC, name + ".png")).convert("RGBA")
    bb = im.getchannel("A").point(lambda a: 255 if a > 4 else 0).getbbox()
    if name != "stitch": im = im.crop(bb)  # the stitch keeps its tile framing
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(os.path.join(GAME, name + ".webp"), "WEBP", quality=q, method=6)
    return im.size
sizes = {"stitch": sprite("stitch", (128, 128), q=90), "ball": sprite("ball"), "needle": sprite("needle")}
print("sprites", sizes)

# ---------------------------------------------------------------- hub knit spots
def fill_holes(rgb, valid, alpha, iters=6):
    """Spread stitch-map values into antialiased edge pixels that the 1-sample map pass missed."""
    rgb = rgb.copy(); valid = valid.copy()
    for _ in range(iters):
        need = (alpha > 0) & ~valid
        if not need.any(): break
        acc = np.zeros_like(rgb); cnt = np.zeros(valid.shape, np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sv = np.roll(valid, (dy, dx), (0, 1)); sr = np.roll(rgb, (dy, dx), (0, 1))
            acc += sr * sv[..., None]; cnt += sv
        take = need & (cnt > 0)
        rgb[take] = acc[take] / cnt[take][:, None]; valid = valid | take
    return rgb

kraw = json.load(open(os.path.join(SRC, "hub-knits-raw.json")))
knits = {}
for fr, spots in kraw.items():
    knits[fr] = {}
    for sid, s in spots.items():
        sh = Image.open(os.path.join(SRC, f"knit-{sid}-{fr}.png")).convert("RGB")
        W, H = sh.size
        a = np.asarray(Image.open(os.path.join(SRC, f"knit-{sid}-{fr}-mask.png")).getchannel("A"))
        mp = np.asarray(Image.open(os.path.join(SRC, f"knit-{sid}-{fr}-map.png")).convert("RGBA")).astype(np.float32)
        box = Image.fromarray((a > 3).astype(np.uint8) * 255).getbbox()
        if not box: print("  (not visible)", sid, fr); continue
        x0, y0, x1, y1 = max(0, box[0]-2), max(0, box[1]-2), min(W, box[2]+2), min(H, box[3]+2)
        shade = np.dstack([np.asarray(sh), a])[y0:y1, x0:x1]
        Image.fromarray(shade.astype(np.uint8), "RGBA").save(os.path.join(HUBK, f"{sid}-{fr}.webp"), "WEBP", quality=86, method=6)
        rg = fill_holes(mp[..., :3], mp[..., 3] > 200, a)[y0:y1, x0:x1]
        rg[..., 2] = 0
        Image.fromarray(np.clip(rg, 0, 255).astype(np.uint8), "RGB").save(os.path.join(HUBK, f"{sid}-{fr}-map.png"), optimize=True)
        knits[fr][sid] = {"x": x0/W, "y": y0/H, "w": (x1-x0)/W, "h": (y1-y0)/H, "grid": s["grid"],
                          "shade": f"assets/room/knits/{sid}-{fr}.webp", "map": f"assets/room/knits/{sid}-{fr}-map.png"}
json.dump(knits, open(os.path.join(ROOT, "assets", "room", "knits.json"), "w"), indent=1)

tot = 0
for d in (GAME, HUBK):
    for n in sorted(os.listdir(d)):
        k = os.path.getsize(os.path.join(d, n)); tot += k; print(f"  {rel(os.path.join(d, n), ROOT):55s} {k//1024:5d} KB")
print("total KB", tot // 1024)
