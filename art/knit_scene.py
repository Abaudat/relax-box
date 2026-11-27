# Cozy Knit — rearranges the Relax Box room into the knitting-corner close-up.
# Run after build_room.py (uses bpy.app.driver_namespace['rb']).
import bpy, bmesh, math
from mathutils import Vector
C = bpy.context; D = bpy.data; scene = C.scene
rb = bpy.app.driver_namespace['rb']; M = rb['M']

def hexcol(h):
    h = h.lstrip('#'); r, g, b = (int(h[i:i+2], 16)/255 for i in (0, 2, 4))
    f = lambda c: c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
    return (f(r), f(g), f(b), 1)
def link(o, c):
    for uc in list(o.users_collection): uc.objects.unlink(o)
    c.objects.link(o); return o
KNIT = D.collections.get("Knit") or D.collections.new("Knit")
if KNIT.name not in [c.name for c in scene.collection.children]: scene.collection.children.link(KNIT)

# ---- rearrange: armchair in front of the window, facing the camera
CH = Vector((0.95, 3.05, 0))
arm = D.objects["ArmchairRoot"]; arm.location = CH; arm.rotation_euler = (0, 0, math.pi)
# cat: loafing on the chair's armrest (screen left)
cat = D.objects["CatRoot"]; cat.location = (0.47, -0.2, 0.79); cat.rotation_euler = (0, 0, math.radians(8)); cat.scale = (0.8, 0.8, 0.8)

def shift(names, dx, dy):
    for n in names:
        o = D.objects[n]; o.location.x += dx; o.location.y += dy
LAMP = Vector((1.95, 3.55))
shift(["LampBase", "LampPole", "LampShade", "LampBulb", "LampDown"], LAMP.x - 0.32, LAMP.y - 2.45)
TN = Vector((1.95, 2.45))
shift(["TableTop", "TableLeg", "TableFoot", "Mug", "Tea", "MugHandle", "TableBook0", "TableBook1"], TN.x - 1.65, TN.y - 0.85)
for n in ("TableBook0", "TableBook1", "FloorCushion"): D.objects[n].hide_render = True
for o in D.objects:
    if o.name.startswith("FloorPot") or o.name.startswith("FloorLeaf"): o.hide_render = True

# ---- wicker yarn basket on the floor beside the chair
def wicker_mat():
    m = D.materials.new("Wicker"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    w1 = nt.nodes.new("ShaderNodeTexWave"); w1.wave_type = 'BANDS'; w1.bands_direction = 'Z'; w1.inputs["Scale"].default_value = 14; w1.inputs["Distortion"].default_value = 0.6
    w2 = nt.nodes.new("ShaderNodeTexChecker"); w2.inputs["Scale"].default_value = 26
    ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = hexcol("#8a5a34"); ramp.color_ramp.elements[1].color = hexcol("#d6a56a")
    mx = nt.nodes.new("ShaderNodeMath"); mx.operation = 'MULTIPLY'
    nt.links.new(tc.outputs["Object"], w1.inputs["Vector"]); nt.links.new(tc.outputs["Object"], w2.inputs["Vector"])
    nt.links.new(w1.outputs["Fac"], mx.inputs[0]); nt.links.new(w2.outputs["Fac"], mx.inputs[1])
    add = nt.nodes.new("ShaderNodeMath"); add.operation = 'ADD'; add.inputs[1].default_value = 0.35
    nt.links.new(mx.outputs[0], add.inputs[0]); nt.links.new(add.outputs[0], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.5
    nt.links.new(mx.outputs[0], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.8
    return m
def yarn_mat(name, col):
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexcol(col); b.inputs["Roughness"].default_value = 1.0
    b.inputs["Sheen Weight"].default_value = 1.0; b.inputs["Sheen Roughness"].default_value = 0.4
    tc = nt.nodes.new("ShaderNodeTexCoord"); wv = nt.nodes.new("ShaderNodeTexWave"); wv.inputs["Scale"].default_value = 22; wv.inputs["Distortion"].default_value = 3
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.6
    nt.links.new(tc.outputs["Object"], wv.inputs["Vector"]); nt.links.new(wv.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m

BASKET_OBJS = []
def make_basket(loc):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.27, depth=0.3, location=(loc.x, loc.y, 0.15))
    o = C.active_object; o.name = "YarnBasket"
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z > 0.9], context='FACES'); bm.to_mesh(o.data); bm.free()
    for v in o.data.vertices:
        if v.co.z > 0: v.co.x *= 1.12; v.co.y *= 1.12
    sol = o.modifiers.new("Sol", 'SOLIDIFY'); sol.thickness = 0.025
    bev = o.modifiers.new("Bev", 'BEVEL'); bev.width = 0.01; bev.segments = 2
    o.data.materials.append(wicker_mat())
    for p in o.data.polygons: p.use_smooth = True
    BASKET_OBJS.append(link(o, KNIT))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.305, minor_radius=0.022, location=(loc.x, loc.y, 0.3))
    r = C.active_object; r.name = "YarnBasketRim"; r.data.materials.append(D.materials["Wicker"])
    for p in r.data.polygons: p.use_smooth = True
    BASKET_OBJS.append(link(r, KNIT))
    for i, (dx, dy, dz, col) in enumerate(((-0.12, 0.06, 0.27, "#4f7c7a"), (0.1, 0.08, 0.26, "#c97b6b"), (0.02, 0.14, 0.31, "#f5e9d7"))):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.11, location=(loc.x + dx, loc.y + dy, dz))
        b = C.active_object; b.name = f"YarnBall{i}"; b.data.materials.append(yarn_mat(f"Yarn{i}", col))
        for p in b.data.polygons: p.use_smooth = True
        BASKET_OBJS.append(link(b, KNIT))
BK0 = Vector((0.0, 2.25, 0))
make_basket(BK0)
for o in BASKET_OBJS: o["base"] = tuple(o.location)

# ---- camera
cd = D.cameras.new("KnitCam"); cam = D.objects.new("KnitCam", cd); scene.collection.objects.link(cam); scene.camera = cam
cd.dof.use_dof = True; cd.dof.aperture_fstop = 2.8
SEAT = CH + Vector((0, 0, 0.66))
FR = {
    'portrait':  dict(res=(1080, 1920), lens=24, loc=SEAT + Vector((-0.12, -1.95, 1.05)), tgt=SEAT + Vector((-0.05, 0.1, 0.3)), basket=Vector((1.62, 2.2, 0))),
    'landscape': dict(res=(1920, 1080), lens=26, loc=SEAT + Vector((0.15, -2.1, 0.85)), tgt=SEAT + Vector((0.15, 0.15, 0.25)), basket=Vector((1.55, 2.05, 0))),
}
def set_framing(name):
    f = FR[name]
    scene.render.resolution_x, scene.render.resolution_y = f['res']; scene.render.resolution_percentage = 100
    cd.lens = f['lens']; cam.location = f['loc']
    cam.rotation_euler = (f['tgt'] - f['loc']).to_track_quat('-Z', 'Y').to_euler()
    cd.dof.focus_distance = (SEAT - f['loc']).length
    for o in BASKET_OBJS:
        b = o["base"]; o.location = (b[0] + f['basket'].x - BK0.x, b[1] + f['basket'].y - BK0.y, b[2])
    C.view_layer.update()
bpy.app.driver_namespace['knit'] = dict(set_framing=set_framing, cam=cam, FR=FR, CH=CH, SEAT=SEAT, KNIT=KNIT, yarn_mat=yarn_mat, BASKET_OBJS=BASKET_OBJS)
print("knit scene ready")
