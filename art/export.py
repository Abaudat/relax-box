"""Convert raw Blender renders (art/out) into web assets + layout.json.
Run with system python:  python art/export.py
"""
import json, os, base64, io
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get("RB_OUT") or os.path.join(ROOT, "art", "final")
ROOM = os.path.join(ROOT, "assets", "room"); BOXES = os.path.join(ROOT, "assets", "boxes"); MEDIA = os.path.join(ROOT, "media")
for d in (ROOM, BOXES, MEDIA): os.makedirs(d, exist_ok=True)
raw = json.load(open(os.path.join(OUT, "layout-raw.json")))
GAMES = ["purrdozer", "coin-matsuri"]

def save(im, base, q_webp=82, q_avif=55, avif=False):
    im.save(base + ".webp", "WEBP", quality=q_webp, method=6)
    if avif: im.save(base + ".avif", "AVIF", quality=q_avif, speed=4)


def layer_rgba(name, plate_np):
    """Opaque layer render + object mask -> RGBA that reproduces the layer exactly when composited over the plate."""
    L = np.asarray(Image.open(os.path.join(OUT, name + ".png")).convert("RGB")).astype(np.float32)
    m = np.asarray(Image.open(os.path.join(OUT, name + "-mask.png")).convert("RGBA").getchannel("A")).astype(np.float32) / 255
    d = np.abs(L - plate_np).max(axis=2)
    ad = np.clip((d - 3.0) / 14.0, 0, 1)
    ad = np.asarray(Image.fromarray((ad * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
    # only accept differences (shadows, bounce) in a halo around the object itself
    halo = Image.fromarray((m > 0.02).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(4))
    ad = ad * (np.asarray(halo).astype(np.float32) / 255)
    a = np.maximum(m, ad)
    a = np.where(a < 0.03, 0, a)
    safe = np.maximum(a, 1e-3)[..., None]
    c = np.clip(plate_np + (L - plate_np) / safe, 0, 255)
    out = np.dstack([c, a[..., None] * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")

def rel(p): return os.path.relpath(p, ROOT).replace("\\", "/")

layout, placeholders = {}, {}
for fr, f in raw.items():
    W, H = f["w"], f["h"]
    plate = Image.open(os.path.join(OUT, f"plate-{fr}.png")).convert("RGB"); plate_np = np.asarray(plate).astype(np.float32)
    save(plate, os.path.join(ROOM, f"plate-{fr}"), q_webp=86, q_avif=66, avif=True)
    # tiny blurred placeholder
    tiny = plate.resize((max(8, W // 60), max(8, H // 60)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))
    b = io.BytesIO(); tiny.save(b, "WEBP", quality=40); placeholders[fr] = "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()
    # slot-0 crop for boxes / fillers
    x, y, w, h = f["_slot0"]; box = (round(x*W), round(y*H), round((x+w)*W), round((y+h)*H))
    for gid in GAMES:
        im = layer_rgba(f"box-{gid}-{fr}", plate_np).crop(box)
        save(im, os.path.join(BOXES, f"{gid}-{fr}"), q_webp=88)
    fillers = []
    k = 0
    while os.path.exists(os.path.join(OUT, f"filler-{k}-{fr}.png")):
        im = layer_rgba(f"filler-{k}-{fr}", plate_np).crop(box)
        save(im, os.path.join(ROOM, f"filler-{k}-{fr}"), q_webp=85); fillers.append(rel(os.path.join(ROOM, f"filler-{k}-{fr}.webp"))); k += 1
    # cat frames: crop to union of alpha bboxes
    names = sorted(n for n in os.listdir(OUT) if n.startswith("cat-") and n.endswith(f"-{fr}.png"))
    ims = {n: layer_rgba(n[:-4], plate_np) for n in names}
    bb = None
    for im in ims.values():
        b2 = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
        if b2: bb = b2 if bb is None else (min(bb[0], b2[0]), min(bb[1], b2[1]), max(bb[2], b2[2]), max(bb[3], b2[3]))
    pad = 6; bb = (max(0, bb[0]-pad), max(0, bb[1]-pad), min(W, bb[2]+pad), min(H, bb[3]+pad))
    frames, purr = [], None
    for n, im in ims.items():
        base = os.path.join(ROOM, n[:-4]); save(im.crop(bb), base, q_webp=85)
        if "purr" in n: purr = rel(base + ".webp")
        else: frames.append(rel(base + ".webp"))
    frames.sort()
    layout[fr] = {
        "w": W, "h": H,
        "plate": {"avif": rel(os.path.join(ROOM, f"plate-{fr}.avif")), "webp": rel(os.path.join(ROOM, f"plate-{fr}.webp"))},
        "window": f["window"], "lamp": f["lamp"], "steam": f["steam"],
        "cat": {"x": bb[0]/W, "y": bb[1]/H, "w": (bb[2]-bb[0])/W, "h": (bb[3]-bb[1])/H, "frames": frames, "purr": purr},
        "slots": f["slots"],
        "box": "assets/boxes/{id}-" + fr + ".webp",
        "fillers": fillers,
    }

json.dump(layout, open(os.path.join(ROOM, "layout.json"), "w"), indent=1)
json.dump(placeholders, open(os.path.join(ROOM, "placeholder.json"), "w"))
# README hero: landscape plate composited with boxes/fillers
if "landscape" in raw:
    f = layout["landscape"]; hero = Image.open(os.path.join(OUT, "plate-landscape.png")).convert("RGBA"); W, H = hero.size
    for i, s in enumerate(f["slots"]):
        p = os.path.join(ROOT, f["box"].replace("{id}", GAMES[i])) if i < len(GAMES) else os.path.join(ROOT, f["fillers"][(i - len(GAMES)) % len(f["fillers"])])
        im = Image.open(p).convert("RGBA").resize((round(s["w"]*W), round(s["h"]*H)))
        hero.alpha_composite(im, (round(s["x"]*W), round(s["y"]*H)))
    cat = Image.open(os.path.join(ROOT, f["cat"]["frames"][0])).convert("RGBA"); hero.alpha_composite(cat, (round(f["cat"]["x"]*W), round(f["cat"]["y"]*H)))
    hero.convert("RGB").resize((1280, 720), Image.LANCZOS).save(os.path.join(MEDIA, "room.webp"), "WEBP", quality=82)
    hero.convert("RGB").save(os.path.join(OUT, "composite-landscape.png"))
if "portrait" in raw:
    f = layout["portrait"]; comp = Image.open(os.path.join(OUT, "plate-portrait.png")).convert("RGBA"); W, H = comp.size
    for i, s in enumerate(f["slots"]):
        p = os.path.join(ROOT, f["box"].replace("{id}", GAMES[i])) if i < len(GAMES) else os.path.join(ROOT, f["fillers"][(i - len(GAMES)) % len(f["fillers"])])
        im = Image.open(p).convert("RGBA").resize((round(s["w"]*W), round(s["h"]*H)))
        comp.alpha_composite(im, (round(s["x"]*W), round(s["y"]*H)))
    cat = Image.open(os.path.join(ROOT, f["cat"]["frames"][0])).convert("RGBA"); comp.alpha_composite(cat, (round(f["cat"]["x"]*W), round(f["cat"]["y"]*H)))
    comp.convert("RGB").save(os.path.join(OUT, "composite-portrait.png"))

tot = 0
for d in (ROOM, BOXES):
    for n in os.listdir(d):
        tot += os.path.getsize(os.path.join(d, n))
print("assets KB:", tot // 1024)
for d in (ROOM, BOXES):
    for n in sorted(os.listdir(d)): print(f"  {n:40s} {os.path.getsize(os.path.join(d, n))//1024:5d} KB")
