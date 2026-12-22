"""Waste Connections Film 01 "Find my best waste service". Usage:
  Blender -b -P anim_w1.py -- <ui_dir> <out_dir> [start end] [percent]
<ui_dir> is ui_w1.py's output (laptop/, bar/, layers/). Preview: Eevee 800x540. FINAL=1 [SPP]: Cycles 1600x1080.
25 fps, frames 1-500 (20 s). compose_w1.py adds type, logo and grade.

Identity "First light on the route" (unlike Travelers' warm dark studios and Mediary's white clinic daylight):
collection starts before sunrise, so the film runs from blue hour to the first sun on a concrete sidewalk at the
kerb. A space-grey laptop sits on the sidewalk like a model in the street; the camera rides low along the kerb like
a truck on its route; interface pieces are picked up, carried and set down with weight (the motion of a cart being
lifted and returned), and only the cart mascot is allowed to bounce.
  S1   1-80  first light: low lateral track along the kerb; the laptop comes into view; sky turns from blue hour
  S2  80-150 lift: push in; the find bar lifts off the screen towards the camera
  S3 150-226 find: close on the bar: caret in the address field, FIND pressed; the bar returns to its place
  S4 226-300 hi: the cart mascot jumps out of the hero, says "Hi!", lands back in place (prototype state 2)
  S5 300-404 scroll: new angle from the kerb; the page scrolls from the service cards to Commercial Service
  S6 404-460 set down: the three container cards lift off the page and are set down on the sidewalk
  S7 460-500 resolve: rise and pull back over the laptop, the cards and the sunrise"""
import bpy, sys, os, math, json
from mathutils import Vector, Quaternion, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, laptop
for m in (phone, phone2, laptop): importlib.reload(m)
from phone import reset_scene, mat, area
from phone2 import card_light
from laptop import build_laptop, L

argv = sys.argv[sys.argv.index('--') + 1:]
UI, OUT = argv[0], argv[1]
START = int(argv[2]) if len(argv) > 2 else 1
END = int(argv[3]) if len(argv) > 3 else 500
PCT = int(argv[4]) if len(argv) > 4 else 100
FINAL = os.environ.get('FINAL') == '1'
R = math.radians
META = json.load(open(os.path.join(UI, 'layers', 'meta.json')))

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
    s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 4
    s.render.use_persistent_data = True
else:
    s.eevee.taa_render_samples = int(os.environ.get('TAA', '24'))
    try: s.eevee.use_shadows = True; s.eevee.use_raytracing = True
    except Exception: pass
s.render.use_motion_blur = os.environ.get('NOMB') != '1'; s.render.motion_blur_shutter = .35
s.render.filepath = OUT + '/w_'

def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)

# ---------- sky: blue hour turning to first sun ----------
wt = s.world.node_tree; bg = wt.nodes['Background']
grad = wt.nodes.new('ShaderNodeTexGradient'); tc = wt.nodes.new('ShaderNodeTexCoord'); sep = wt.nodes.new('ShaderNodeSeparateXYZ')
ramp = wt.nodes.new('ShaderNodeValToRGB')
wt.links.new(tc.outputs['Generated'], sep.inputs[0])
# vertical gradient by the view direction's Z: horizon warm, zenith deep blue
mp = wt.nodes.new('ShaderNodeMapRange'); mp.inputs['From Min'].default_value = -.05; mp.inputs['From Max'].default_value = .55
wt.links.new(sep.outputs['Z'], mp.inputs['Value']); wt.links.new(mp.outputs['Result'], ramp.inputs['Fac'])
el = ramp.color_ramp.elements
el[0].position = 0.0; el[1].position = 1.0
el.new(.12); el.new(.35)
def sky_cols(t):   # t 0 = blue hour, 1 = sunrise
    lerp = lambda a, b: tuple(a[i] + (b[i] - a[i]) * t for i in range(3)) + (1,)
    return [lerp((.10, .16, .30), (.98, .62, .36)),   # horizon
            lerp((.10, .18, .36), (.86, .62, .52)),
            lerp((.04, .09, .22), (.30, .42, .62)),
            lerp((.012, .03, .09), (.05, .13, .30))]   # zenith
