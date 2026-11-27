# Cozy Knit — small transparent sprites rendered top-down: stitch (white, tinted live), yarn ball (white), needle.
# Headless:  RB_OUT=<dir> blender -b --factory-startup -P art/knit_sprites.py
import bpy, math, os
from mathutils import Vector
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.refresh_devices()
for d in prefs.devices: d.use = (d.type == 'OPTIX')
C = bpy.context; D = bpy.data; scene = C.scene
OUT = os.environ.get("RB_OUT") or r"D:\Projects\relax-box\art\knit_out"
os.makedirs(OUT, exist_ok=True)
for o in list(D.objects): D.objects.remove(o, do_unlink=True)

def hexcol(h):
    h = h.lstrip('#'); r, g, b = (int(h[i:i+2], 16)/255 for i in (0, 2, 4))
    f = lambda c: c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
    return (f(r), f(g), f(b), 1)

scene.render.engine = 'CYCLES'; scene.cycles.device = 'GPU'; scene.cycles.samples = 128
scene.cycles.use_denoising = True; scene.render.film_transparent = True
scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA'
wd = D.worlds.new("W"); scene.world = wd; wd.use_nodes = True
wd.node_tree.nodes["Background"].inputs["Color"].default_value = (0.35, 0.33, 0.31, 1); wd.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6

cam_d = D.cameras.new("Cam"); cam_d.type = 'ORTHO'
cam = D.objects.new("Cam", cam_d); scene.collection.objects.link(cam); scene.camera = cam
cam.location = (0, 0, 10); cam.rotation_euler = (0, 0, 0)
key = D.lights.new("Key", 'AREA'); key.energy = 260; key.size = 3; key.color = (1.0, 0.93, 0.85)
ko = D.objects.new("Key", key); scene.collection.objects.link(ko); ko.location = (-2.5, 3, 4); ko.rotation_euler = (math.radians(-35), math.radians(-30), 0)

def yarn_mat(name, col="#f4efe8", ply=40.0, strength=0.5):
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexcol(col); b.inputs["Roughness"].default_value = 1.0
    b.inputs["Sheen Weight"].default_value = 0.8; b.inputs["Sheen Roughness"].default_value = 0.35
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = 'BANDS'; wv.bands_direction = 'DIAGONAL'
    wv.inputs["Scale"].default_value = ply; wv.inputs["Distortion"].default_value = 0.4
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 180; nz.inputs["Detail"].default_value = 2
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = 'FLOAT'; mx.inputs[0].default_value = 0.25
    nt.links.new(tc.outputs["UV"], wv.inputs["Vector"]); nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    nt.links.new(wv.outputs["Fac"], mx.inputs[2]); nt.links.new(nz.outputs["Fac"], mx.inputs[3])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = strength
    nt.links.new(mx.outputs[0], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m

def clear():
    for o in list(D.objects):
        if o.type == 'MESH' or o.type == 'CURVE': D.objects.remove(o, do_unlink=True)

def render(name, res, scale):
    scene.render.resolution_x, scene.render.resolution_y = res; scene.render.resolution_percentage = 100
    cam_d.ortho_scale = scale
    scene.render.filepath = os.path.join(OUT, name); bpy.ops.render.render(write_still=True)

def tube(name, pts, r, m, closed=False):
    cu = D.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6
    cu.resolution_u = 16; cu.use_fill_caps = True;
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1); sp.use_cyclic_u = closed
    for i, p in enumerate(pts):
        bp = sp.bezier_points[i]; bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = D.objects.new(name, cu); scene.collection.objects.link(o); cu.materials.append(m)
    return o

# ---------------------------------------------------------------- stitch: one knit "V" (two leaning loops)
clear()
Y = yarn_mat("Yarn")
for s in (-1, 1):
    # each leg is a narrow loop leaning outwards at the top; unit stitch is 1 wide, ~0.9 tall
    pts = []
    for k in range(10):
        a = k / 10 * math.tau
        x, y = 0.075 * math.cos(a), 0.34 * math.sin(a)
        rot = math.radians(28) * s
        pts.append((s*0.23 + x*math.cos(rot) - y*math.sin(rot), x*math.sin(rot) + y*math.cos(rot), 0.05*math.sin(a + 0.6)))
    tube(f"Leg{s}", pts, 0.13, Y, closed=True)
render("stitch.png", (160, 160), 1.25)

# ---------------------------------------------------------------- yarn ball (white, wound strands)
clear()
bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.86)
core = C.active_object; core.data.materials.append(yarn_mat("Core", "#e9e2d8", ply=60, strength=0.3))
for p in core.data.polygons: p.use_smooth = True
import random
rnd = random.Random(4)
for k in range(44):
    ax = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.4, 1))).normalized()
    u = ax.orthogonal().normalized(); v = ax.cross(u)
    R = 0.9 + 0.015 * (k % 3)
    pts = [tuple(R*(math.cos(t)*u + math.sin(t)*v)) for t in (i/12*math.tau for i in range(12))]
    tube(f"Wrap{k}", pts, 0.075, Y, closed=True)
render("ball.png", (256, 256), 2.1)

# ---------------------------------------------------------------- knitting needle (birch, horizontal, point to the right)
clear()
W = D.materials.new("Birch"); W.use_nodes = True; b = W.node_tree.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = hexcol("#e2c08f"); b.inputs["Roughness"].default_value = 0.35; b.inputs["Coat Weight"].default_value = 0.4
K = D.materials.new("Knob"); K.use_nodes = True; b = K.node_tree.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = hexcol("#c97b6b"); b.inputs["Roughness"].default_value = 0.3; b.inputs["Coat Weight"].default_value = 0.6
L = 5.0; r = 0.06
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=L - 0.3, location=(-0.15, 0, 0), rotation=(0, math.radians(90), 0))
o = C.active_object; o.data.materials.append(W)
bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=r, radius2=0.012, depth=0.32, location=(L/2 - 0.14, 0, 0), rotation=(0, math.radians(90), 0))
o = C.active_object; o.data.materials.append(W)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.13, location=(-L/2 - 0.05, 0, 0))
o = C.active_object; o.data.materials.append(K)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.085, depth=0.06, location=(-L/2 + 0.08, 0, 0), rotation=(0, math.radians(90), 0))
o = C.active_object; o.data.materials.append(K)
for o in D.objects:
    if o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
render("needle.png", (1400, 84), 5.6)
print("SPRITES DONE")
