"""Gifts for Good Film 01 "From choice to delivery" (the sender's side). Usage:
  Blender -b -P anim_g1.py -- <ui_dir> <out_dir> [start end] [percent]
<ui_dir> is ui_g1.py's output. Preview: Eevee 800x540. FINAL=1 [SPP]: Cycles 1600x1080. 25 fps; the 3D runs 110-430
and 486-560; compose_g1.py lays real footage, kraft-paper wipes, type and the end card around it.

Identity "The gift, unwrapped" (unlike Travelers' dark studios, Mediary's white clinic daylight and Waste
Connections' kerbside dawn): a linen tabletop in late-afternoon window light, the warm shadow of a six-pane window
across it, a kraft gift box tied with cotton ribbon, and the kind of hand-made goods the platform sells. The camera
moves like a hand at a table (slow glides, set-downs, a look from above); interface pieces are lifted off the screen
and held up like a card read in the light, never thrown.
  S1 110-196 glide: low across the linen past the open gift box; the laptop shows Collections, which scrolls
  S2 196-250 choose: the product panel slides in (Urban Pack, Impact tab); the camera leans in
  S3 250-330 story: "Your Impact" lifts off the panel and is held towards the light, then returns
  S4 330-430 campaigns: a look from the right; My Campaigns; one campaign card lifts and hovers over the table
  S5 486-560 sent: from above, the lid comes down on the box; the end card sits on the linen"""
import bpy, sys, os, math, json
from mathutils import Vector, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, laptop, giftset
for m in (phone, phone2, laptop, giftset): importlib.reload(m)
from phone import reset_scene, mat, rr_mesh, rr_points
from laptop import build_laptop, L
from giftset import build_set, build_box, build_mug, build_bowl, build_tag

argv = sys.argv[sys.argv.index('--') + 1:]
UI, OUT = argv[0], argv[1]
START = int(argv[2]) if len(argv) > 2 else 110
END = int(argv[3]) if len(argv) > 3 else 560
PCT = int(argv[4]) if len(argv) > 4 else 100
FINAL = os.environ.get('FINAL') == '1'
R = math.radians
META = json.load(open(os.path.join(UI, 'layers', 'meta.json')))