order = sorted(el, key=lambda e: e.position)
for f, t in ((1, 0.), (60, .12), (200, .45), (330, .7), (460, .95), (500, 1.)):
    for e, c in zip(order, sky_cols(t)):
        e.color = c; e.keyframe_insert('color', frame=f)
wt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
for f, st in ((1, .55), (500, 1.0)):
    bg.inputs['Strength'].default_value = st; bg.inputs['Strength'].keyframe_insert('default_value', frame=f)
# the camera sees the full sky; surfaces get a much weaker share of it, so the low sun can model them
amb = wt.nodes.new('ShaderNodeBackground'); wt.links.new(ramp.outputs['Color'], amb.inputs['Color'])
for f, st in ((1, .22), (500, .16)):
    amb.inputs['Strength'].default_value = st; amb.inputs['Strength'].keyframe_insert('default_value', frame=f)
lp = wt.nodes.new('ShaderNodeLightPath'); mx = wt.nodes.new('ShaderNodeMixShader')
wt.links.new(lp.outputs['Is Camera Ray'], mx.inputs['Fac']); wt.links.new(amb.outputs[0], mx.inputs[1]); wt.links.new(bg.outputs[0], mx.inputs[2])
wt.links.new(mx.outputs[0], wt.nodes['World Output'].inputs['Surface'])

# ---------- set: concrete sidewalk, kerb, asphalt ----------
def concrete(name, base, rough=.86, scale=38., bump=.18):
    m = mat(name, **{'Base Color': base, 'Roughness': rough}); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = scale; n1.inputs['Detail'].default_value = 12
    n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 3.2; n2.inputs['Detail'].default_value = 4
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['A'].default_value = base
    mix.inputs['B'].default_value = tuple(c * .78 for c in base[:3]) + (1,)
    nt.links.new(n2.outputs['Fac'], mix.inputs['Factor']); nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .002
    nt.links.new(n1.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
KERB_Y, KERB_H = -.30, .10
walk_m = concrete('Walk', (.46, .46, .45, 1)); kerb_m = concrete('Kerb', (.52, .52, .51, 1), scale=55)
asph_m = concrete('Asphalt', (.06, .062, .066, 1), rough=.92, scale=140, bump=.35)
def box(name, x0, x1, y0, y1, z0, z1, m, bev=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = (x1 - x0, y1 - y0, z1 - z0); o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    bpy.ops.object.transform_apply(scale=True)
    if bev: b = o.modifiers.new('bev', 'BEVEL'); b.width = bev; b.segments = 3
    o.data.materials.append(m); return o
# sidewalk slabs with expansion joints every 0.9 m, a kerb stone along its front, asphalt below
for i in range(-6, 7):
    box('Slab%d' % i, i * .9 + .004, (i + 1) * .9 - .004, KERB_Y + .16, 14, -.06, 0, walk_m, bev=.004)
box('Joint', -6, 6, KERB_Y + .16, 14, -.07, -.004, mat('JointM', **{'Base Color': (.05, .05, .05, 1), 'Roughness': 1}))
for i in range(-6, 6):
    box('Kerb%d' % i, i * 1. + .003, (i + 1) * 1. - .003, KERB_Y, KERB_Y + .158, -KERB_H - .02, .0, kerb_m, bev=.012)
box('Road', -40, 40, -30, KERB_Y + .02, -KERB_H - .06, -KERB_H, asph_m)
# a far street edge: low dark blocks well out of focus, just enough to read as a street at dawn
# no far street: the sidewalk runs out into the dawn sky

# ---------- light: a low sun that rises a little, warming; cool sky fill ----------
sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); bpy.context.collection.objects.link(sun)
sun.data.angle = R(1.2)
def sun_at(f, elev, azim, energy, col):
    d = Vector((math.cos(R(elev)) * math.sin(R(azim)), math.cos(R(elev)) * math.cos(R(azim)), math.sin(R(elev))))
    sun.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); sun.keyframe_insert('rotation_euler', frame=f)
    sun.data.energy = energy; sun.data.keyframe_insert('energy', frame=f)
    sun.data.color = col; sun.data.keyframe_insert('color', frame=f)
