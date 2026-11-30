# Relax Box — builds game boxes + shelf fillers and renders every web layer.
# Assumes build_room.py has been executed (uses bpy.app.driver_namespace['rb']).
import bpy, bmesh, math, os, json, random
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

C = bpy.context; D = bpy.data; scene = C.scene
rb = bpy.app.driver_namespace['rb']
M = rb['M']; SLOTS = rb['SLOTS']; SLOT_W = rb['SLOT_W']; SHELF_Z = rb['SHELF_Z']; SY = rb['SY']
ART = r"D:\Projects\relax-box\art"
OUT = os.environ.get("RB_OUT") or os.path.join(ART, "out")  # raw PNG renders; converted to webp/avif by export.py
os.makedirs(OUT, exist_ok=True)

BOXES = D.collections["Boxes"]; FILL = D.collections["Fillers"]
for c in (BOXES, FILL):
    for o in list(c.objects): D.objects.remove(o, do_unlink=True)

def hexcol(h):
    h = h.lstrip('#'); r, g, b = (int(h[i:i+2], 16)/255 for i in (0, 2, 4))
    f = lambda c: c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
    return (f(r), f(g), f(b), 1)

def mat(name, color, rough=0.6):
    m = D.materials.get(name) or D.materials.new(name)
    m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexcol(color); b.inputs["Roughness"].default_value = rough
    return m

