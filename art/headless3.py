import bpy, os, json
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.refresh_devices()
for d in prefs.devices: d.use = (d.type == 'OPTIX')
exec(open(r"D:\Projects\relax-box\art\build_room.py").read(), {"__name__": "__main__"})
g = {"__name__": "__main__"}; exec(open(r"D:\Projects\relax-box\art\layers.py").read(), g)
lay = {fr: g['run'](fr, samples=256, cats=False) for fr in ('portrait', 'landscape')}
json.dump(lay, open(os.path.join(os.environ['RB_OUT'], 'layout-raw.json'), 'w'), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=r"D:\Projects\relax-box\art\room.blend")
print("HEADLESS DONE")