# sun behind-left of the set (azimuth measured from +Y towards +X), skimming the sidewalk
for f, el_, az, en, col in ((1, 5.0, -78, .0, (1, .55, .35)), (60, 6.0, -78, 2.4, (1, .58, .38)),
                             (200, 9.0, -76, 5.5, (1, .70, .50)), (400, 13.0, -74, 7.5, (1, .80, .62)), (500, 14.0, -73, 8.0, (1, .84, .68))):
    sun_at(f, el_, az, en, col)
fill = area('SkyFill', (.2, -1.6, 1.4), (0, 0, .05), 2.4, 30, (.62, .74, 1.0)); fill.visible_glossy = False
for f, en in ((1, 20), (200, 12), (500, 8)):
    fill.data.energy = en; fill.data.keyframe_insert('energy', frame=f)
card_light('Top', (.05, -.15, .9), (0, 0, 0), .9, .3, 1.6)
card_light('SweepL', (-.6, -.5, .45), (0, 0, .05), .8, .5, 1.2, (.75, .85, 1))
card_light('Warm', (-.7, .5, .12), (0, 0, .05), .6, .15, 3.0, (1, .7, .45))

# ---------- laptop: space grey, on the sidewalk ----------
SEQ = (1, 500)
lap = build_laptop('Laptop', screen=os.path.join(UI, 'laptop', 'l_0001.png'), sequence=SEQ, metal=(.24, .245, .255, 1), rough=.36,
                   keys=(.018, .018, .02, 1))
lap.location = (.02, .10, 0); lap.rotation_euler = (0, 0, R(-9))
bpy.context.view_layer.update()
lid = bpy.data.objects[lap['lid']]
QD = lid.matrix_world.to_quaternion()
DN = (QD @ Vector((0, 0, 1))).normalized(); DX = (QD @ Vector((1, 0, 0))).normalized(); DY = (QD @ Vector((0, 1, 0))).normalized()
VIS_PX = 1628                     # page px shown on the display (laptop_texture keeps a 38/900 browser bar)
BAR_V = 38.4 / 900
def page_uv(x, y):                # 2x page px of the current view -> display u, v (0..1 from the top-left)
    return x / 3024, BAR_V + (y / VIS_PX) * (1 - BAR_V)
def disp_pt(u, v, n=0.0):
    return lid.matrix_world @ Vector(((u - .5) * L['sw'], L['bot'] + (1 - v) * L['sh'], .0003 + n))
PX = L['sw'] / 3024               # metres per page px on the display

