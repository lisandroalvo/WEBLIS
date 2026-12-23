"""Gifts for Good Film 02 "The recipient's side". Usage:
  Blender -b -P anim_g2.py -- <ui_dir> <out_dir> [start end] [percent]
<ui_dir> is ui_g2.py's output. Preview: Eevee 800x540. FINAL=1 [SPP]: Cycles 1600x1080. 25 fps; the 3D runs 62-330
and 404-480; compose_g2.py adds the ribbon footage, the paper wipes, the push into the box-opening clip and the type.
Same linen table and window light as Film 01 (one world, two sides of one gift), but closer and quieter: a phone and
the wrapped box, nothing else in focus.
  R1  62-150  the phone lies on the linen beside the wrapped box, the gift email on its screen; it is picked up
  R2 150-216  the email scrolls; CHOOSE A GIFT is pressed; the unboxing page pushes in
  R3 216-330  the line illustration lifts off the page and hangs in the air beside the phone; the page scrolls; press;
              the camera pushes into the screen (compose_g2 cuts to the box-opening footage)
  R4 404-480  from above: the lid of the box opens on the tissue"""
import bpy, sys, os, math, json
from mathutils import Vector, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, giftset
for m in (phone, phone2, giftset): importlib.reload(m)
from phone import reset_scene
from phone2 import build_phone, P
from giftset import build_set, build_box, build_mug, build_tag

argv = sys.argv[sys.argv.index('--') + 1:]
UI, OUT = argv[0], argv[1]
START = int(argv[2]) if len(argv) > 2 else 62
END = int(argv[3]) if len(argv) > 3 else 480
PCT = int(argv[4]) if len(argv) > 4 else 100
FINAL = os.environ.get('FINAL') == '1'
R = math.radians
META = json.load(open(os.path.join(UI, 'layers', 'meta.json')))

