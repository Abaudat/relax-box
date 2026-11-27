# Relax Box — Cozy Knit pieces in the hub room. For each spot and framing renders:
#   knit-<id>-<fr>.png        opaque room render with the piece in plain white yarn (lighting / shading)
#   knit-<id>-<fr>-mask.png   alpha mask of the piece (everything else held out)
#   knit-<id>-<fr>-map.png    stitch map: R = u (column), G = v (row, 0 = top), raw values
# Headless:  RB_OUT=<dir> blender -b --factory-startup -P art/hub_knits.py
import bpy, bmesh, math, os, json
import numpy as np
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.refresh_devices()
for d in prefs.devices: d.use = (d.type == 'OPTIX')
exec(open(r"D:\Projects\relax-box\art\build_room.py").read(), {"__name__": "__main__"})
C = bpy.context; D = bpy.data; scene = C.scene
rb = bpy.app.driver_namespace['rb']; M = rb['M']
OUT = os.environ.get("RB_OUT") or r"D:\Projects\relax-box\art\knit_out"
os.makedirs(OUT, exist_ok=True)
SAMPLES = int(os.environ.get("SAMPLES", 192)); PCT = int(os.environ.get("PCT", 100))
KN = D.collections.new("HubKnits"); scene.collection.children.link(KN)

# ---------------------------------------------------------------- stitch heightmap tile (one knit "V")
TS = 64
yy, xx = np.mgrid[0:TS, 0:TS] / TS
h = np.zeros((TS, TS))
for s in (-1, 1):
    cx, cy, a = 0.5 + s*0.23, 0.5, math.radians(28)*s
    dx, dy = xx - cx, yy - cy
    u = dx*math.cos(a) + dy*math.sin(a); v = -dx*math.sin(a) + dy*math.cos(a)
    h = np.maximum(h, np.clip(1 - (u/0.2)**2 - (v/0.48)**2, 0, 1) ** 0.5)
img = D.images.new("StitchTile", TS, TS, float_buffer=True)
px = np.dstack([h, h, h, np.ones_like(h)])[::-1].astype(np.float32)  # image rows go bottom-up
img.pixels.foreach_set(px.ravel())

