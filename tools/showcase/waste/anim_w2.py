"""Waste Connections Film 02 "Start service in five steps" (the mobile ordering flow). Usage:
  Blender -b -P anim_w2.py -- <ui_dir> <out_dir> [start end] [percent]
<ui_dir> is ui_w2.py's output. Preview: Eevee 800x540. FINAL=1 [SPP]: Cycles 1600x1080. 25 fps; the 3D part runs
frames 80-520 (compose_w2.py opens and closes on licensed collection footage).

Same street as Film 01, later in the morning: clear sun, pale sky. Three product-scale wheelie carts (trash blue,
recycling green, yard-waste brown, as in the owner's designs) are rolled out to the kerb; a graphite phone tilts up
from the sidewalk and runs the real flow (rebuilt screens). Cards lift out of the phone with weight; the carts
answer the interface: the trash cart's lid opens at "Update total", trash and recycling step forward when they are in
the cart, yard waste stays back (Quantity: 0).
  B  80-175  carts roll in to the kerb; the phone tilts up from the sidewalk; splash -> service; scroll
  C 175-247  "Most Common Service For Home" lifts out; Get recommended service
  D 247-380  garbage bin screen; the GARBAGE BIN card lifts; Update total, the blue lid opens
  E 380-455  My Cart: trash and recycling step forward; the total lifts; Go to checkout
  F 455-520  checkout -> Thank You; the phone turns face-on, push in on the check"""
import bpy, sys, os, math, json
from mathutils import Vector, Quaternion, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, cart3d
for m in (phone, phone2, cart3d): importlib.reload(m)
from phone import reset_scene, mat, area
from phone2 import build_phone, card_light, P
from cart3d import build_cart, CART_COLORS

argv = sys.argv[sys.argv.index('--') + 1:]
UI, OUT = argv[0], argv[1]
START = int(argv[2]) if len(argv) > 2 else 80
END = int(argv[3]) if len(argv) > 3 else 520
PCT = int(argv[4]) if len(argv) > 4 else 100
FINAL = os.environ.get('FINAL') == '1'
R = math.radians
META = json.load(open(os.path.join(UI, 'meta.json'))); T = META['T']