s = reset_scene(res=(1600, 1080) if FINAL else (800, 540), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.render.resolution_percentage = PCT; s.frame_start, s.frame_end = START, END
s.render.film_transparent = False; s.render.image_settings.color_mode = 'RGB'
s.view_settings.view_transform = 'Standard'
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

def fcurves(o):
    ad = o.animation_data
    try: return list(ad.action.fcurves)
    except AttributeError:
        return [fc for l in ad.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
def smooth(o, cuts=()):
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            if kp.interpolation == 'CONSTANT' and fc.data_path.startswith('hide'): continue
            kp.interpolation = 'CONSTANT' if int(kp.co.x) in cuts else 'BEZIER'; kp.easing = 'AUTO'

# ---------- set ----------
build_set(sun_elev=19, sun_azim=-48)
box = build_box('Gift'); box.location = (.13, .09, 0); box.rotation_euler = (0, 0, R(9))
lidp = bpy.data.objects[box['lid']]
for f, a in ((1, 0), (412, 0), (426, -40), (440, -96), (448, -114), (452, -118)):
    lidp.rotation_euler.x = R(a); lidp.keyframe_insert('rotation_euler', index=0, frame=f)
mug = build_mug('Mug'); mug.location = (.33, .27, 0); mug.rotation_euler = (0, 0, R(150))
tag = build_tag('Tag'); tag.location = (.02, .17, .0003); tag.rotation_euler = (0, 0, R(24))

# ---------- phone: warm silver, lying on the linen, then picked up ----------
ph = build_phone('Phone', screen=os.path.join(UI, 'screen', 's_0001.png'), sequence=(1, 480), metal=(.78, .76, .73, 1), rough=.26)
ph.rotation_mode = 'XYZ'
LIE = P['d'] / 2 + .0002
PH = {
    1: ((-.07, -.05, LIE), (0, 0, -14)),
    120: ((-.07, -.05, LIE), (0, 0, -14)),
    134: ((-.065, -.06, .03), (30, 0, -10)),                       # picked up
    150: ((-.06, -.075, .088), (66, 0, -6)),
    216: ((-.06, -.075, .090), (66, 0, -2)),
    260: ((-.055, -.075, .091), (67, 0, 6)),                       # turns a little towards the illustration
    300: ((-.055, -.08, .091), (68, 0, 2)),
    330: ((-.055, -.08, .091), (68, 0, 0)),
    404: ((.02, -.06, LIE), (0, 0, 18)),                           # set down beside the box for the last shot
    480: ((.02, -.06, LIE), (0, 0, 18)),
}
for f, (loc, rot) in PH.items():
    ph.location = loc; ph.rotation_euler = tuple(R(a) for a in rot)
    ph.keyframe_insert('location', frame=f); ph.keyframe_insert('rotation_euler', frame=f)
smooth(ph, cuts=(330,))

VW, VH = META['VW'], META['VH']
def screen_pt(f, x, y, n=.0003):
    s.frame_set(f); return ph.matrix_world @ Vector(((x / VW - .5) * P['sw'], (.5 - y / VH) * P['sh'], P['d'] / 2 + n))
def screen_q(f): s.frame_set(f); return ph.matrix_world.to_quaternion()

# ---------- the line illustration lifts off the page ----------
def ink_plane(name, path, width):
    img = bpy.data.images.load(path); wpx, hpx = img.size
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = (width, width * hpx / wpx, 1); bpy.ops.object.transform_apply(scale=True)
    m = bpy.data.materials.new(name + 'M'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Cubic'
    b.inputs['Base Color'].default_value = (.035, .028, .024, 1); b.inputs['Roughness'].default_value = .6
    nt.links.new(tx.outputs['Alpha'], b.inputs['Alpha'])
    try: m.surface_render_method = 'DITHERED'
    except Exception: pass
    o.data.materials.append(m); o.rotation_mode = 'QUATERNION'; return o
x0, y0, x1, y1 = META['ILLO']; TL = META['T']['lift']
illo = ink_plane('Illo', os.path.join(UI, 'layers', 'illo.png'), (x1 - x0) / VW * P['sw'])
p0 = screen_pt(TL, (x0 + x1) / 2, (y0 + y1) / 2, .0005); q0 = screen_q(TL)
nrm = (q0 @ Vector((0, 0, 1))).normalized(); rgt = (q0 @ Vector((1, 0, 0))).normalized()
Q_AIR = q0 @ Quaternion(Vector((0, 1, 0)), R(14))
AIR = p0 + nrm * .06 + rgt * -.085 + Vector((0, 0, -.026))
def kq(o, f, loc, q, sc=1.0):
    o.location = loc; o.rotation_quaternion = q; o.scale = (sc, sc, sc)
    for p_ in ('location', 'rotation_quaternion', 'scale'): o.keyframe_insert(p_, frame=f)
for f, v in ((1, False), (TL, True), (331, False)):
    illo.hide_render = illo.hide_viewport = not v
    illo.keyframe_insert('hide_render', frame=f); illo.keyframe_insert('hide_viewport', frame=f)
kq(illo, TL, p0, q0)
kq(illo, TL + 10, p0 + nrm * .02 + Vector((0, 0, .004)), q0.slerp(Q_AIR, .3), 1.2)
kq(illo, TL + 26, AIR, Q_AIR, 2.5)
kq(illo, 300, AIR + Vector((.002, 0, .006)), Q_AIR @ Quaternion(Vector((0, 0, 1)), R(-2)), 2.55)
kq(illo, 330, AIR + Vector((.003, 0, .008)), Q_AIR @ Quaternion(Vector((0, 0, 1)), R(-3)), 2.58)
smooth(illo)

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
def PC(f): return screen_pt(f, VW / 2, VH / 2, 0)
BOX = Vector(box.location) + Vector((0, 0, .05))
CAMK = {  # f: (position, look-at, focus, f-stop)
    62: (Vector((.26, -.44, .24)), (PC(62) + BOX) / 2, PC(62), 3.2),
    118: (Vector((-.02, -.30, .25)), PC(118) + Vector((0, .01, 0)), PC(118), 4.0),       # over the phone on the linen
    150: (Vector((.01, -.36, .14)), PC(150), PC(150), 4.0),
    216: (Vector((-.01, -.30, .125)), PC(216), PC(216), 4.5),
    250: (Vector((-.07, -.40, .14)), (PC(250) + AIR) / 2, (PC(250) + AIR) / 2, 8.0),
    290: (Vector((-.07, -.36, .135)), (PC(290) * .6 + AIR * .4), (PC(290) + AIR) / 2, 8.0),
    306: (Vector((-.05, -.20, .11)), PC(306), PC(306), 5.6),
    330: (PC(330) + Vector((0, -.05, .015)), PC(330), PC(330), 5.6),                    # into the screen
    404: (Vector((.10, -.17, .64)), Vector((.11, .09, 0)), BOX, 4.0),                  # from above
    480: (Vector((.10, -.14, .57)), Vector((.11, .09, 0)), BOX, 4.0),
}
for f, (p, t, fc, fs) in CAMK.items():
    cam.location = p; tgt.location = t; fo.location = fc
    for o in (cam, tgt, fo): o.keyframe_insert('location', frame=f)
    cam.data.dof.aperture_fstop = fs; cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
tc_ = cam.constraints.new('TRACK_TO'); tc_.target = tgt; tc_.track_axis = 'TRACK_NEGATIVE_Z'; tc_.up_axis = 'UP_Y'
cam.data.dof.focus_object = fo
for o in (cam, tgt, fo): smooth(o, cuts=(330,))
smooth(lidp)

if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('NO_RENDER') != '1': bpy.ops.render.render(animation=True)
