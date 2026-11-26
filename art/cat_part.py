# ---------------------------------------------------------------- the cat (original Relax Box cat: chubby ginger tabby, curled asleep)
# cat-local axes: +x = body axis (head end), +y = front (towards camera), z up. Origin sits on the seat cushion.
def tabby_mat(name):
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave"); wave.wave_type = 'BANDS'; wave.bands_direction = 'X'
    wave.inputs["Scale"].default_value = 3.2; wave.inputs["Distortion"].default_value = 2.5; wave.inputs["Detail"].default_value = 1.5
    sr = nt.nodes.new("ShaderNodeValToRGB")  # stripes: sharpen
    sr.color_ramp.elements[0].position = 0.55; sr.color_ramp.elements[1].position = 0.75
    sr.color_ramp.elements[0].color = hexcol("#e8a160"); sr.color_ramp.elements[1].color = hexcol("#c86f34")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    zr = nt.nodes.new("ShaderNodeMapRange"); zr.inputs["From Min"].default_value = 0.03; zr.inputs["From Max"].default_value = 0.08
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = 'RGBA'
    mix.inputs[7].default_value = hexcol("#f8e7d0")  # B = cream (underside)
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], sr.inputs["Fac"])
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"]); nt.links.new(sep.outputs["Z"], zr.inputs["Value"])
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    nt.links.new(zr.outputs["Result"], inv.inputs[1])
    nt.links.new(inv.outputs["Value"], mix.inputs["Factor"])
    nt.links.new(sr.outputs["Color"], mix.inputs[6])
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
ball((-0.05, 0.0, 0.09), 0.30, 'ELLIPSOID', (1.35, 0.95, 0.55))   # loaf body
ball((-0.17, -0.02, 0.11), 0.24)                                  # haunch
ball((0.18, 0.07, 0.12), 0.23)                                     # head
ball((0.18, 0.11, 0.09), 0.16, 'ELLIPSOID', (1.35, 0.8, 0.75))     # chubby cheeks
mbo = D.objects.new("CatBody", mb); catp(mbo); mb.materials.append(M['tabby'])

def face_sphere(name, r, co, m, scale=(1, 1, 1)):
    return catp(sphere(name, r, co, m, c=CAT, scale=scale))
# cream muzzle + chin, little pink nose
face_sphere("CatMuzzleL", 0.034, (0.155, 0.185, 0.085), M['furW'], (1.1, 0.8, 0.85))
face_sphere("CatMuzzleR", 0.034, (0.215, 0.185, 0.085), M['furW'], (1.1, 0.8, 0.85))
face_sphere("CatNose", 0.013, (0.185, 0.21, 0.104), M['catPink'], (1.4, 0.8, 0.9))
# closed eyes: soft downward arcs
for s, ex in (("L", 0.125), ("R", 0.245)):
    t = torus(f"CatEye{s}", 0.022, 0.0058, (ex, 0.175, 0.14), M['catDark'], c=CAT, rot=(math.radians(-80), 0, 0))
    bm_ = bmesh.new(); bm_.from_mesh(t.data)
    bmesh.ops.delete(bm_, geom=[v for v in bm_.verts if v.co.y < -0.002], context='VERTS'); bm_.to_mesh(t.data); bm_.free()
    catp(t)
# rosy cheeks
for s, ex in (("L", 0.105), ("R", 0.265)):
    blush = mat(f"Blush{s}", "#e99a8c", rough=0.9); blush.blend_method = 'BLEND' if hasattr(blush, 'blend_method') else None
    face_sphere(f"CatBlush{s}", 0.022, (ex, 0.17, 0.105), M['catPink'], (1.2, 0.4, 0.7))
# ears: soft rounded cones
for s, ex, tilt in (("L", 0.1, -22), ("R", 0.265, 22)):
    e = cyl(f"CatEar{s}", 0.058, 0.095, (ex, 0.07, 0.245), M['tabby'], c=CAT, verts=24, r2=0.012, bev=0.0, rot=(math.radians(-12), math.radians(tilt), 0))
    subsurf(e, 2); catp(e)
    ei = cyl(f"CatEarIn{s}", 0.036, 0.06, (ex + (0.004 if s == 'L' else -0.004), 0.098, 0.238), M['catPink'], c=CAT, verts=24, r2=0.008, bev=0.0, rot=(math.radians(-12), math.radians(tilt), 0))
    subsurf(ei, 2); catp(ei)
# front paws tucked under the chin
for s, px in (("L", 0.09), ("R", 0.29)):
    face_sphere(f"CatPaw{s}", 0.042, (px, 0.17, 0.03), M['furW'], (1.0, 1.35, 0.65))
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
    # gentle breathing: body ellipsoid swells slightly
    e = mb.elements[0]; k = 1 + 0.035 * math.sin(phase * math.tau)
    e.size_z = 0.55 * k; e.size_y = 0.95 * (1 + (k - 1) * 0.5)
