import bpy, math
from mathutils import Vector
SCR = r"C:\Users\granb\AppData\Local\Temp\claude\72cdc4bcea74ddbd\b93d1c33-697b-454f-9aee-7c5409fe0d05\scratchpad"
def _render(path, pct, samples):
    s = bpy.context.scene; s.cycles.samples = samples; s.render.resolution_percentage = pct
    s.render.filepath = path; bpy.ops.render.render(write_still=True)
def closeup(objname, scale, name, pct=60, samples=48, yaw=45, pitch=30):
    s = bpy.context.scene; cam = bpy.data.objects['Camera']
    loc, sc, rx, ry = cam.location.copy(), cam.data.ortho_scale, s.render.resolution_x, s.render.resolution_y
    bpy.context.view_layer.update(); t = bpy.data.objects[objname].matrix_world.translation.copy()
    y, p = math.radians(yaw), math.radians(pitch)
    d = Vector((math.sin(y)*math.cos(p), -math.cos(y)*math.cos(p), math.sin(p)))
    rot = cam.rotation_euler.copy(); cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler(); cam.location = t + d*14; cam.data.ortho_scale = scale; s.render.resolution_x = s.render.resolution_y = 800
    _render(SCR + "\\" + name, pct, samples)
    cam.rotation_euler = rot; cam.location, cam.data.ortho_scale, s.render.resolution_x, s.render.resolution_y = loc, sc, rx, ry
def framing(fr, name, pct=40, samples=48):
    bpy.app.driver_namespace['rb']['set_framing'](fr); _render(SCR + "\\" + name, pct, samples)
def build():
    exec(open(r"D:\Projects\relax-box\art\build_room.py").read(), {"__name__": "__main__"})