def img_mat(name, path):
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = D.images.load(path, check_existing=True)
    nt.links.new(tex.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.35
    b.inputs["Coat Weight"].default_value = 0.3
    return m

def put(o, coll):
    for uc in list(o.users_collection): uc.objects.unlink(o)
    coll.objects.link(o); return o

def rbox(name, size, loc, m, coll, bev=0.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = C.active_object; o.name = name; o.scale = size; bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(m)
    if bev:
        bm = o.modifiers.new("Bevel", 'BEVEL'); bm.width = bev; bm.segments = 3
    for p in o.data.polygons: p.use_smooth = True
    return put(o, coll)

def rcyl(name, r, h, loc, m, coll, r2=None, rot=(0, 0, 0)):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=h, location=loc, rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=r, radius2=r2, depth=h, location=loc, rotation=rot)
    o = C.active_object; o.name = name; o.data.materials.append(m)
    bm = o.modifiers.new("Bevel", 'BEVEL'); bm.width = 0.008; bm.segments = 2
    for p in o.data.polygons: p.use_smooth = True
    return put(o, coll)

def rsphere(name, r, loc, m, coll, scale=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=r, location=loc, rotation=rot)
    o = C.active_object; o.name = name; o.scale = scale; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return put(o, coll)

# slot 0 = top row, left column. Everything is modelled there; ortho camera makes it valid for any slot.
REF = 4  # middle slot: no side panels or vines nearby
S0 = SLOTS[REF]; SX, SYY, SZ = S0[0], S0[1], S0[2]
ROW_H = SHELF_Z[1] - SHELF_Z[0] - 0.05  # clear height between boards
SLOT_D = 0.36

# ---------------------------------------------------------------- game boxes
GAMES = {
    'purrdozer': dict(body="#e9a94f", trim="#f5e9d7", cover=os.path.join(ART, "covers", "purrdozer.png")),
    'coin-matsuri': dict(body="#e98a7a", trim="#f5e9d7", cover=os.path.join(ART, "covers", "coin-matsuri.png")),
}
def make_game_box(gid, spec):
    parts = []
    bw, bd, bh = SLOT_W*0.8, 0.2, 0.47
    cx, cy, z0 = SX, SYY - 0.02, SZ
    body = rbox(f"Box_{gid}", (bw, bd, bh), (cx, cy, z0 + bh/2), mat(f"BoxBody_{gid}", spec['body'], 0.55), BOXES, bev=0.025)
    lid = rbox(f"BoxLid_{gid}", (bw + 0.02, bd + 0.02, 0.09), (cx, cy, z0 + bh - 0.04), mat(f"BoxLid_{gid}", spec['body'], 0.5), BOXES, bev=0.02)
    # cover picture on the front face (-y)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(cx, cy - bd/2 - 0.012, z0 + bh*0.47), rotation=(math.radians(90), 0, 0))
    cov = C.active_object; cov.name = f"BoxCover_{gid}"; cov.scale = (bw*0.78, bw*0.78, 1)
    cov.data.materials.append(img_mat(f"Cover_{gid}", spec['cover'])); put(cov, BOXES)
    frame = rbox(f"BoxCoverFrame_{gid}", (bw*0.86, 0.012, bw*0.86), (cx, cy - bd/2 - 0.004, z0 + bh*0.47), mat(f"BoxTrim_{gid}", spec['trim'], 0.6), BOXES, bev=0.006)
    # little ribbon tag
    rbox(f"BoxTag_{gid}", (bw*0.5, 0.012, 0.05), (cx, cy - bd/2 - 0.006, z0 + bh - 0.04), mat(f"BoxTrim_{gid}", spec['trim'], 0.6), BOXES, bev=0.006)
    return [o for o in BOXES.objects if o.name.endswith(gid)]

for gid, spec in GAMES.items(): make_game_box(gid, spec)

# ---------------------------------------------------------------- fillers (decorations for empty slots)
BOOKS = [m for m in D.materials if m.name.startswith("Book")]
def filler_books(k, seed, lean=True):
    r = random.Random(seed); objs = []
    x = SX - SLOT_W/2 + 0.06
    xmax = SX + SLOT_W/2 - (0.16 if lean else 0.06)
    while x < xmax:
        w = r.uniform(0.045, 0.075); h = r.uniform(0.33, 0.46)
        if x + w > xmax: break
        objs.append(rbox(f"F{k}_book", (w, 0.22, h), (x + w/2, SYY, SZ + h/2), r.choice(BOOKS), FILL, bev=0.007))
        x += w + 0.003
    if lean:
        h = 0.4
        objs.append(rbox(f"F{k}_lean", (0.06, 0.22, h), (x + 0.12, SYY, SZ + h/2 - 0.03), r.choice(BOOKS), FILL, bev=0.007, rot=(0, math.radians(-22), 0)))
    return objs
def filler_plant(k):
    o = [rcyl(f"F{k}_pot", 0.1, 0.16, (SX, SYY, SZ + 0.08), M['ceramic'], FILL, r2=0.085)]
    for i in range(10):
        a = i / 10 * math.tau; rr = 0.04 + 0.03*(i % 2)
        o.append(rsphere(f"F{k}_leaf{i}", 0.07, (SX + rr*math.cos(a), SYY + rr*math.sin(a)*0.6, SZ + 0.24 + 0.05*(i % 3)), M['leaf'] if i % 2 else M['leaf2'], FILL, scale=(1, 0.5, 1.4), rot=(0.5*math.cos(a), 0.5*math.sin(a), a)))
    return o
def filler_stack(k):
    o = []; z = SZ
    for i, (w, h) in enumerate(((0.42, 0.06), (0.38, 0.05), (0.4, 0.055))):
        o.append(rbox(f"F{k}_flat{i}", (w, 0.24, h), (SX - 0.02 + 0.015*i, SYY, z + h/2), BOOKS[(i*3 + 1) % len(BOOKS)], FILL, bev=0.007, rot=(0, 0, math.radians(4 - 4*i))))
        z += h
    o.append(rcyl(f"F{k}_jar", 0.06, 0.13, (SX + 0.05, SYY, z + 0.065), M['ceramicT'], FILL, r2=0.05))
    o.append(rsphere(f"F{k}_jarlid", 0.05, (SX + 0.05, SYY, z + 0.14), M['ceramic'], FILL, scale=(1, 1, 0.45)))
    return o
def filler_vase(k):
    o = [rcyl(f"F{k}_vase", 0.075, 0.24, (SX - 0.12, SYY, SZ + 0.12), M['ceramic2'], FILL, r2=0.045)]
    for i in range(3):
        o.append(rcyl(f"F{k}_stem{i}", 0.006, 0.22, (SX - 0.12 + 0.02*(i - 1), SYY, SZ + 0.33), M['leaf'], FILL, rot=(0, math.radians(12*(i - 1)), 0)))
        o.append(rsphere(f"F{k}_bud{i}", 0.03, (SX - 0.12 + 0.045*(i - 1), SYY, SZ + 0.45), M['blanket2'], FILL))
    o += [rbox(f"F{k}_frame", (0.2, 0.03, 0.25), (SX + 0.12, SYY + 0.05, SZ + 0.125), M['woodL'], FILL, bev=0.01, rot=(math.radians(-8), 0, 0)),
          rbox(f"F{k}_pic", (0.15, 0.005, 0.19), (SX + 0.12, SYY + 0.03, SZ + 0.127), M['ceramicT'], FILL, bev=0, rot=(math.radians(-8), 0, 0))]
    return o
FILLERS = [filler_books(0, 1), filler_plant(1), filler_stack(2), filler_books(3, 9, lean=False), filler_vase(4)]

# ---------------------------------------------------------------- projection helpers
def proj(co):
    v = world_to_camera_view(scene, scene.camera, Vector(co))
    return (v.x, 1 - v.y)
def slot_rect(slot):
    cx, cy, z = slot[0], slot[1], slot[2]
    xs, ys = [], []
    for dx in (-SLOT_W/2, SLOT_W/2):
        for dy in (-SLOT_D/2 - 0.08, SLOT_D/2):
            for dz in (0, ROW_H):
                p = proj((cx + dx, cy + dy, z + dz)); xs.append(p[0]); ys.append(p[1])
    return [min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)]