# ---------- lifted layers ----------
def img_plane(name, path, width, emit=.9, seq=None, lit=.35):
    img = bpy.data.images.load(path); wpx, hpx = img.size
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = (width, width * hpx / wpx, 1); bpy.ops.object.transform_apply(scale=True)
    m = bpy.data.materials.new(name + 'M'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Cubic'
    if seq:
        img.source = 'SEQUENCE'; tx.image_user.frame_duration = seq[1]; tx.image_user.frame_start = seq[0]
        tx.image_user.frame_offset = 0; tx.image_user.use_auto_refresh = True
    lit_col = nt.nodes.new('ShaderNodeMix'); lit_col.data_type = 'RGBA'; lit_col.inputs['Factor'].default_value = 1 - lit
    nt.links.new(tx.outputs['Color'], b.inputs['Base Color']); nt.links.new(tx.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = emit; b.inputs['Roughness'].default_value = .42
    b.inputs['Specular IOR Level'].default_value = .25
    nt.links.new(tx.outputs['Alpha'], b.inputs['Alpha'])
    try: m.surface_render_method = 'DITHERED'
    except Exception: pass
    o.data.materials.append(m); o.rotation_mode = 'QUATERNION'
    return o

def kq(o, f, loc, q, sc=1.0):
    o.location = loc; o.rotation_quaternion = q; o.scale = (sc, sc, sc)
    for p in ('location', 'rotation_quaternion', 'scale'): o.keyframe_insert(p, frame=f)
def vis(o, frames):  # frames: list of (frame, visible)
    for f, v in frames:
        o.hide_render = not v; o.hide_viewport = not v
        o.keyframe_insert('hide_render', frame=f); o.keyframe_insert('hide_viewport', frame=f)

# find bar: sits exactly on its place in the hero, lifts towards the viewer, returns
bx0, by0, bx1, by1 = META['BAR']
bar = img_plane('Bar', os.path.join(UI, 'bar', 'b_0001.png'), (bx1 - bx0) * PX, emit=1.0, seq=SEQ, lit=.15)
BC = disp_pt(*page_uv((bx0 + bx1) / 2, (by0 + by1) / 2))
Q_TILT = QD @ Quaternion(Vector((1, 0, 0)), R(-6)) @ Quaternion(Vector((0, 1, 0)), R(5))
OUTP = BC + DN * .11 + Vector((0, -.02, -.012))
vis(bar, [(1, False), (84, True), (227, False)])
kq(bar, 84, BC + DN * .0012, QD)
kq(bar, 104, BC + DN * .06 + Vector((0, 0, .006)), QD.slerp(Q_TILT, .6), 1.0)
kq(bar, 118, OUTP, Q_TILT, 1.0)
kq(bar, 196, OUTP + DN * -.004, Q_TILT)          # leans in a touch as FIND is pressed
kq(bar, 204, OUTP, Q_TILT)
kq(bar, 212, BC + DN * .05 + Vector((0, 0, .004)), QD.slerp(Q_TILT, .4))
kq(bar, 226, BC + DN * .0012, QD)

# the mascot: jumps out of the hero at its prototype position, bounces, lands back
hx0, hy0, hx1, hy1 = META['HI_BOX']
hi = img_plane('Hi', os.path.join(UI, 'layers', 'hi.png'), (hx1 - hx0) * PX, emit=1.0, lit=.15)
HC = disp_pt(*page_uv((hx0 + hx1) / 2, (hy0 + hy1) / 2))
vis(hi, [(1, False), (238, True), (297, False)])
kq(hi, 238, HC + DN * .001, QD, .35)
kq(hi, 248, HC + DN * .05 + Vector((0, 0, .02)), QD @ Quaternion(Vector((0, 0, 1)), R(6)), 1.18)
kq(hi, 256, HC + DN * .045 + Vector((0, 0, .008)), QD @ Quaternion(Vector((0, 0, 1)), R(-3)), .94)
kq(hi, 263, HC + DN * .047 + Vector((0, 0, .012)), QD, 1.04)
kq(hi, 270, HC + DN * .046 + Vector((0, 0, .011)), QD, 1.0)
kq(hi, 284, HC + DN * .044 + Vector((0, 0, .01)), QD, 1.0)
kq(hi, 296, HC + DN * .001, QD, 1.0)

# container cards: lift off Commercial Service, carried and set down standing on the sidewalk, in a row
tiles = []
Q_STAND = Quaternion(Vector((0, 0, 1)), R(-9)) @ Quaternion(Vector((1, 0, 0)), R(90))
for i, (tx0, ty0, tx1, ty1) in enumerate(META['tiles']):
    w = (tx1 - tx0) * PX
    t = img_plane('Tile%d' % i, os.path.join(UI, 'layers', 'tile_%d.png' % (i + 1)), w, emit=.75, lit=.4)
    h = w * (ty1 - ty0) / (tx1 - tx0)
    C = disp_pt(*page_uv((tx0 + tx1) / 2, (ty0 + ty1) / 2))
    land_scale = 1.25
    G = Vector((.255 + i * .13, -.05 - i * .012, 0))         # along the kerb, right of the laptop, like bins put out
    LAND = G + Vector((0, 0, h * land_scale / 2 + .0005))
    f0 = 404 + i * 7
    vis(t, [(1, False), (f0, True)])
    kq(t, f0, C + DN * .001, QD)
    kq(t, f0 + 10, C + DN * .05 + Vector((0, 0, .02)), QD, 1.1)                               # picked up
    kq(t, f0 + 24, LAND + Vector((0, -.03, .07)), QD.slerp(Q_STAND, .8), land_scale)           # carried
    kq(t, f0 + 33, LAND + Vector((0, 0, -.0015)), Q_STAND, land_scale)                         # set down
    kq(t, f0 + 38, LAND + Vector((0, 0, .002)), Q_STAND, land_scale)
    kq(t, f0 + 44, LAND, Q_STAND, land_scale)
    tiles.append(t)

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
SC = disp_pt(.5, .5)
TILEC = Vector((.38, -.06, .05))
CAMK = {  # f: (position, look-at, focus point, f-stop)
    1: (Vector((1.05, -.95, .045)), Vector((.80, .05, .06)), Vector((.40, .05, .06)), 2.8),     # low on the kerb, right
    78: (Vector((.32, -.78, .07)), SC + Vector((.04, 0, -.02)), SC, 3.2),                      # the laptop arrives
    118: (BC + DN * .42 + Vector((.05, -.06, .03)), BC + DN * .06, BC + DN * .08, 3.2),          # lift
    150: (OUTP + Vector((.05, -.19, .03)), OUTP + Vector((.01, 0, 0)), OUTP, 6.3),               # find (close)
    206: (OUTP + Vector((-.01, -.17, .02)), OUTP + Vector((-.005, 0, 0)), OUTP, 6.3),
    226: (BC + DN * .36 + Vector((-.06, -.04, .02)), BC + DN * .02, BC, 3.2),
    248: (HC + DN * .26 + Vector((.03, -.03, .02)), HC + DN * .04, HC + DN * .045, 2.8),         # hi
    298: (HC + DN * .24 + Vector((.05, -.04, .03)), HC + DN * .03, HC + DN * .03, 2.8),
    300: (Vector((-.30, -.50, .05)), SC + Vector((0, 0, -.01)), SC, 3.2),                       # cut: from the kerb, left
    398: (Vector((-.16, -.50, .07)), SC + Vector((.0, 0, -.015)), SC, 3.6),
    430: (Vector((.02, -.62, .10)), (SC + TILEC) / 2, (SC + TILEC) / 2, 4.5),                     # set down
    462: (Vector((.14, -.86, .13)), Vector((.19, .0, .075)), (SC + TILEC) / 2, 5.6),
    500: (Vector((.21, -1.14, .14)), Vector((.21, .0, .075)), (SC + TILEC) / 2, 7.1),   # resolve
}
for f, (p, t, fc, fs) in CAMK.items():
    cam.location = p; tgt.location = t; fo.location = fc
    for o in (cam, tgt, fo): o.keyframe_insert('location', frame=f)
    cam.data.dof.aperture_fstop = fs; cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
tc_ = cam.constraints.new('TRACK_TO'); tc_.target = tgt; tc_.track_axis = 'TRACK_NEGATIVE_Z'; tc_.up_axis = 'UP_Y'
cam.data.dof.focus_object = fo
def fcurves(o):
    ad = o.animation_data
    try: return list(ad.action.fcurves)
    except AttributeError:
        return [fc for l in ad.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
for o in (cam, tgt, fo):
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'
            if int(kp.co.x) == 298: kp.interpolation = 'CONSTANT'          # cut at 299/300
for o in [bar, hi] + tiles:
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            if kp.interpolation != 'CONSTANT': kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'

if os.environ.get('SAVE_BLEND'):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('NO_RENDER') != '1':
    bpy.ops.render.render(animation=True)