def knit_mat(name, gw, gh):
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.8, 0.8, 0.8, 1); b.inputs["Roughness"].default_value = 1.0
    b.inputs["Sheen Weight"].default_value = 0.8; b.inputs["Sheen Roughness"].default_value = 0.4
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (gw, gh, 1)
    tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = img; tx.interpolation = 'Linear'
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.7; bump.inputs["Distance"].default_value = 0.004
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], tx.inputs["Vector"])
    nt.links.new(tx.outputs["Color"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    # stitch-map variant: emits raw UV (v flipped so 0 = top row)
    e = D.materials.new(name + "_map"); e.use_nodes = True; nt = e.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ"); comb = nt.nodes.new("ShaderNodeCombineXYZ")
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = 1.0
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tc.outputs["UV"], sep.inputs[0]); nt.links.new(sep.outputs["X"], comb.inputs["X"])
    nt.links.new(sep.outputs["Y"], inv.inputs[1]); nt.links.new(inv.outputs[0], comb.inputs["Y"])
    nt.links.new(comb.outputs[0], em.inputs["Color"]); nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m, e

def grid_obj(name, nu, nv, pos, uv, mats, solid=0.006):
    """Mesh from a (nu+1)x(nv+1) grid: pos(i/nu, j/nv) -> world Vector, uv(i/nu, j/nv) -> (u, v_up)."""
    me = D.meshes.new(name); bm = bmesh.new(); vs = {}
    for j in range(nv + 1):
        for i in range(nu + 1):
            vs[i, j] = bm.verts.new(pos(i/nu, j/nv))
    ul = bm.loops.layers.uv.new("UVMap")
    for j in range(nv):
        for i in range(nu):
            f = bm.faces.new((vs[i, j], vs[i+1, j], vs[i+1, j+1], vs[i, j+1]))
            for lp, (a, b) in zip(f.loops, ((i, j), (i+1, j), (i+1, j+1), (i, j+1))):
                lp[ul].uv = uv(a/nu, b/nv)
    bm.to_mesh(me); bm.free()
    o = D.objects.new(name, me); KN.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    o.data.materials.append(mats[0]); o["mats"] = [mats[0].name, mats[1].name]
    if solid:
        s = o.modifiers.new("Sol", 'SOLIDIFY'); s.thickness = solid; s.offset = 0
    return o

SPOTS = {}
# ---------------------------------------------------------------- mug cozy: sleeve around the mug, gap at the handle (+x)
mug = D.objects["Mug"].location.copy()  # centre of the mug body
GAP = math.radians(32)
mats = knit_mat("KnitMugcozy", 14, 8)
def cozy_pos(u, v):
    a = GAP + u * (math.tau - 2*GAP)
    return mug + Vector((0.081*math.cos(a), 0.081*math.sin(a), -0.062 + v*0.118))
SPOTS['mugcozy'] = dict(objs=[grid_obj("Mugcozy", 42, 6, cozy_pos, lambda u, v: (1 - u, v), mats, solid=0.008)], grid=(14, 8))

# ---------------------------------------------------------------- coaster: square under the mug
mats = knit_mat("KnitCoaster", 12, 12)
tz = D.objects["TableTop"].location.z + 0.026
rot = Matrix.Rotation(math.radians(20), 3, 'Z'); cc = Vector((mug.x - 0.035, mug.y + 0.035, tz))
def coaster_pos(u, v): return cc + rot @ Vector(((u - 0.5)*0.23, (v - 0.5)*0.23, 0.002))
SPOTS['coaster'] = dict(objs=[grid_obj("Coaster", 12, 12, coaster_pos, lambda u, v: (u, v), mats, solid=0.006)], grid=(12, 12))

# ---------------------------------------------------------------- window bunting: 5 pennants on a sagging string
WX0, WX1, WZ0, WZ1 = rb['window']; WY = 4.0 - 0.13
mats = knit_mat("KnitBunting", 40, 8)
def string_pt(t):
    return Vector((WX0 - 0.06 + t*(WX1 - WX0 + 0.12), WY, WZ1 - 0.06 - 0.14*4*t*(1 - t)))
objs = []
for k in range(5):
    t0, t1 = (k + 0.08) / 5, (k + 0.92) / 5
    a, b = string_pt(t0), string_pt(t1)
    def pen_pos(u, v, a=a, b=b):
        top = a.lerp(b, 0.5 + (u - 0.5)*(1 - v))  # pennant narrows to a point
        return top + Vector((0, -0.01*math.sin(v*math.pi), -v*0.27))
    def pen_uv(u, v, k=k): return ((k*8 + 4 + (u - 0.5)*8*(1 - v)) / 40, 1 - v)
    objs.append(grid_obj(f"Pennant{k}", 8, 8, pen_pos, pen_uv, mats, solid=0.005))
cu = D.curves.new("BuntingString", 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.006
sp = cu.splines.new('POLY'); sp.points.add(20)
for i in range(21):
    p = string_pt(i/20); sp.points[i].co = (p.x, p.y, p.z + 0.004, 1)
so = D.objects.new("BuntingString", cu); KN.objects.link(so); cu.materials.append(M['paper'])
SPOTS['bunting'] = dict(objs=objs, extra=[so], grid=(40, 8))

# ---------------------------------------------------------------- scarf: draped over the chair's right-hand arm (local -x)
arm = D.objects["ArmchairRoot"]; AW = arm.matrix_world
mats = knit_mat("KnitScarf", 10, 44)
path = [Vector(p) for p in ((-0.72, 0.0, 0.3), (-0.7, 0.02, 0.6), (-0.66, 0.0, 0.79), (-0.55, -0.02, 0.81), (-0.44, 0.0, 0.79), (-0.41, 0.03, 0.7), (-0.3, 0.05, 0.69), (-0.18, 0.1, 0.69))]
seg = [0]
for i in range(1, len(path)): seg.append(seg[-1] + (path[i] - path[i-1]).length)
def along(t):
    d = t * seg[-1]
    for i in range(1, len(seg)):
        if d <= seg[i] or i == len(seg) - 1:
            f = (d - seg[i-1]) / max(1e-6, seg[i] - seg[i-1]); return path[i-1].lerp(path[i], min(1, f))
def scarf_pos(u, v):
    p = along(1 - v); return AW @ (p + Vector((0, (u - 0.5)*0.24, 0.012)))
SPOTS['scarf'] = dict(objs=[grid_obj("Scarf", 10, 60, scarf_pos, lambda u, v: (u, v), mats, solid=0.01)], grid=(10, 44))

# ---------------------------------------------------------------- cat blanket: on the seat cushion, front edge draping down
cat_rot = Matrix.Rotation(math.radians(-8), 3, 'Z')
mats = knit_mat("KnitBlanket", 22, 22)
def blanket_pos(u, v):
    x = (u - 0.5) * 0.74; y = 0.42 - (1 - v) * 0.7  # v = 1 is the front edge (towards the camera)
    z = 0.668 + 0.008*math.sin(u*9 + v*5)
    if y > 0.38:  # drape over the cushion's front edge
        d = y - 0.38; y = 0.38 + 0.04*min(1, d/0.04); z -= max(0, d - 0.02)
    p = cat_rot @ Vector((x, y, z)) + Vector((-0.02, 0.06, 0))
    return AW @ p
SPOTS['blanket'] = dict(objs=[grid_obj("Blanket", 44, 44, blanket_pos, lambda u, v: (u, 1 - v), mats, solid=0.008)], grid=(22, 22))
for sname in SPOTS:
    for o in SPOTS[sname]['objs'] + SPOTS[sname].get('extra', []): o.hide_render = True

# ---------------------------------------------------------------- render
def proj(co):
    v = world_to_camera_view(scene, scene.camera, Vector(co)); return (v.x, 1 - v.y)
ALL_KNIT = [o for s in SPOTS.values() for o in s['objs'] + s.get('extra', [])]
BOXES = list(D.collections["Boxes"].objects) + list(D.collections["Fillers"].objects)
TAIL = D.objects["CatTail"]
def reset():
    for o in D.objects:
        o.is_holdout = False
        if o.type in ('MESH', 'CURVE', 'META'): o.hide_render = False
    for o in ALL_KNIT + BOXES + [D.objects["WinCut"], TAIL]: o.hide_render = True
def render(path, samples, transparent, raw=False):
    scene.render.film_transparent = transparent; scene.cycles.samples = samples; scene.cycles.seed = 0
    scene.render.resolution_percentage = PCT
    scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    scene.render.image_settings.color_depth = '8'
    vt = scene.view_settings.view_transform; ex = scene.view_settings.exposure; dn = scene.cycles.use_denoising; fw = scene.cycles.filter_width
    if raw:
        scene.view_settings.view_transform = 'Raw'; scene.view_settings.exposure = 0; scene.cycles.use_denoising = False
        scene.cycles.filter_width = 0.01; scene.render.dither_intensity = 0
    scene.render.filepath = path; bpy.ops.render.render(write_still=True)
    scene.view_settings.view_transform = vt; scene.view_settings.exposure = ex; scene.cycles.use_denoising = dn; scene.cycles.filter_width = fw
    scene.render.dither_intensity = 1

def bbox(objs):
    xs, ys = [], []
    dg = C.evaluated_depsgraph_get()
    for o in objs:
        oe = o.evaluated_get(dg); me = oe.to_mesh() if o.type == 'MESH' else None
        if me is None: continue
        for v in me.vertices:
            p = proj(oe.matrix_world @ v.co); xs.append(p[0]); ys.append(p[1])
        oe.to_mesh_clear()
    return [min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)]

layout = {}
for fr in (os.environ.get("FRAMINGS") or "portrait,landscape").split(","):
    rb['set_framing'](fr); C.view_layer.update()
    rb['set_breath'](0.75); rb['set_tail'](0.0)
    layout[fr] = {}
    for sid in (os.environ.get("SPOTS") or ",".join(SPOTS)).split(","):
        s = SPOTS[sid]; objs = s['objs']; extra = s.get('extra', [])
        # 1. lighting: plain white yarn in the room
        reset()
        for o in objs + extra: o.hide_render = False
        for o in objs: o.data.materials[0] = D.materials[o["mats"][0]]
        render(os.path.join(OUT, f"knit-{sid}-{fr}.png"), SAMPLES, False)
        # 2. mask: the piece only (string included), everything else held out
        keep = {o.name for o in objs + extra}
        for o in D.objects:
            if o.type in ('MESH', 'CURVE', 'META') and not o.hide_render and o.name not in keep: o.is_holdout = True
        render(os.path.join(OUT, f"knit-{sid}-{fr}-mask.png"), 32, True)
        # 3. stitch map: raw UV emission, the string held out
        for o in extra: o.is_holdout = True
        for o in objs: o.data.materials[0] = D.materials[o["mats"][1]]
        render(os.path.join(OUT, f"knit-{sid}-{fr}-map.png"), 1, True, raw=True)
        for o in objs: o.data.materials[0] = D.materials[o["mats"][0]]
        layout[fr][sid] = {"bbox": bbox(objs + extra), "grid": s['grid'], "w": scene.render.resolution_x, "h": scene.render.resolution_y}
    reset()
json.dump(layout, open(os.path.join(OUT, "hub-knits-raw.json"), "w"), indent=1)
print("HUB KNITS DONE")