# ---------------------------------------------------------------- render control
LAYER_OBJS = []  # filled below
def reset_flags():
    for o in D.objects:
        o.is_holdout = False; o.is_shadow_catcher = False
        if o.type in ('MESH', 'CURVE', 'META'): o.hide_render = False
    D.objects["WinCut"].hide_render = True
def hide(objs, flag=True):
    for o in objs: o.hide_render = flag

def render(path, samples, transparent):
    scene.render.film_transparent = transparent
    scene.cycles.samples = samples; scene.cycles.seed = 0; scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    scene.render.filepath = path; bpy.ops.render.render(write_still=True)

def render_layer(objs, name, samples):
    """opaque render of the room + objs  (name.png)  and a crisp object mask (name-mask.png)."""
    reset_flags(); hide(LAYER_OBJS); TAIL.hide_render = True; hide(objs, False)
    render(os.path.join(OUT, name + ".png"), samples, False)
    keep = {o.name for o in objs}
    for o in D.objects:
        if o.type in ('MESH', 'CURVE', 'META') and not o.hide_render and o.name not in keep: o.is_holdout = True
    render(os.path.join(OUT, name + "-mask.png"), 16, True)
    reset_flags()

CAT_OBJS = [o for o in D.collections["Cat"].all_objects]
TAIL = D.objects["CatTail"]
BOX_OBJS = list(BOXES.objects); FILL_OBJS = list(FILL.objects)
LAYER_OBJS = BOX_OBJS + FILL_OBJS

def run(framing, samples=384, layers=True, boxes=True, cats=True):
    rb['set_framing'](framing); C.view_layer.update()
    f = {}
    w, h = scene.render.resolution_x, scene.render.resolution_y
    f['w'], f['h'] = w, h
    # --- plate: room with cat body at min breath, no tail, no boxes/fillers
    reset_flags(); hide(LAYER_OBJS); TAIL.hide_render = True
    rb['set_breath'](0.75); rb['set_tail'](0.0); C.view_layer.update()
    render(os.path.join(OUT, f"plate-{framing}.png"), samples, False)
    wx0, wx1, wz0, wz1 = rb['window']; gy = 4.05
    f['window'] = [proj((wx0, gy, wz1)), proj((wx1, gy, wz1)), proj((wx1, gy, wz0)), proj((wx0, gy, wz0))]
    lx, ly, lz = rb['lamp']; lc = proj((lx, ly, lz)); edge = proj((lx + 0.9, ly - 0.9, lz))
    f['lamp'] = {"x": lc[0], "y": lc[1], "r": abs(edge[0] - lc[0])}
    sx, sy, sz = rb['steam']; sp = proj((sx, sy, sz)); f['steam'] = {"x": sp[0], "y": sp[1]}
    f['slots'] = [dict(zip("xywh", slot_rect(s))) for s in SLOTS]
    f['_slot0'] = slot_rect(SLOTS[REF])
    if not layers: return f
    for gid in (GAMES if boxes else []):
        render_layer([o for o in BOX_OBJS if o.name.endswith(gid)], f"box-{gid}-{framing}", samples)
    for k, objs in (enumerate(FILLERS) if boxes else []):
        render_layer(objs, f"filler-{k}-{framing}", samples)
    # --- cat frames: opaque render with full cat + mask of cat only
    NF = 6
    ears = [D.objects["CatEarL"], D.objects["CatEarR"], D.objects["CatEarInL"], D.objects["CatEarInR"]]
    saved = [o.rotation_euler.copy() for o in ears]
    for i in (list(range(NF)) + ['purr'] if cats else []):
        ph = 0.25 if i == 'purr' else i / NF
        rb['set_breath'](ph); rb['set_tail'](ph)
        if i == 'purr':
            for o in ears: o.rotation_euler.x -= math.radians(10)
        C.view_layer.update()
        reset_flags(); hide(LAYER_OBJS)
        render(os.path.join(OUT, f"cat-{i}-{framing}.png"), samples // 2, False)
        keep = {o.name for o in CAT_OBJS}
        for o in D.objects:
            if o.type in ('MESH', 'CURVE', 'META') and not o.hide_render and o.name not in keep: o.is_holdout = True
        render(os.path.join(OUT, f"cat-{i}-{framing}-mask.png"), 16, True)
    for o, r in zip(ears, saved): o.rotation_euler = r
    rb['set_breath'](0.75); rb['set_tail'](0.0)
    reset_flags(); hide(LAYER_OBJS); scene.render.film_transparent = False
    return f

def run_all(samples=384, layers=True, boxes=True):
    layout = {}
    for fr in ('portrait', 'landscape'):
        layout[fr] = run(fr, samples, layers, boxes)
    with open(os.path.join(OUT, "layout-raw.json"), "w") as fh: json.dump(layout, fh, indent=1)
    return layout
