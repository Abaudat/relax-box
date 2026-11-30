# Renders only the game-box layers (both framings) into art/final, for export.py.
import bpy, os
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.refresh_devices()
for d in prefs.devices: d.use = (d.type == 'OPTIX')
os.environ.setdefault("RB_OUT", r"D:\Projects\relax-box\art\final")
exec(open(r"D:\Projects\relax-box\art\build_room.py").read(), {"__name__": "__main__"})
g = {"__name__": "__main__"}; exec(open(r"D:\Projects\relax-box\art\layers.py").read(), g)
rb = bpy.app.driver_namespace['rb']
only = os.environ.get("BOX", "coin-matsuri")
for fr in ('portrait', 'landscape'):
    rb['set_framing'](fr); bpy.context.view_layer.update()
    rb['set_breath'](0.75); rb['set_tail'](0.0)
    g['render_layer']([o for o in g['BOX_OBJS'] if o.name.endswith(only)], f"box-{only}-{fr}", 256)
print("BOX DONE")
