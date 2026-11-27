# Cozy Knit — renders the game plate, cat frames and layout for both framings.
# Headless:  RB_OUT=<dir> blender -b --factory-startup -P art/knit_render.py
import bpy, os, json, math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.refresh_devices()
for d in prefs.devices: d.use = (d.type == 'OPTIX')
exec(open(r"D:\Projects\relax-box\art\build_room.py").read(), {"__name__": "__main__"})
exec(open(r"D:\Projects\relax-box\art\knit_scene.py").read(), {"__name__": "__main__"})
C = bpy.context; D = bpy.data; scene = C.scene
rb = bpy.app.driver_namespace['rb']; K = bpy.app.driver_namespace['knit']
OUT = os.environ.get("RB_OUT") or r"D:\Projects\relax-box\art\knit_out"
os.makedirs(OUT, exist_ok=True)
SAMPLES = int(os.environ.get("SAMPLES", 256)); PCT = int(os.environ.get("PCT", 100))
ONLY = os.environ.get("ONLY")  # 'plate' to skip cat frames

def proj(co):
    v = world_to_camera_view(scene, scene.camera, Vector(co))
    return [v.x, 1 - v.y]

def render(path, samples, transparent):
    scene.render.film_transparent = transparent
    scene.cycles.samples = samples; scene.cycles.seed = 0; scene.render.resolution_percentage = PCT
    scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    scene.render.filepath = path; bpy.ops.render.render(write_still=True)

def reset_flags():
    for o in D.objects:
        o.is_holdout = False
        if o.type in ('MESH', 'CURVE', 'META'): o.hide_render = o.get("hidden", False)
    D.objects["WinCut"].hide_render = True
for o in D.objects:
    if o.type in ('MESH', 'CURVE', 'META') and o.hide_render: o["hidden"] = True

CAT_OBJS = list(D.collections["Cat"].all_objects); TAIL = D.objects["CatTail"]
PAW = D.objects["CatPawR"]; PAW0 = PAW.location.copy()
ears = [D.objects[n] for n in ("CatEarL", "CatEarR", "CatEarInL", "CatEarInR")]
ears0 = [o.rotation_euler.copy() for o in ears]
arm = D.objects["ArmchairRoot"]
# foreleg used only by the "bat" frames: a soft capsule from the shoulder to the paw
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.034, depth=1.0)
LEG = C.active_object; LEG.name = "CatLeg"; LEG.data.materials.append(rb['M']['tabby'])
for p_ in LEG.data.polygons: p_.use_smooth = True
for uc in list(LEG.users_collection): uc.objects.unlink(LEG)
D.collections["Cat"].objects.link(LEG); LEG.parent = D.objects["CatRoot"]; LEG.hide_render = True; LEG["hidden"] = True
SHOULDER = Vector((0.2, 0.1, 0.1)); CAT_OBJS.append(LEG)
def place_leg(paw):
    d = paw - SHOULDER; LEG.location = SHOULDER + d/2; LEG.scale = (1, 1, d.length)
    LEG.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
def arm_pt(x, y, z): return arm.matrix_world @ Vector((x, y, z))

def cat_pose(i):
    for o, r in zip(ears, ears0): o.rotation_euler = r.copy()
    PAW.location = PAW0.copy(); LEG.hide_render = True
    if i == 'purr':
        rb['set_breath'](0.25); rb['set_tail'](0.25)
        for o in ears: o.rotation_euler.x -= math.radians(10)
    elif str(i).startswith('bat'):
        k = int(str(i)[3:])
        rb['set_breath'](0.5); rb['set_tail'](0.4 + 0.2*k)
        PAW.location = [Vector((0.24, 0.36, 0.11)), Vector((0.2, 0.46, 0.07))][k - 1]
        place_leg(PAW.location); LEG.hide_render = False
    else:
        ph = i / 6; rb['set_breath'](ph); rb['set_tail'](ph)
    C.view_layer.update()

def run(fr):
    K['set_framing'](fr); C.view_layer.update()
    f = {'w': scene.render.resolution_x, 'h': scene.render.resolution_y}
    # plate: cat body at rest, no tail (frames overlay it)
    reset_flags(); TAIL.hide_render = True; cat_pose(4)
    render(os.path.join(OUT, f"plate-{fr}.png"), SAMPLES, False)
    wx0, wx1, wz0, wz1 = rb['window']; gy = 4.05
    f['window'] = [proj((wx0, gy, wz1)), proj((wx1, gy, wz1)), proj((wx1, gy, wz0)), proj((wx0, gy, wz0))]
    lamp = D.objects["LampBulb"].location; lc = proj(lamp); edge = proj(lamp + Vector((0.9, 0, 0)))
    f['lamp'] = {"x": lc[0], "y": lc[1], "r": abs(edge[0] - lc[0])}
    m = D.objects["Mug"].location; sp = proj((m.x, m.y, m.z + 0.09)); f['steam'] = {"x": sp[0], "y": sp[1]}
    # working yarn ball rests on the front of the cat's armrest
    bc = arm_pt(0.55, 0.27, 0.775 + 0.07); b0 = proj(bc); b1 = proj(bc + Vector((0.07, 0, 0)))
    f['ball'] = {"x": b0[0], "y": b0[1], "r": abs(b1[0] - b0[0])}
    f['seat'] = proj(K['SEAT'])
    if ONLY == 'plate': return f
    # cat frames: opaque render with cat + crisp mask of the cat only
    for i in list(range(6)) + ['purr', 'bat1', 'bat2']:
        cat_pose(i); reset_flags()
        if str(i).startswith('bat'): LEG.hide_render = False
        render(os.path.join(OUT, f"cat-{i}-{fr}.png"), SAMPLES // 2, False)
        keep = {o.name for o in CAT_OBJS}
        for o in D.objects:
            if o.type in ('MESH', 'CURVE', 'META') and not o.hide_render and o.name not in keep: o.is_holdout = True
        render(os.path.join(OUT, f"cat-{i}-{fr}-mask.png"), 16, True)
    reset_flags(); cat_pose(4); scene.render.film_transparent = False
    return f

lay = {fr: run(fr) for fr in (os.environ.get("FRAMINGS") or "portrait,landscape").split(",")}
json.dump(lay, open(os.path.join(OUT, "layout-raw.json"), "w"), indent=1)
print("KNIT RENDER DONE")
