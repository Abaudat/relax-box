# Relax Box — cozy rainy-evening room. Rebuilds the whole scene from scratch.
# Run inside Blender:  exec(open(r"D:\Projects\relax-box\art\build_room.py").read())
import bpy, bmesh, math, random
from mathutils import Vector, Euler

random.seed(7)
C = bpy.context
D = bpy.data

# ---------------------------------------------------------------- reset
for o in list(D.objects): D.objects.remove(o, do_unlink=True)
for coll in (D.meshes, D.materials, D.lights, D.cameras, D.curves, D.images, D.node_groups):
    for b in list(coll):
        if b.users == 0 or True:
            try: coll.remove(b)
            except Exception: pass
for c in list(D.collections): D.collections.remove(c)
scene = C.scene

def coll(name):
    c = D.collections.get(name) or D.collections.new(name)
    if c.name not in scene.collection.children: scene.collection.children.link(c)
    return c

ROOM = coll("Room"); PROPS = coll("Props"); CAT = coll("Cat"); BOXES = coll("Boxes"); FILL = coll("Fillers"); LIGHTS = coll("Lights")

# ---------------------------------------------------------------- materials
def hexcol(h, a=1.0):
    h = h.lstrip('#'); r, g, b = (int(h[i:i+2], 16)/255 for i in (0, 2, 4))
    f = lambda c: c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
    return (f(r), f(g), f(b), a)