s = reset_scene(res=(1600, 1080) if FINAL else (800, 540), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.render.resolution_percentage = PCT; s.frame_start, s.frame_end = START, END
s.render.film_transparent = False; s.render.image_settings.color_mode = 'RGB'
s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
if FINAL:
    s.cycles.device = 'GPU'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    s.cycles.samples = int(os.environ.get('SPP', '64')); s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 4
    s.render.use_persistent_data = True
else:
    s.eevee.taa_render_samples = int(os.environ.get('TAA', '24'))
    try: s.eevee.use_shadows = True; s.eevee.use_raytracing = True
    except Exception: pass
s.render.use_motion_blur = os.environ.get('NOMB') != '1'; s.render.motion_blur_shutter = .35
s.render.filepath = OUT + '/m_'

# ---------- sky: clear morning ----------
wt = s.world.node_tree; bg = wt.nodes['Background']
tc = wt.nodes.new('ShaderNodeTexCoord'); sep = wt.nodes.new('ShaderNodeSeparateXYZ'); ramp = wt.nodes.new('ShaderNodeValToRGB')
wt.links.new(tc.outputs['Generated'], sep.inputs[0])
mp = wt.nodes.new('ShaderNodeMapRange'); mp.inputs['From Min'].default_value = -.05; mp.inputs['From Max'].default_value = .6
wt.links.new(sep.outputs['Z'], mp.inputs['Value']); wt.links.new(mp.outputs['Result'], ramp.inputs['Fac'])
el = ramp.color_ramp.elements; el[0].position = 0; el[1].position = 1; el.new(.15)
for e, c in zip(sorted(el, key=lambda e: e.position), [(.92, .90, .86, 1), (.66, .78, .92, 1), (.24, .44, .78, 1)]): e.color = c
wt.links.new(ramp.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 1.0
amb = wt.nodes.new('ShaderNodeBackground'); wt.links.new(ramp.outputs['Color'], amb.inputs['Color']); amb.inputs['Strength'].default_value = .35
lp = wt.nodes.new('ShaderNodeLightPath'); mx = wt.nodes.new('ShaderNodeMixShader')
wt.links.new(lp.outputs['Is Camera Ray'], mx.inputs['Fac']); wt.links.new(amb.outputs[0], mx.inputs[1]); wt.links.new(bg.outputs[0], mx.inputs[2])
wt.links.new(mx.outputs[0], wt.nodes['World Output'].inputs['Surface'])

# ---------- set: the same sidewalk and kerb as Film 01 ----------
def concrete(name, base, rough=.86, scale=38., bump=.18):
    m = mat(name, **{'Base Color': base, 'Roughness': rough}); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = scale; n1.inputs['Detail'].default_value = 12
    n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 3.2; n2.inputs['Detail'].default_value = 4
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['A'].default_value = base
    mix.inputs['B'].default_value = tuple(c * .8 for c in base[:3]) + (1,)
    nt.links.new(n2.outputs['Fac'], mix.inputs['Factor']); nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .002
    nt.links.new(n1.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
KERB_Y, KERB_H = -.30, .10
walk_m = concrete('Walk', (.50, .50, .49, 1)); kerb_m = concrete('Kerb', (.56, .56, .55, 1), scale=55)
asph_m = concrete('Asphalt', (.07, .072, .076, 1), rough=.92, scale=140, bump=.35)
def box(name, x0, x1, y0, y1, z0, z1, m, bev=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = (x1 - x0, y1 - y0, z1 - z0); o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    bpy.ops.object.transform_apply(scale=True)
    if bev: b = o.modifiers.new('bev', 'BEVEL'); b.width = bev; b.segments = 3
    o.data.materials.append(m); return o
for i in range(-6, 7):
    box('Slab%d' % i, i * .9 + .004, (i + 1) * .9 - .004, KERB_Y + .16, 14, -.06, 0, walk_m, bev=.004)
box('Joint', -6, 6, KERB_Y + .16, 14, -.07, -.004, mat('JointM', **{'Base Color': (.05, .05, .05, 1), 'Roughness': 1}))
for i in range(-6, 6):
    box('Kerb%d' % i, i * 1. + .003, (i + 1) * 1. - .003, KERB_Y, KERB_Y + .158, -KERB_H - .02, .0, kerb_m, bev=.012)
box('Road', -40, 40, -30, KERB_Y + .02, -KERB_H - .06, -KERB_H, asph_m)

# ---------- light: clear morning sun from the left-back, sky fill, reflection cards for the phone ----------
sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); bpy.context.collection.objects.link(sun)
sun.data.angle = R(1.0); sun.data.energy = 5.2; sun.data.color = (1, .93, .84)
el_, az = R(30), R(-62)
d = Vector((math.cos(el_) * math.sin(az), math.cos(el_) * math.cos(az), math.sin(el_)))
sun.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
fill = area('SkyFill', (.2, -1.4, 1.2), (0, 0, .05), 2.4, 26, (.78, .86, 1.0)); fill.visible_glossy = False
card_light('Top', (.05, -.15, .8), (0, 0, .08), .7, .3, 2.0)
card_light('Strip', (.45, -.35, .18), (0, 0, .09), .04, .5, 9.0)
card_light('SweepL', (-.5, -.45, .3), (0, 0, .09), .5, .4, 1.6, (.85, .9, 1))

def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)
def fcurves(o):
    ad = o.animation_data
    if not ad or not ad.action: return []
    try: return list(ad.action.fcurves)
    except AttributeError:
        return [fc for l in ad.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
def smooth(o, constant=()):
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            kp.interpolation = 'CONSTANT' if int(kp.co.x) in constant else 'BEZIER'
            if kp.interpolation == 'BEZIER': kp.easing = 'AUTO'

# ---------- carts: rolled out to the kerb ----------
carts = {}
HOME = {'trash': Vector((.115, .035, 0)), 'recy': Vector((.205, .045, 0)), 'yard': Vector((.295, .055, 0))}
for i, k in enumerate(('trash', 'recy', 'yard')):
    c = build_cart('Cart_' + k, CART_COLORS[k], H=.12); carts[k] = c
    c.rotation_mode = 'XYZ'; h = HOME[k]; yaw = R(-14)
    f0 = 80 + i * 8; f1 = f0 + 30
    # rolled in from the right on its wheels (tilted back), set down, rocks once
    for f, x, tilt in ((f0, h.x + .30, -16), (f1 - 6, h.x + .02, -14), (f1, h.x, 0), (f1 + 5, h.x, 2.5), (f1 + 10, h.x, 0)):
        c.location = (x, h.y, 0); c.rotation_euler = (R(tilt), 0, yaw)
        c.keyframe_insert('location', frame=f); c.keyframe_insert('rotation_euler', frame=f)
    if k in ('trash', 'recy'):     # in the cart: step forward towards the kerb, a small hop
        g0 = 398 + (0 if k == 'trash' else 7)
        for f, dy, dz, tilt in ((g0, 0, 0, 0), (g0 + 8, -.022, .012, -6), (g0 + 16, -.045, 0, 0), (g0 + 20, -.045, 0, 2), (g0 + 25, -.045, 0, 0)):
            c.location = (h.x, h.y + dy, dz); c.rotation_euler = (R(tilt), 0, yaw)
            c.keyframe_insert('location', frame=f); c.keyframe_insert('rotation_euler', frame=f)
    smooth(c)
lidp = bpy.data.objects[carts['trash']['lid']]           # the trash lid opens at "Update total"
for f, a in ((338, 0), (352, -78), (368, -78), (380, 0), (384, -4), (388, 0)):
    lidp.rotation_euler = (R(a), 0, 0); lidp.keyframe_insert('rotation_euler', frame=f)
smooth(lidp)

# ---------- phone: graphite, tilts up from the sidewalk ----------
ph = build_phone('Phone', screen=os.path.join(UI, 'screen', 's_0001.png'), sequence=(1, 520), metal=(.17, .175, .18, 1), rough=.22)
ph.rotation_mode = 'XYZ'
PH = {  # f: (location, rotation degrees XYZ)
    80: ((-.02, -.02, P['d'] / 2 + .0002), (0, 0, -18)),          # lying on the sidewalk, screen up
    104: ((-.02, -.03, P['d'] / 2 + .0002), (0, 0, -18)),
    142: ((-.02, -.05, .092), (90, 0, -14)),                       # tilted up, hovering, facing the street
    176: ((-.02, -.05, .094), (88, 0, -8)),
    246: ((-.025, -.05, .094), (88, 0, -2)),
    262: ((-.02, -.05, .094), (89, 0, 12)),                        # turns towards the carts for the bin screen
    372: ((-.02, -.05, .094), (88, 0, 16)),
    392: ((-.02, -.06, .094), (88, 0, 4)),
    452: ((-.02, -.06, .094), (88, 0, -4)),
    486: ((-.01, -.07, .095), (90, 0, 0)),                         # face-on for the confirmation
    520: ((-.01, -.07, .095), (90, 0, 0)),
}
for f, (loc, rot) in PH.items():
    ph.location = loc; ph.rotation_euler = tuple(R(a) for a in rot)
    ph.keyframe_insert('location', frame=f); ph.keyframe_insert('rotation_euler', frame=f)
smooth(ph)

def screen_pt(f, x, y, n=.0003):
    """visible-screen CSS px (390x844) -> world point on the phone display at frame f"""
    s.frame_set(f)
    return ph.matrix_world @ Vector(((x / 390 - .5) * P['sw'], (.5 - y / 844) * P['sh'], P['d'] / 2 + n))
def screen_q(f): s.frame_set(f); return ph.matrix_world.to_quaternion()

def img_plane(name, path, width, emit=.42):
    img = bpy.data.images.load(path); wpx, hpx = img.size
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = (width, width * hpx / wpx, 1); bpy.ops.object.transform_apply(scale=True)
    m = bpy.data.materials.new(name + 'M'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Cubic'
    nt.links.new(tx.outputs['Color'], b.inputs['Base Color']); nt.links.new(tx.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = emit; b.inputs['Roughness'].default_value = .35
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); nt.links.new(tx.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(tx.outputs['Alpha'], b.inputs['Alpha'])
    try: m.surface_render_method = 'DITHERED'
    except Exception: pass
    o.data.materials.append(m); o.rotation_mode = 'QUATERNION'
    return o
def kq(o, f, loc, q, sc=1.0):
    o.location = loc; o.rotation_quaternion = q; o.scale = (sc, sc, sc)
    for p_ in ('location', 'rotation_quaternion', 'scale'): o.keyframe_insert(p_, frame=f)
def vis(o, frames):
    for f, v in frames:
        o.hide_render = not v; o.hide_viewport = not v
        o.keyframe_insert('hide_render', frame=f); o.keyframe_insert('hide_viewport', frame=f)

# ---------- cards lift out of the phone ----------
lifted = []
def lift(key, f0, f1, side, out=.07, up=.012, grow=1.35, turn=10):
    x, y, w, h = META['cards'][key]
    o = img_plane('Card_' + key, os.path.join(UI, 'layers', key + '.png'), w / 390 * P['sw'])
    p0 = screen_pt(f0, x + w / 2, y + h / 2, .0006); q0 = screen_q(f0)
    nrm = (q0 @ Vector((0, 0, 1))).normalized(); rgt = (q0 @ Vector((1, 0, 0))).normalized()
    pout = p0 + nrm * out + rgt * side + Vector((0, 0, up))
    qout = q0 @ Quaternion(Vector((0, 1, 0)), R(-turn if side > 0 else turn)) @ Quaternion(Vector((1, 0, 0)), R(-4))
    p1 = screen_pt(f1, x + w / 2, y + h / 2, .0006); q1 = screen_q(f1)
    kq(o, f0, p0, q0, 1.0)
    kq(o, f0 + 8, p0 + nrm * out * .35 + Vector((0, 0, up * .5)), q0, 1.06)         # picked up
    kq(o, f0 + 18, pout, qout, grow)                                                    # carried out
    kq(o, f1 - 12, pout + nrm * .006, qout, grow)                                       # held, drifting
    kq(o, f1 - 3, p1 + nrm * .004, q1, 1.01)                                            # set back
    kq(o, f1, p1, q1, 1.0)
    vis(o, [(1, False), (f0, True), (f1 + 1, False)])
    smooth(o); lifted.append(o)
    return pout
OUT_COMMON = lift('common', T['lift1'][0], T['lift1'][1], .06, out=.035, grow=1.15)
OUT_GARB = lift('garbage', T['lift2'][0], T['lift2'][1], -.055, out=.035, grow=1.25)
OUT_TOTAL = lift('total', T['lift3'][0], T['lift3'][1], .065, out=.035, grow=1.4)

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
PC = lambda f: screen_pt(f, 195, 422, 0)
CARTS = Vector((.205, .04, .06))
CAMK = {  # f: (position, look-at, focus, f-stop)
    80: (Vector((.46, -.50, .04)), Vector((.30, .03, .05)), CARTS + Vector((.06, 0, 0)), 3.2),                  # low on the kerb: carts roll in
    120: (Vector((.22, -.50, .06)), Vector((.08, .0, .05)), Vector((.05, -.02, .05)), 3.2),
    150: (Vector((.06, -.40, .11)), PC(150) + Vector((.03, 0, -.005)), PC(150), 3.5),         # the phone is up
    176: (PC(176) + Vector((-.03, -.27, .015)), PC(176) + Vector((-.01, 0, 0)), PC(176), 3.5),
    200: (PC(200) + Vector((-.06, -.40, .03)), (PC(200) + OUT_COMMON) / 2, (PC(200) + OUT_COMMON) / 2, 8.0),  # the card
    236: (PC(236) + Vector((-.04, -.37, .03)), (PC(236) + OUT_COMMON) / 2 + Vector((.005, 0, 0)), (PC(236) + OUT_COMMON) / 2, 8.0),
    262: (PC(262) + Vector((.07, -.28, .02)), PC(262) + Vector((.02, 0, 0)), PC(262), 3.5),    # orbit right: the carts behind
    326: (PC(326) + Vector((.09, -.24, .01)), PC(326) + Vector((.025, 0, -.01)), PC(326), 3.5),
    348: (PC(348) + Vector((.09, -.50, .04)), (OUT_GARB + carts['trash'].location + Vector((0, 0, .08))) / 2, (OUT_GARB + PC(348)) / 2, 8.0),
    376: (PC(376) + Vector((.11, -.48, .04)), (OUT_GARB + carts['trash'].location + Vector((0, 0, .08))) / 2, (OUT_GARB + PC(376)) / 2, 8.0),
    396: (Vector((.07, -.50, .10)), Vector((.13, .0, .07)), Vector((.12, -.02, .07)), 5.0),     # wide: carts step forward
    428: (Vector((.06, -.58, .11)), (PC(428) + CARTS) / 2 + Vector((0, 0, .01)), (PC(428) + CARTS) / 2, 8.0),
    456: (PC(456) + Vector((-.02, -.30, .02)), PC(456), PC(456), 4.0),
    500: (PC(500) + Vector((0, -.20, .006)), PC(500) + Vector((0, 0, .02)), PC(500), 4.0),     # face-on, push in on the check
    520: (PC(520) + Vector((0, -.16, .005)), PC(520) + Vector((0, 0, .024)), PC(520), 4.0),
}
for f, (p_, t_, fc_, fs) in CAMK.items():
    cam.location = p_; tgt.location = t_; fo.location = fc_
    for o in (cam, tgt, fo): o.keyframe_insert('location', frame=f)
    cam.data.dof.aperture_fstop = fs; cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
tcn = cam.constraints.new('TRACK_TO'); tcn.target = tgt; tcn.track_axis = 'TRACK_NEGATIVE_Z'; tcn.up_axis = 'UP_Y'
cam.data.dof.focus_object = fo
for o in (cam, tgt, fo): smooth(o)
s.frame_set(START)

if os.environ.get('SAVE_BLEND'):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('NO_RENDER') != '1':
    bpy.ops.render.render(animation=True)
