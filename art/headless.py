import bpy, sys, os
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.refresh_devices()
for d in prefs.devices: d.use = (d.type == 'OPTIX')
exec(open(r"D:\Projects\relax-box\art\build_room.py").read(), {"__name__": "__main__"})
g = {"__name__": "__main__"}; exec(open(r"D:\Projects\relax-box\art\layers.py").read(), g)
g['run_all'](samples=256, boxes=False)
bpy.ops.wm.save_as_mainfile(filepath=r"D:\Projects\relax-box\art\room.blend")
print("HEADLESS DONE")