def mat(name, color, rough=0.6, metal=0.0, sheen=0.0, emit=None, emit_str=0.0, coat=0.0, sss=0.0, transmission=0.0, alpha=1.0, noise=0.0, noise_scale=8.0):
    m = D.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexcol(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if sheen: b.inputs["Sheen Weight"].default_value = sheen; b.inputs["Sheen Roughness"].default_value = 0.5
    if coat: b.inputs["Coat Weight"].default_value = coat
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.3, 0.15, 0.1)
        b.inputs["Subsurface Scale"].default_value = 0.05
    if transmission: b.inputs["Transmission Weight"].default_value = transmission
    if emit:
        b.inputs["Emission Color"].default_value = hexcol(emit); b.inputs["Emission Strength"].default_value = emit_str
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
    if noise:
        # subtle colour variation so surfaces don't look flat/CG
        tex = nt.nodes.new("ShaderNodeTexNoise"); tex.inputs["Scale"].default_value = noise_scale; tex.inputs["Detail"].default_value = 4
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        c0 = hexcol(color); ramp.color_ramp.elements[0].color = tuple(x*(1-noise) for x in c0[:3]) + (1,)
        ramp.color_ramp.elements[1].color = tuple(min(1, x*(1+noise*0.6)) for x in c0[:3]) + (1,)
        nt.links.new(tex.outputs["Fac"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    return m

def wood_mat(name, c1, c2, scale=(1, 18, 1), rough=0.55):
    # subtle stretched-noise grain (no wavy bands)
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (scale[0]*2, scale[1]*1.5, scale[2]*2)
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 3.0; n.inputs["Detail"].default_value = 6; n.inputs["Roughness"].default_value = 0.6
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35; ramp.color_ramp.elements[1].position = 0.65
    ramp.color_ramp.elements[0].color = hexcol(c1); ramp.color_ramp.elements[1].color = hexcol(c2)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    return m

M = {}
M['wall']    = mat("Wall", "#c9a585", rough=0.9, noise=0.08, noise_scale=3)
M['wall2']   = mat("WallShade", "#b48f72", rough=0.9, noise=0.08, noise_scale=3)
M['trim']    = mat("Trim", "#f1e2cc", rough=0.6)
M['floor']   = wood_mat("Floor", "#5a3826", "#7a4f35", scale=(1.2, 6, 1))
M['wood']    = wood_mat("Wood", "#7a4c30", "#93603e", scale=(1, 10, 1))
M['woodL']   = wood_mat("WoodLight", "#a8744b", "#c08a5c", scale=(1, 10, 1))
M['rug']     = mat("Rug", "#c97b6b", rough=1.0, sheen=0.8, noise=0.1, noise_scale=30)
M['rug2']    = mat("RugInner", "#e8c9a6", rough=1.0, sheen=0.8, noise=0.1, noise_scale=30)
M['chair']   = mat("Chair", "#4f7c7a", rough=0.95, sheen=0.9, noise=0.06, noise_scale=20)
M['blanket'] = mat("Blanket", "#f5e9d7", rough=1.0, sheen=1.0, noise=0.06, noise_scale=60)
M['blanket2']= mat("BlanketStripe", "#f2a65a", rough=1.0, sheen=1.0)
M['pillow']  = mat("Pillow", "#e9b48a", rough=1.0, sheen=0.9)
M['glass']   = mat("Glass", "#1d3340", rough=0.08, transmission=0.0, coat=1.0)
M['night']   = mat("Night", "#0f1c26", rough=1.0, emit="#3a6478", emit_str=0.9)
M['lampshade'] = mat("Lampshade", "#f0b878", rough=0.8, emit="#ff8f3a", emit_str=1.2, sss=0.5)
M['brass']   = mat("Brass", "#b8874a", rough=0.35, metal=1.0)
M['ceramic'] = mat("Ceramic", "#f5e9d7", rough=0.25, coat=0.6)
M['ceramic2']= mat("CeramicRose", "#c97b6b", rough=0.3, coat=0.6)
M['ceramicT']= mat("CeramicTeal", "#5f8c88", rough=0.3, coat=0.6)
M['tea']     = mat("Tea", "#6b3a1c", rough=0.1)
M['leaf']    = mat("Leaf", "#5e8a5a", rough=0.6, sss=0.2, noise=0.15)
M['leaf2']   = mat("Leaf2", "#7fa36a", rough=0.6, sss=0.2, noise=0.15)
M['pot']     = mat("Pot", "#c56f4f", rough=0.85, noise=0.1)
M['candle']  = mat("Candle", "#f5e9d7", rough=0.6, sss=0.6)
M['flame']   = mat("Flame", "#ffcf7a", emit="#ffb44f", emit_str=25)
M['bulb']    = mat("Bulb", "#ffe2a6", emit="#ffbf6a", emit_str=14)
M['wire']    = mat("Wire", "#3a2a20", rough=0.6)
M['fur']     = mat("CatFur", "#e39a5b", rough=0.9, sheen=1.0, sss=0.15, noise=0.08, noise_scale=12)
M['furW']    = mat("CatFurCream", "#f6e6cf", rough=0.9, sheen=1.0, sss=0.15)
M['catDark'] = mat("CatDark", "#3a2418", rough=0.6)
M['catPink'] = mat("CatPink", "#e7a39a", rough=0.6, sss=0.3)
BOOKC = ["#c97b6b", "#4f7c7a", "#f2a65a", "#8a5a44", "#e8c9a6", "#6f8f6a", "#a6534a", "#3f5e66"]
M['books'] = [mat(f"Book{i}", c, rough=0.7, noise=0.05) for i, c in enumerate(BOOKC)]
M['paper']   = mat("Paper", "#f3e6cf", rough=0.9)

# ---------------------------------------------------------------- mesh helpers
def link(o, c):
    for uc in list(o.users_collection): uc.objects.unlink(o)
    c.objects.link(o); return o

def bevel(o, w=0.02, seg=3):
    m = o.modifiers.new("Bevel", 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'
    o.data.shade_smooth() if hasattr(o.data, "shade_smooth") else None
    return o

def smooth(o):
    for p in o.data.polygons: p.use_smooth = True
    return o

def box(name, size, loc, material, c=ROOM, bev=0.02, seg=3, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = C.active_object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    if bev: bevel(o, bev, seg); smooth(o)
    return link(o, c)

def cyl(name, r, h, loc, material, c=PROPS, verts=32, bev=0.01, rot=(0, 0, 0), r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h, location=loc, rotation=rot)
    o = C.active_object; o.name = name; o.data.materials.append(material)
    if bev: bevel(o, bev, 2)
    smooth(o)
    return link(o, c)

def sphere(name, r, loc, material, c=PROPS, scale=(1, 1, 1), seg=32, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg//2, radius=r, location=loc, rotation=rot)
    o = C.active_object; o.name = name; o.scale = scale; o.data.materials.append(material); smooth(o)
    return link(o, c)

def torus(name, R, r, loc, material, c=PROPS, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=48, minor_segments=16)
    o = C.active_object; o.name = name; o.scale = scale; o.data.materials.append(material); smooth(o)
    return link(o, c)

def subsurf(o, lvl=2):
    m = o.modifiers.new("Sub", 'SUBSURF'); m.levels = lvl; m.render_levels = lvl; return o

# ---------------------------------------------------------------- room shell
# floor spans x 0..W, y 0..W ; walls at x=0 (left, window) and y=W (back, shelf)
W = 4.0; H = 3.4; T = 0.18
box("FloorBase", (W + T, W + T, 0.22), (W/2 - T/2, W/2 + T/2, -0.13), M['wood'], bev=0.03)
PLANK_M = [wood_mat(f"Plank{i}", c1, c2, scale=(0.4, 8, 1)) for i, (c1, c2) in enumerate((("#6a432d", "#7b5036"), ("#744a32", "#875a3d"), ("#62402c", "#734b33")))]
NPL = 10; pw = (W + T) / NPL
for i in range(NPL):
    # planks run along y; staggered seams
    off = (i * 0.37) % 1.0
    segs = [(-T/2*0 , off * 1.6 + 0.6), (off * 1.6 + 0.6, W + T)]
    for j, (a, b2) in enumerate(segs):
        y0 = a; y1 = b2
        box(f"Plank{i}_{j}", (pw - 0.012, (y1 - y0) - 0.012, 0.04), (-T + pw*(i + 0.5), y0 + (y1 - y0)/2, -0.02), PLANK_M[(i*2 + j) % 3], bev=0.008, seg=2)
box("WallLeft", (T, W + T, H), (-T/2, W/2 + T/2, H/2), M['wall'], bev=0.03)
box("WallBack", (W, T, H), (W/2, W + T/2, H/2), M['wall2'], bev=0.03)
# skirting boards
box("SkirtL", (0.05, W, 0.14), (0.025, W/2, 0.07), M['trim'], bev=0.01)
box("SkirtB", (W, 0.05, 0.14), (W/2, W - 0.025, 0.07), M['trim'], bev=0.01)
# wainscot (lower wall panel) on back wall for richness
box("WainscotB", (W, 0.03, 1.0), (W/2, W - 0.015, 0.55), M['woodL'], bev=0.005)
box("WainscotCapB", (W, 0.07, 0.05), (W/2, W - 0.035, 1.06), M['trim'], bev=0.01)
box("WainscotL", (0.03, W, 1.0), (0.015, W/2, 0.55), M['woodL'], bev=0.005)
box("WainscotCapL", (0.07, W, 0.05), (0.035, W/2, 1.06), M['trim'], bev=0.01)

# ---------------------------------------------------------------- window (back wall, left of the shelf)
WX0, WX1, WZ0, WZ1 = 0.32, 1.32, 1.3, 2.75
wc = ((WX0 + WX1)/2, (WZ0 + WZ1)/2)
WB = W + T  # outer face of back wall
bpy.ops.mesh.primitive_plane_add(size=1, location=(0.35, WB + 0.8, 1.55), rotation=(math.radians(90), 0, 0))
o = C.active_object; o.name = "NightOutside"; o.scale = (1.7, 2.1, 1); o.data.materials.append(M['night']); link(o, ROOM)
cutter = box("WinCut", (WX1 - WX0, T*4, WZ1 - WZ0), (wc[0], W + T/2, wc[1]), M['trim'], bev=0)
wb_ = D.objects["WallBack"]; bm = wb_.modifiers.new("Hole", 'BOOLEAN'); bm.object = cutter; bm.operation = 'DIFFERENCE'
wb_.modifiers.move(len(wb_.modifiers) - 1, 0)
cutter.hide_render = True; cutter.hide_viewport = True
fw = 0.09
box("WinFrameTop", (WX1 - WX0 + 2*fw, 0.16, fw), (wc[0], W, WZ1 + fw/2), M['trim'])
box("WinFrameBot", (WX1 - WX0 + 2*fw + 0.1, 0.30, fw*1.2), (wc[0], W - 0.06, WZ0 - fw*0.6), M['trim'])  # sill
box("WinFrameL", (fw, 0.16, WZ1 - WZ0), (WX0 - fw/2, W, wc[1]), M['trim'])
box("WinFrameR", (fw, 0.16, WZ1 - WZ0), (WX1 + fw/2, W, wc[1]), M['trim'])
box("WinMullionV", (0.05, 0.08, WZ1 - WZ0), (wc[0], W + 0.02, wc[1]), M['trim'], bev=0.01)
box("WinMullionH", (WX1 - WX0, 0.08, 0.05), (wc[0], W + 0.02, wc[1] + 0.15), M['trim'], bev=0.01)
bpy.ops.mesh.primitive_plane_add(size=1, location=(wc[0], W + 0.05, wc[1]), rotation=(math.radians(90), 0, 0))
g = C.active_object; g.name = "WindowGlass"; g.scale = (WX1 - WX0, WZ1 - WZ0, 1); g.data.materials.append(M['glass']); link(g, ROOM)
# night scenery in a hidden pocket behind the window
M['house'] = mat("House", "#1a2a33", rough=1.0)
M['winlit'] = mat("WinLit", "#ffcf8a", emit="#ffb35c", emit_str=6)
M['moon'] = mat("Moon", "#e8efe8", emit="#dfe9e6", emit_str=3)
rs = random.Random(3)
for i in range(6):
    hx = -0.45 + i*0.3; hh = rs.uniform(0.3, 0.85); hy = WB + 0.62 + rs.uniform(0, 0.08)
    box(f"House{i}", (0.28, 0.12, hh), (hx, hy, 0.5 + hh/2), M['house'], c=ROOM, bev=0)
    for j in range(rs.randint(1, 3)):
        box(f"HouseWin{i}_{j}", (0.05, 0.01, 0.06), (hx + rs.uniform(-0.08, 0.08), hy - 0.065, 0.58 + rs.uniform(0.1, hh - 0.12)), M['winlit'], c=ROOM, bev=0)
sphere("Moon", 0.08, (0.05, WB + 0.72, 1.95), M['moon'], c=ROOM)
# curtains
def curtain(name, x0, x1):
    bpy.ops.mesh.primitive_plane_add(size=1, location=((x0 + x1)/2, W - 0.14, (WZ0 + WZ1)/2 + 0.12), rotation=(math.radians(90), 0, 0))
    o = C.active_object; o.name = name; o.scale = (abs(x1 - x0), WZ1 - WZ0 + 0.7, 1)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=24); bpy.ops.object.mode_set(mode='OBJECT')
    for v in o.data.vertices:
        v.co.y += 0.035 * math.sin(v.co.x * 38.0)
    sol = o.modifiers.new("Sol", 'SOLIDIFY'); sol.thickness = 0.02
    o.data.materials.append(M['rug']); smooth(o); subsurf(o, 1)
    return link(o, ROOM)
curtain("CurtainL", max(0.05, WX0 - 0.3), WX0 + 0.04)
curtain("CurtainR", WX1 - 0.04, WX1 + 0.22)
cyl("CurtainRod", 0.025, WX1 - WX0 + 0.75, (wc[0] + 0.02, W - 0.16, WZ1 + 0.4), M['brass'], c=ROOM, rot=(0, math.radians(90), 0))
# window sill plant
cyl("SillPot", 0.09, 0.14, (WX0 + 0.22, W - 0.1, WZ0 + 0.03), M['pot'], r2=0.11)
for i in range(7):
    a = i / 7 * math.tau
    sphere(f"SillLeaf{i}", 0.07, (WX0 + 0.22 + 0.05*math.cos(a), W - 0.1 + 0.05*math.sin(a), WZ0 + 0.17 + 0.04*(i % 3)), M['leaf'] if i % 2 else M['leaf2'], scale=(1, 0.6, 1.3), rot=(0.3*math.cos(a), 0.3*math.sin(a), a))
cyl("SillMug", 0.05, 0.1, (WX1 - 0.2, W - 0.1, WZ0 + 0.01), M['ceramicT'], bev=0.008)

# ---------------------------------------------------------------- big shelf (back wall) — the star
SX0, SX1 = 1.55, 3.75          # x extent
SY = W - 0.22                   # depth center
SD = 0.36                       # depth
SHELF_Z = [0.08, 0.72, 1.36, 2.00, 2.64]   # board heights (bottom..top)
box("ShelfSideL", (0.07, SD, SHELF_Z[-1] + 0.05), (SX0, SY, (SHELF_Z[-1] + 0.05)/2), M['wood'])
box("ShelfSideR", (0.07, SD, SHELF_Z[-1] + 0.05), (SX1, SY, (SHELF_Z[-1] + 0.05)/2), M['wood'])
box("ShelfBack", (SX1 - SX0, 0.03, SHELF_Z[-1]), (( SX0 + SX1)/2, SY + SD/2 - 0.015, SHELF_Z[-1]/2), M['woodL'], bev=0.005)
for i, z in enumerate(SHELF_Z):
    box(f"ShelfBoard{i}", (SX1 - SX0 + 0.06, SD + 0.02, 0.05), ((SX0 + SX1)/2, SY, z), M['wood'])

# slots: boxes stand on boards 1..3 (the middle three rows); each row 3 slots
SLOT_W = (SX1 - SX0 - 0.07) / 3
SLOTS = []
for row in (3, 2, 1):  # top-to-bottom display order
    for col in range(3):
        cx = SX0 + 0.035 + SLOT_W*(col + 0.5)
        SLOTS.append((cx, SY - 0.02, SHELF_Z[row] + 0.025, row, col))
# top board: decorative only; bottom row (board 0): baskets
for i in range(3):
    cx = SX0 + 0.035 + SLOT_W*(i + 0.5)
    o = box(f"Basket{i}", (SLOT_W*0.8, SD*0.8, 0.42), (cx, SY - 0.01, SHELF_Z[0] + 0.025 + 0.21), M['woodL'], bev=0.05, seg=4)

# ---------------------------------------------------------------- floor lamp + armchair corner (front-left)
LX, LY = 0.32, 2.45
cyl("LampBase", 0.2, 0.05, (LX, LY, 0.025), M['brass'], verts=40)
cyl("LampPole", 0.025, 1.75, (LX, LY, 0.9), M['brass'])
cyl("LampShade", 0.32, 0.38, (LX, LY, 1.85), M['lampshade'], verts=48, r2=0.2, bev=0.005)
lamp_glow_pos = Vector((LX, LY, 1.75))

# armchair, facing roughly towards +x+y diagonal (towards the room/shelf)
AX, AY = 0.85, 1.55
arm = D.objects.new("ArmchairRoot", None); ROOM.objects.link(arm); arm.location = (AX, AY, 0); arm.rotation_euler = (0, 0, math.radians(-135))
def chairpart(name, size, loc, m=M['chair'], bev=0.09):
    o = box(name, size, loc, m, c=PROPS, bev=bev, seg=5); o.parent = arm; return o
chairpart("ChairSeat", (1.0, 0.9, 0.38), (0, 0, 0.32))
chairpart("ChairBack", (1.0, 0.28, 0.85), (0, -0.42, 0.78))
chairpart("ChairArmL", (0.24, 0.95, 0.55), (-0.55, -0.02, 0.5))
chairpart("ChairArmR", (0.24, 0.95, 0.55), (0.55, -0.02, 0.5))
chairpart("ChairCushion", (0.84, 0.72, 0.16), (0, 0.06, 0.58), m=M['chair'], bev=0.07)
for i, dx in enumerate((-0.48, 0.48)):
    for j, dy in enumerate((-0.45, 0.42)):
        o = cyl(f"ChairLeg{i}{j}", 0.035, 0.14, (dx, dy, 0.07), M['wood'], r2=0.025); o.parent = arm
# ---------------------------------------------------------------- rug + side table + mug
torus("RugRing", 0.95, 0.02, (2.25, 1.85, 0.012), M['rug'], c=ROOM, scale=(1, 1, 0.4))
cyl("Rug", 1.0, 0.025, (2.25, 1.85, 0.012), M['rug'], c=ROOM, verts=64, bev=0.01)
cyl("RugInner", 0.72, 0.03, (2.25, 1.85, 0.013), M['rug2'], c=ROOM, verts=64, bev=0.01)
cyl("RugCore", 0.38, 0.034, (2.25, 1.85, 0.014), M['rug'], c=ROOM, verts=64, bev=0.01)

TX, TY = 1.65, 0.85
cyl("TableTop", 0.32, 0.05, (TX, TY, 0.62), M['woodL'], verts=48, bev=0.015)
cyl("TableLeg", 0.04, 0.6, (TX, TY, 0.31), M['wood'])
cyl("TableFoot", 0.2, 0.03, (TX, TY, 0.015), M['wood'], verts=40)
MUG = Vector((TX - 0.08, TY + 0.06, 0.645))
cyl("Mug", 0.075, 0.15, (MUG.x, MUG.y, MUG.z + 0.075), M['ceramic2'], bev=0.01)
cyl("Tea", 0.066, 0.01, (MUG.x, MUG.y, MUG.z + 0.135), M['tea'], bev=0)
torus("MugHandle", 0.045, 0.014, (MUG.x + 0.085, MUG.y, MUG.z + 0.08), M['ceramic2'], rot=(math.radians(90), 0, 0))
steam_pos = Vector((MUG.x, MUG.y, MUG.z + 0.16))
# little book stack on table
for i in range(2):
    box(f"TableBook{i}", (0.26, 0.19, 0.045), (TX + 0.1, TY - 0.06, 0.67 + i*0.047), M['books'][(i*3) % 8], c=PROPS, bev=0.01, rot=(0, 0, math.radians(15 + i*12)))

# ---------------------------------------------------------------- shelf decorations (baked into plate)
def books_row(x0, x1, z, depth_y, seed, lean_end=True):
    r = random.Random(seed); x = x0
    while x < x1 - 0.05:
        w = r.uniform(0.045, 0.08); h = r.uniform(0.34, 0.5)
        if x + w > x1: break
        box("ShelfBook", (w, 0.24, h), (x + w/2, depth_y, z + h/2), r.choice(M['books']), c=PROPS, bev=0.008, seg=2)
        x += w + 0.004
    return x
# top board decorations: plant, books, candle jar, little frame
TOPZ = SHELF_Z[4] + 0.025
o = cyl("TopPot", 0.12, 0.2, (SX0 + 0.25, SY - 0.02, TOPZ + 0.1), M['ceramicT'], r2=0.1)
for i in range(9):  # trailing pothos
    a = i / 9 * math.tau
    sphere(f"TopLeaf{i}", 0.08, (SX0 + 0.25 + 0.1*math.cos(a), SY - 0.02 + 0.08*math.sin(a), TOPZ + 0.23 + 0.03*(i % 3)), M['leaf2'] if i % 2 else M['leaf'], scale=(1, 0.55, 1.2), rot=(0.4*math.cos(a), 0.4*math.sin(a), a))
for k in range(6):  # trailing vine down the side
    sphere(f"Vine{k}", 0.055, (SX0 + 0.12 + 0.02*(k % 2), SY - 0.16, TOPZ + 0.05 - 0.17*k), M['leaf'] if k % 2 else M['leaf2'], scale=(1, 0.5, 1.3), rot=(0.2, 0.3*k, 0.5*k))
books_row(SX0 + 0.5, SX0 + 1.05, TOPZ, SY - 0.02, 11)
cyl("CandleJar", 0.07, 0.12, (SX1 - 0.55, SY - 0.05, TOPZ + 0.06), M['ceramic'], bev=0.01)
cyl("CandleWax", 0.06, 0.02, (SX1 - 0.55, SY - 0.05, TOPZ + 0.115), M['candle'], bev=0)
sphere("CandleFlame", 0.018, (SX1 - 0.55, SY - 0.05, TOPZ + 0.15), M['flame'], scale=(1, 1, 1.8))
o = box("PhotoFrame", (0.26, 0.04, 0.32), (SX1 - 0.25, SY + 0.05, TOPZ + 0.16), M['woodL'], c=PROPS, bev=0.012, rot=(math.radians(-10), 0, 0))
o = box("Photo", (0.2, 0.01, 0.25), (SX1 - 0.25, SY + 0.025, TOPZ + 0.165), M['ceramicT'], c=PROPS, bev=0.0, rot=(math.radians(-10), 0, 0))

# ---------------------------------------------------------------- wall decor above / left of shelf: fairy lights + small frames
def fairy_lights(p0, p1, n, sag):
    pts = []
    for i in range(n + 1):
        t = i / n; p = p0.lerp(p1, t); p.z -= sag * 4 * t * (1 - t)
        pts.append(p)
    cu = D.curves.new("FairyWire", 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.006
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts): sp.points[i].co = (p.x, p.y, p.z, 1)
    o = D.objects.new("FairyWire", cu); ROOM.objects.link(o); cu.materials.append(M['wire'])
    for i, p in enumerate(pts[1:-1]):
        sphere(f"Bulb{i}", 0.022, (p.x, p.y, p.z - 0.025), M['bulb'], c=ROOM, seg=12)
    return pts
fairy_lights(Vector((0.3, W - 0.06, H - 0.25)), Vector((W - 0.1, W - 0.06, H - 0.2)), 18, 0.35)
fairy_lights(Vector((0.06, 0.15, H - 0.2)), Vector((0.06, W - 0.2, H - 0.25)), 18, 0.32)
# little frames on back wall left of shelf
box("WallFrame1", (0.04, 0.34, 0.44), (0.02, 0.75, 2.2), M['woodL'], c=PROPS, bev=0.015)
box("WallArt1", (0.01, 0.26, 0.36), (0.045, 0.75, 2.2), M['ceramic2'], c=PROPS, bev=0)
box("WallFrame2", (0.04, 0.3, 0.3), (0.02, 1.15, 1.75), M['woodL'], c=PROPS, bev=0.015)
box("WallArt2", (0.01, 0.22, 0.22), (0.045, 1.15, 1.75), M['ceramicT'], c=PROPS, bev=0)
# floor plant (front right)
cyl("FloorPot", 0.22, 0.42, (0.4, 0.4, 0.21), M['pot'], r2=0.18, bev=0.02)
for i in range(14):
    a = i / 14 * math.tau; rr = 0.1 + 0.08*(i % 3)
    sphere(f"FloorLeaf{i}", 0.17, (0.4 + rr*math.cos(a), 0.4 + rr*math.sin(a), 0.62 + 0.12*(i % 4)), M['leaf'] if i % 2 else M['leaf2'], scale=(1, 0.45, 1.5), rot=(0.6*math.cos(a), 0.6*math.sin(a), a))
# floor cushion near rug
o = cyl("FloorCushion", 0.36, 0.16, (3.1, 2.4, 0.09), M['blanket2'], verts=40, bev=0.07)

# ---------------------------------------------------------------- the cat (original Relax Box cat: chubby ginger tabby, curled asleep)
# cat-local axes: +x = body axis (head end), +y = front (towards camera), z up. Origin sits on the seat cushion.
def tabby_mat(name):
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave"); wave.wave_type = 'BANDS'; wave.bands_direction = 'X'
    wave.inputs["Scale"].default_value = 4.5; wave.inputs["Distortion"].default_value = 4.0; wave.inputs["Detail"].default_value = 1.5
    sr = nt.nodes.new("ShaderNodeValToRGB")  # stripes: sharpen
    sr.color_ramp.elements[0].position = 0.62; sr.color_ramp.elements[1].position = 0.85
    sr.color_ramp.elements[0].color = hexcol("#eba465"); sr.color_ramp.elements[1].color = hexcol("#d07d3f")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    zr = nt.nodes.new("ShaderNodeMapRange"); zr.inputs["From Min"].default_value = 0.02; zr.inputs["From Max"].default_value = 0.07
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = 'RGBA'
    mix.inputs[7].default_value = hexcol("#f8e7d0")  # B = cream (underside)
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], sr.inputs["Fac"])
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"]); nt.links.new(sep.outputs["Z"], zr.inputs["Value"])
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    nt.links.new(zr.outputs["Result"], inv.inputs[1])
    nt.links.new(inv.outputs["Value"], mix.inputs["Factor"])
    # fade stripes out on the head (x > 0.04) so the face stays clean
    xr = nt.nodes.new("ShaderNodeMapRange"); xr.inputs["From Min"].default_value = 0.0; xr.inputs["From Max"].default_value = 0.1
    nt.links.new(sep.outputs["X"], xr.inputs["Value"])
    hm = nt.nodes.new("ShaderNodeMix"); hm.data_type = 'RGBA'; hm.inputs[7].default_value = hexcol("#eba465")
    nt.links.new(xr.outputs["Result"], hm.inputs["Factor"]); nt.links.new(sr.outputs["Color"], hm.inputs[6])
    nt.links.new(hm.outputs[2], mix.inputs[6])
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.85
    b.inputs["Sheen Weight"].default_value = 1.0; b.inputs["Sheen Roughness"].default_value = 0.4
    b.inputs["Sheen Tint"].default_value = hexcol("#ffd9b0")
    b.inputs["Subsurface Weight"].default_value = 0.15; b.inputs["Subsurface Scale"].default_value = 0.03
    return m
M['tabby'] = tabby_mat("CatTabby")

cat_root = D.objects.new("CatRoot", None); CAT.objects.link(cat_root)
cat_root.parent = arm; cat_root.location = (-0.02, 0.06, 0.655); cat_root.rotation_euler = (0, 0, math.radians(-8))
def catp(o):
    link(o, CAT); o.parent = cat_root; return o

mb = D.metaballs.new("CatBodyMB"); mb.resolution = 0.012; mb.render_resolution = 0.006; mb.threshold = 0.6
def ball(co, r, kind='BALL', size=(1, 1, 1)):
    e = mb.elements.new(); e.type = kind; e.co = co; e.radius = r
    if kind == 'ELLIPSOID': e.size_x, e.size_y, e.size_z = size
    return e
ball((-0.08, 0.0, 0.09), 0.30, 'ELLIPSOID', (1.3, 0.95, 0.55))   # loaf body
ball((-0.2, -0.02, 0.11), 0.24)                                    # haunch
ball((0.2, 0.09, 0.16), 0.29)                                      # big round head
ball((0.2, 0.13, 0.12), 0.18, 'ELLIPSOID', (1.45, 0.8, 0.7))       # chubby cheeks
mbo = D.objects.new("CatBody", mb); catp(mbo); mb.materials.append(M['tabby'])
# convert to mesh so we can raycast features onto the surface (and keep a stable shape)
C.view_layer.update()
dg = C.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(mbo.evaluated_get(dg))
body = D.objects.new("CatBodyMesh", me); catp(body); smooth(body)
D.objects.remove(mbo, do_unlink=True); body.name = "CatBody"
if not me.materials: me.materials.append(M['tabby'])
C.view_layer.update()
def surf(x, z, dy=1.0):
    ok, loc, nrm, _ = body.ray_cast(Vector((x, 1.0, z)), Vector((0, -1, 0)))
    return (loc, nrm) if ok else (Vector((x, 0.3, z)), Vector((0, 1, 0)))
def on_face(name, r, x, z, m, scale=(1, 1, 1), push=0.0):
    loc, n = surf(x, z); p = loc + n * push
    return catp(sphere(name, r, tuple(p), m, c=CAT, scale=scale))
on_face("CatMuzzleL", 0.036, 0.17, 0.1, M['furW'], (1.15, 0.75, 0.85), push=0.0)
on_face("CatMuzzleR", 0.036, 0.235, 0.1, M['furW'], (1.15, 0.75, 0.85), push=0.0)
on_face("CatChin", 0.03, 0.2, 0.072, M['furW'], (1.4, 0.8, 0.7), push=-0.004)
on_face("CatNose", 0.014, 0.2, 0.123, M['catPink'], (1.4, 0.8, 0.9), push=0.022)
for s_, ex in (("L", 0.125), ("R", 0.28)):
    loc, n = surf(ex, 0.175)
    t = torus(f"CatEye{s_}", 0.026, 0.0075, tuple(loc + n*0.002), M['catDark'], c=CAT, rot=(math.radians(-90), 0, 0))
    bm_ = bmesh.new(); bm_.from_mesh(t.data)
    bmesh.ops.delete(bm_, geom=[v for v in bm_.verts if v.co.y < -0.004], context='VERTS'); bm_.to_mesh(t.data); bm_.free()
    catp(t)
    on_face(f"CatBlush{s_}", 0.024, ex + (-0.02 if s_ == 'L' else 0.02), 0.125, M['catPink'], (1.3, 0.35, 0.7), push=-0.002)
for s_, ex, tilt in (("L", 0.085, -24), ("R", 0.315, 24)):
    e = cyl(f"CatEar{s_}", 0.07, 0.11, (ex, 0.085, 0.335), M['tabby'], c=CAT, verts=24, r2=0.014, bev=0.0, rot=(math.radians(-10), math.radians(tilt), 0))
    subsurf(e, 2); catp(e)
    ei = cyl(f"CatEarIn{s_}", 0.044, 0.07, (ex + (0.004 if s_ == 'L' else -0.004), 0.112, 0.327), M['catPink'], c=CAT, verts=24, r2=0.01, bev=0.0, rot=(math.radians(-10), math.radians(tilt), 0))
    subsurf(ei, 2); catp(ei)
for s_, px in (("L", 0.1), ("R", 0.3)):
    catp(sphere(f"CatPaw{s_}", 0.045, (px, 0.2, 0.03), M['furW'], c=CAT, scale=(1.0, 1.35, 0.65)))
# tail: wraps around the front of the body, tip animated
tail_cu = D.curves.new("CatTail", 'CURVE'); tail_cu.dimensions = '3D'; tail_cu.bevel_depth = 0.046; tail_cu.bevel_resolution = 6
tail_cu.use_fill_caps = True; tail_cu.resolution_u = 24
sp = tail_cu.splines.new('BEZIER'); sp.bezier_points.add(3)
tail_obj = D.objects.new("CatTail", tail_cu); CAT.objects.link(tail_obj); tail_obj.parent = cat_root
tail_cu.materials.append(M['tabby'])
def set_tail(phase):
    a = math.sin(phase * math.tau)
    pts = [(-0.36, -0.02, 0.07), (-0.3, 0.2, 0.04), (-0.08, 0.27, 0.035), (0.03 + 0.03*a, 0.26 + 0.02*a, 0.045 + 0.035*max(0.0, a))]
    for i, p in enumerate(pts):
        bp = sp.bezier_points[i]; bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    for i, bp in enumerate(sp.bezier_points): bp.radius = [1.0, 1.0, 0.92, 0.8][i]
set_tail(0.0)
def set_breath(phase):
    # gentle breathing: whole cat swells very slightly
    k = 1 + 0.025 * math.sin(phase * math.tau); cat_root.scale = (1, 1 + (k - 1)*0.5, k)

# ---------------------------------------------------------------- game box (template) + fillers in slot positions
# Boxes are rendered separately; here we keep one hidden template per slot position for layout projection.
BOX_W, BOX_D, BOX_H = SLOT_W*0.78, 0.26, 0.46

# ---------------------------------------------------------------- lights
def light(name, kind, loc, energy, color, size=0.2, rot=(0, 0, 0)):
    ld = D.lights.new(name, kind); ld.energy = energy; ld.color = hexcol(color)[:3]
    if kind == 'AREA': ld.size = size; ld.shape = 'DISK'
    elif kind in ('POINT', 'SPOT'): ld.shadow_soft_size = size
    o = D.objects.new(name, ld); LIGHTS.objects.link(o); o.location = loc; o.rotation_euler = rot
    return o
light("LampBulb", 'POINT', lamp_glow_pos + Vector((0, 0, 0.05)), 320, "#ffb066", size=0.12)
light("LampDown", 'SPOT', lamp_glow_pos, 260, "#ffb066", size=0.2).data.spot_size = math.radians(110)
light("WindowCool", 'AREA', (wc[0], W + 0.45, wc[1]), 260, "#7fb4d6", size=1.4, rot=(math.radians(90), 0, 0))
light("RoomFill", 'AREA', (3.0, 1.0, 3.6), 30, "#ffcf99", size=3.0, rot=(math.radians(20), math.radians(20), 0))
light("ShelfWarm", 'AREA', (2.65, W - 1.2, 3.0), 60, "#ffb877", size=1.2, rot=(math.radians(35), 0, 0))
light("CandleLight", 'POINT', (SX1 - 0.55, SY - 0.12, TOPZ + 0.16), 6, "#ffa24a", size=0.03)
# small catch light behind cat for rim
light("CatRim", 'POINT', (1.9, 1.6, 1.6), 35, "#ffc48a", size=0.3)

# world: very dark warm-blue
wd = scene.world or D.worlds.new("World"); scene.world = wd; wd.use_nodes = True
bg = wd.node_tree.nodes.get("Background"); bg.inputs["Color"].default_value = hexcol("#1a1411"); bg.inputs["Strength"].default_value = 1.0

# ---------------------------------------------------------------- camera (orthographic, isometric-ish)
cam_d = D.cameras.new("Cam"); cam_d.type = 'ORTHO'
cam = D.objects.new("Camera", cam_d); scene.collection.objects.link(cam); scene.camera = cam
TARGET = Vector((2.1, 2.3, 1.35))
def aim(cam, target, yaw_deg=45, pitch_deg=30, dist=14):
    yaw = math.radians(yaw_deg); pitch = math.radians(pitch_deg)
    d = Vector((math.sin(yaw)*math.cos(pitch), -math.cos(yaw)*math.cos(pitch), math.sin(pitch)))
    cam.location = target + d*dist
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()

# ---------------------------------------------------------------- render settings
scene.render.engine = 'CYCLES'
scene.cycles.device = 'GPU'
scene.cycles.samples = 256
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPTIX'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [l.name for l in []] else 'None'
scene.render.film_transparent = False
scene.cycles.max_bounces = 8
scene.view_settings.exposure = 0.35

FRAMINGS = {
    'portrait':  dict(res=(1080, 1920), yaw=36, pitch=28, scale=7.6, target=(1.95, 2.55, 1.6)),
    'landscape': dict(res=(1920, 1080), yaw=45, pitch=30, scale=8.6, target=(2.0, 2.0, 1.95)),
}
def set_framing(name):
    f = FRAMINGS[name]
    scene.render.resolution_x, scene.render.resolution_y = f['res']
    scene.render.resolution_percentage = 100
    aim(cam, Vector(f['target']), f['yaw'], f['pitch'])
    cam_d.ortho_scale = f['scale']
set_framing('portrait')

# expose helpers for later scripted steps
bpy.app.driver_namespace['rb'] = dict(set_breath=set_breath, SLOTS=SLOTS, SLOT_W=SLOT_W, BOX=(BOX_W, BOX_D, BOX_H), set_tail=set_tail, set_framing=set_framing,
    window=(WX0, WX1, WZ0, WZ1), lamp=tuple(lamp_glow_pos), steam=tuple(steam_pos), M=M, FRAMINGS=FRAMINGS, SHELF_Z=SHELF_Z, SY=SY)
print("room built")
