import bpy, sys, os
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.refresh_devices()
for d in prefs.devices: d.use = (d.type == 'OPTIX')
exec(open(r"D:\Projects\relax-box\art\build_room.py").read(), {"__name__": "__main__"})
g = {"__name__": "__main__"}; exec(open(r"D:\Projects\relax-box\art\layers.py").read(), g)
g['run']('landscape', samples=256, cats=False)
print("HEADLESS DONE")