s = reset_scene(res=(1600, 1080) if FINAL else (800, 540), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.render.resolution_percentage = PCT; s.frame_start, s.frame_end = START, END
s.render.film_transparent = False; s.render.image_settings.color_mode = 'RGB'
s.view_settings.view_transform = 'AgX' if os.environ.get('AGX') else 'Standard'
if FINAL:
    s.cycles.device = 'GPU'; prefs = bpy.context.preferences.addons['cycles'].preferences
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
s.render.filepath = OUT + '/g_'

# ---------- set ----------
sun = build_set(sun_elev=19, sun_azim=-48)
lap = build_laptop('Laptop', screen=os.path.join(UI, 'laptop', 'l_0001.png'), sequence=(1, 560),
                   metal=(.80, .79, .77, 1), rough=.30, keys=(.05, .048, .046, 1))
lap.location = (0, .10, 0); lap.rotation_euler = (0, 0, R(-6))
box = build_box('Gift'); box.location = (.34, .05, 0); box.rotation_euler = (0, 0, R(14))
lidp = bpy.data.objects[box['lid']]
mug = build_mug('Mug'); mug.location = (.31, .32, 0); mug.rotation_euler = (0, 0, R(200))
bowl = build_bowl('Bowl'); bowl.location = (-.36, .20, 0)
tag = build_tag('Tag'); tag.location = (.22, -.10, .0003); tag.rotation_euler = (0, 0, R(-18))
# the lid stands open against the back of the box until the end, then comes down
for f, a in ((1, -118), (494, -118), (508, -60), (518, -6), (522, 1.5), (526, 0)):
    lidp.rotation_euler.x = R(a); lidp.keyframe_insert('rotation_euler', index=0, frame=f)
bpy.context.view_layer.update()

lid = bpy.data.objects[lap['lid']]
QD = lid.matrix_world.to_quaternion()
DN = (QD @ Vector((0, 0, 1))).normalized()
BAR_V = .024 * 16 / 9
def page_uv(x, y, srcw): return x / srcw, BAR_V + y / srcw * 16 / 9
def disp_pt(u, v, n=0.0): return lid.matrix_world @ Vector(((u - .5) * L['sw'], L['bot'] + (1 - v) * L['sh'], .0003 + n))
SC = disp_pt(.5, .5)

def ui_card(name, path, width, thick=.0016, r_frac=.025, lit=.5):
    """An opaque UI crop on the front of a thin paper-white slab: lit by the room, with a little of its own glow."""
    img = bpy.data.images.load(path); w_px, h_px = img.size; h = width * h_px / w_px; r = min(width, h) * r_frac
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root); root.rotation_mode = 'QUATERNION'
    face = rr_mesh(name + 'Face', width, h, r, thick / 2 + .00002); bpy.context.collection.objects.link(face)
    m = bpy.data.materials.new(name + 'M'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Cubic'
    nt.links.new(tx.outputs['Color'], b.inputs['Base Color']); nt.links.new(tx.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1 - lit; b.inputs['Roughness'].default_value = .5
    b.inputs['Specular IOR Level'].default_value = .2
    face.data.materials.append(m)
    cu = bpy.data.curves.new(name + 'Slab', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    sp = cu.splines.new('POLY'); pts = rr_points(width - .0006, h - .0006, max(.0003, r - .0003), 12)
    sp.points.add(len(pts) - 1)
    for p, (x, y) in zip(sp.points, pts): p.co = (x, y, 0, 1)
    sp.use_cyclic_u = True; cu.extrude = thick / 2 - .0003; cu.bevel_depth = .0003; cu.bevel_resolution = 3
    slab = bpy.data.objects.new(name + 'Slab', cu); bpy.context.collection.objects.link(slab)
    slab.data.materials.append(mat(name + 'Edge', **{'Base Color': (.95, .93, .9, 1), 'Roughness': .7}))
    for o in (face, slab): o.parent = root
    return root, h

def kq(o, f, loc, q, sc=1.0):
    o.location = loc; o.rotation_quaternion = q; o.scale = (sc, sc, sc)
    for p in ('location', 'rotation_quaternion', 'scale'): o.keyframe_insert(p, frame=f)
def vis(o, frames):
    for ob in [o] + list(o.children):
        for f, v in frames:
            ob.hide_render = not v; ob.hide_viewport = not v
            ob.keyframe_insert('hide_render', frame=f); ob.keyframe_insert('hide_viewport', frame=f)

# S3: "Your Impact" lifts off the product panel, is held towards the window light, returns
x0, y0, x1, y1 = META['IMPACT']; sw = META['IMPACT_W']
iw = (x1 - x0) / sw * L['sw']
imp, ih = ui_card('Impact', os.path.join(UI, 'layers', 'impact.png'), iw)
IC = disp_pt(*page_uv((x0 + x1) / 2, (y0 + y1) / 2, sw))
Q_HOLD = QD @ Quaternion(Vector((0, 1, 0)), R(-14)) @ Quaternion(Vector((1, 0, 0)), R(-8))
HOLD = IC + DN * .10 + Vector((-.035, -.02, .01))
T1 = META['T']['lift1']
vis(imp, [(1, False), (T1, True), (329, False)])
kq(imp, T1, IC + DN * .0012, QD)
kq(imp, T1 + 16, IC + DN * .05 + Vector((-.01, 0, .006)), QD.slerp(Q_HOLD, .55), 1.08)
kq(imp, T1 + 30, HOLD, Q_HOLD, 1.18)
kq(imp, 300, HOLD + Vector((.004, -.003, .002)), Q_HOLD @ Quaternion(Vector((0, 1, 0)), R(3)), 1.18)
kq(imp, 316, IC + DN * .04, QD.slerp(Q_HOLD, .3), 1.05)
kq(imp, 328, IC + DN * .0012, QD)

# S4: a campaign card lifts off My Campaigns and hovers over the table in front of the laptop
x0, y0, x1, y1 = META['CARD']; sw = META['CARD_W']
cw = (x1 - x0) / sw * L['sw']
crd, chh = ui_card('Campaign', os.path.join(UI, 'layers', 'campaign.png'), cw, r_frac=.06)
CC = disp_pt(*page_uv((x0 + x1) / 2, (y0 + y1) / 2, sw))
T2 = META['T']['lift2']
Q_FLOAT = Quaternion(Vector((0, 0, 1)), R(-6)) @ Quaternion(Vector((1, 0, 0)), R(62))
FLOAT = Vector((.06, -.15, .09))
vis(crd, [(1, False), (T2, True)])
kq(crd, T2, CC + DN * .0012, QD)
kq(crd, T2 + 12, CC + DN * .05 + Vector((0, 0, .01)), QD.slerp(Q_FLOAT, .3), 1.05)
kq(crd, T2 + 28, FLOAT + Vector((0, 0, .012)), Q_FLOAT, 1.12)
kq(crd, T2 + 36, FLOAT, Q_FLOAT, 1.12)
kq(crd, 430, FLOAT + Vector((0, 0, .004)), Q_FLOAT @ Quaternion(Vector((0, 0, 1)), R(-2)), 1.12)

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
BOX = Vector(box.location) + Vector((0, 0, .06))
CAMK = {  # f: (position, look-at, focus, f-stop)
    110: (Vector((-.66, -.42, .085)), Vector((-.08, .06, .07)), BOX, 2.8),            # low across the linen
    150: (Vector((-.36, -.62, .12)), SC + Vector((-.02, 0, -.03)), SC, 3.2),
    196: (Vector((.02, -.70, .19)), SC + Vector((.02, 0, -.035)), SC, 4.0),            # Collections, box to the right
    250: (SC + DN * .44 + Vector((.10, -.02, .02)), SC + Vector((.05, 0, -.01)), SC, 4.0),
    282: (HOLD + Vector((.03, -.24, .035)), HOLD + Vector((.0, 0, -.005)), HOLD, 9.0),  # the story, held up
    318: (HOLD + Vector((.06, -.26, .05)), HOLD + Vector((.0, 0, -.01)), HOLD, 9.0),
    329: (SC + DN * .38 + Vector((.12, -.02, .02)), SC + Vector((.05, 0, -.01)), SC, 4.0),
    330: (Vector((.46, -.40, .34)), SC + Vector((-.02, -.06, -.05)), SC, 4.0),          # cut: from the right
    384: (Vector((.24, -.66, .27)), (SC + FLOAT) / 2, FLOAT, 6.3),
    430: (Vector((.18, -.70, .25)), (SC + FLOAT) / 2 + Vector((-.02, 0, 0)), FLOAT, 6.3),
    486: (Vector((.33, .01, .74)), Vector((.33, .05, 0)), Vector((.34, .05, .08)), 4.0),   # cut: from above
    560: (Vector((.31, -.01, .62)), Vector((.31, .02, 0)), Vector((.34, .05, .08)), 4.0),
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
CUTS = (329, 430)
for o in (cam, tgt, fo):
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'
            if int(kp.co.x) in CUTS: kp.interpolation = 'CONSTANT'
for o in (imp, crd, lidp):
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            if kp.interpolation != 'CONSTANT': kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'

if os.environ.get('SAVE_BLEND'):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('NO_RENDER') != '1':
    bpy.ops.render.render(animation=True)
