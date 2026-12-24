"""Second Servings films. Usage:
  Blender -b -P anim_s.py -- <film 1|2> <ui_dir> <out_dir> [start end] [percent]
<ui_dir> holds layers/ (layers_s.py) and f1/ or f2/ (ui_s1.py, ui_s2.py). Preview: Eevee 800x540. FINAL=1 [SPP]:
Cycles 1600x1080. Motion language ("served"): parts are lifted off the screen like a helping set on a plate: they rise
with a small, warm overshoot and settle, tilt a few degrees as they lift, and are set back down the same way; the
camera moves in soft arcs. Never the dead stops of BankShift, never a repeated float. Cuts are hard; compose_s1/2 add
the "serve" transition (a coral disc opening from the add button) and the shutter flash.
Film 01 "Share a food" (525):
  A   1-140  dashboard served on the coral pedestal; from above the share card and both lists lift off; add pressed
  B 141-275  the phone upright over the pedestal: bulb, upload and camera come forward; Camera; the capture screen
  C 276-400  lying, the camera low along it: Dairy lifts as it is chosen; pick-up date and time, pin, calendar, clock
  D 401-465  "Food listed!": the check disc stands up out of the screen as a coin
  E 466-525  from above: the dashboard, the product count goes from 150 to 151 (end card)
Film 02 "Turn a listing into a pickup" (500):
  A   1-160  upright: the Pick-up list opens; both pick-up rows lift off; the first row is chosen
  B 161-285  lying, low camera: the apples photo and the time card lift off the scheduled pick-up
  C 286-400  the order: the QR code stands up out of the screen to face the camera; the tomato photo lifts
  D 401-500  upright, turning slowly: the product catalog (end card)"""
import bpy, sys, os, math, json
from mathutils import Vector, Quaternion, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, bankset, servingset
for m in (phone, phone2, bankset, servingset): importlib.reload(m)
from phone import reset_scene
from phone2 import build_phone, P
from servingset import build_set, diecut, coin

argv = sys.argv[sys.argv.index('--') + 1:]
FILM, UI, OUT = int(argv[0]), argv[1], argv[2]
N = 525 if FILM == 1 else 500
START = int(argv[3]) if len(argv) > 3 else 1
END = int(argv[4]) if len(argv) > 4 else N
PCT = int(argv[5]) if len(argv) > 5 else 100
FINAL = os.environ.get('FINAL') == '1'; R = math.radians
L = os.path.join(UI, 'layers'); META = json.load(open(os.path.join(L, 'meta.json')))['boxes']
s = reset_scene(res=(1600, 1080) if FINAL else (800, 540), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.render.resolution_percentage = PCT; s.frame_start, s.frame_end = START, END
s.render.film_transparent = False; s.render.image_settings.color_mode = 'RGB'; s.view_settings.view_transform = 'Standard'
if FINAL:
    s.cycles.device = 'GPU'; prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    s.cycles.samples = int(os.environ.get('SPP', '64')); s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 4; s.cycles.transparent_max_bounces = 16
    s.render.use_persistent_data = True
else:
    s.eevee.taa_render_samples = int(os.environ.get('TAA', '24'))
    try: s.eevee.use_shadows = True; s.eevee.use_raytracing = True
    except Exception: pass
s.render.use_motion_blur = os.environ.get('NOMB') != '1'; s.render.motion_blur_shutter = .35; s.render.motion_blur_position = 'START'
s.render.filepath = OUT + '/s_'
SW, SH = 1179, 2556

def fcurves(o):
    ad = o.animation_data
    try: return list(ad.action.fcurves)
    except AttributeError:
        return [fc for l in ad.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
def served(o, cuts=()):
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            if fc.data_path.startswith('hide'): kp.interpolation = 'CONSTANT'; continue
            kp.interpolation = 'CONSTANT' if int(kp.co.x) + 1 in cuts else 'BEZIER'
            kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
def vis(o, a, b):
    for c in [o] + list(o.children):
        try: c.cycles.use_motion_blur = False
        except AttributeError: pass
        c.hide_render = True; c.keyframe_insert('hide_render', frame=1)
        c.hide_render = False; c.keyframe_insert('hide_render', frame=a)
        c.hide_render = True; c.keyframe_insert('hide_render', frame=b + 1)
        served(c)

ped = build_set(); TOP = ped['top']
ph = build_phone('Phone', screen=os.path.join(UI, 'f%d' % FILM, 'screen', 's_0001.png'), sequence=(1, N), metal=(.80, .80, .82, 1), rough=.25)
ph.rotation_mode = 'XYZ'
LIE = TOP + P['d'] / 2 + .0002; UP = TOP + .095
if FILM == 1:
    CUTS = (141, 276, 401, 466)
    POSE = {1: ((0, 0, LIE), (0, 0, -14)), 140: ((0, 0, LIE), (0, 0, -14)),
            141: ((0, 0, UP), (82, 0, 22)), 275: ((0, 0, UP), (82, 0, 13)),
            276: ((0, 0, LIE), (0, 0, 24)), 400: ((0, 0, LIE), (0, 0, 24)),
            401: ((0, 0, LIE), (0, 0, 8)), 465: ((0, 0, LIE), (0, 0, 8)),
            466: ((.04, 0, LIE), (0, 0, 0)), 525: ((.04, 0, LIE), (0, 0, 0))}
else:
    CUTS = (161, 286, 401)
    POSE = {1: ((0, 0, UP), (82, 0, -18)), 160: ((0, 0, UP), (82, 0, -10)),
            161: ((0, 0, LIE), (0, 0, -20)), 285: ((0, 0, LIE), (0, 0, -20)),
            286: ((0, 0, LIE), (0, 0, 10)), 400: ((0, 0, LIE), (0, 0, 10)),
            401: ((0, 0, UP + .004), (84, 0, -14)), 500: ((0, 0, UP + .004), (84, 0, 4))}
for f, (loc, rot) in POSE.items():
    ph.location = loc; ph.rotation_euler = tuple(R(a) for a in rot)
    ph.keyframe_insert('location', frame=f); ph.keyframe_insert('rotation_euler', frame=f)
served(ph, cuts=CUTS)
for fc in fcurves(ph):     # constant speed through the slow turns (no ease inside a shot), hard at the cuts
    for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT' if int(kp.co.x) + 1 in CUTS else 'LINEAR'

def local(px, py, z): return Vector(((px / SW - .5) * P['sw'], (.5 - py / SH) * P['sh'], P['d'] / 2 + z))
def at(f, px, py, z=0.):
    s.frame_set(f); return ph.matrix_world @ local(px, py, z)
def width(b): return (b[2] - b[0]) / SW * P['sw']
def lift(k, f_pose, a, b, h, tilt=(0, 0, 0), stay=False, kind='die', stand=0.):
    """Rise with a warm overshoot (to 116% at +12 frames, settle at +20), tilt as it lifts; set back down over the
    last 16 frames with the same small overshoot below its resting height, unless it stays to the cut."""
    bx = META[k][1]; cx, cy = (bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2
    o = coin(k, os.path.join(L, k + '.png'), width(bx)) if kind == 'coin' else diecut(k, os.path.join(L, k + '.png'), width(bx))
    o.rotation_mode = 'QUATERNION'; s.frame_set(f_pose); M = ph.matrix_world.copy(); q0 = M.to_quaternion()
    def key(f, z, u):
        o.location = M @ local(cx, cy, .0003 + z)
        e = Euler((R(tilt[0] * u + stand * min(u, 1.0 if u <= 1 else 1 + (u - 1) * .6)), R(tilt[1] * u), R(tilt[2] * u)))
        o.rotation_quaternion = q0 @ e.to_quaternion()
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    key(a, 0, 0); key(a + 12, h * 1.16, 1.12); key(a + 20, h, 1.0)
    if stay: key(b, h * 1.02, 1.0)
    else: key(b - 16, h, 1.0); key(b - 6, -h * .02, -.04); key(b, 0, 0)
    served(o); vis(o, a, b); return o

if FILM == 1:
    for k, a, h, t in (('share', 18, .012, (2, -3, 0)), ('pick', 22, .030, (-4, 5, 0)), ('prod', 26, .020, (4, -3, 0))):
        lift(k, 10, a, 112, h, t)
    for k, a, h, t in (('bulb', 151, .020, (0, 6, 0)), ('upload', 155, .030, (4, -8, -4)), ('camera', 159, .022, (-4, 8, 5))):
        lift(k, 150, a, 232, h, t)
    lift('dairy', 300, 306, 350, .020, (-6, 8, 0))
    for k, a, h, t in (('pin', 372, .020, (-6, 4, 0)), ('cal', 375, .024, (5, -6, 3)), ('clock', 378, .020, (-4, -5, -3))):
        lift(k, 380, a, 400, h, t, stay=True)
    lift('check', 420, 410, 465, .024, (0, 0, 0), stay=True, kind='coin', stand=58)
else:
    lift('row1', 60, 65, 140, .026, (-4, 5, 0)); lift('row2', 60, 69, 140, .018, (3, -4, 0))
    lift('apples', 170, 172, 270, .030, (-5, 6, 0)); lift('pickcard', 170, 178, 270, .020, (3, -3, 0))
    lift('qr', 300, 296, 400, .030, (0, 0, 0), stay=True, stand=64)
    lift('tomato', 300, 300, 390, .020, (4, -6, 0))

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
V = Vector
if FILM == 1:
    S0 = at(10, 590, 1400); CARDS = at(10, 590, 1500, .02)
    C1 = at(141, 590, 1278); C1e = at(275, 590, 1278); SH_ = at(270, 590, 1900)
    CAT = at(300, 450, 1500, .02); WHEN = at(380, 300, 1400, .01); DN = at(420, 590, 1200, .015); PD = V((-.064, 0, 0))
    CAMK = {
        1: (S0 + V((.004, -.03, .34)), S0, S0, 8.0, 50), 18: (S0 + V((.004, -.035, .33)), S0, S0, 8.0, 50),
        84: (CARDS + V((-.15, -.25, .19)), CARDS + V((.012, .008, -.008)), CARDS, 5.6, 50),
        140: (CARDS + V((-.125, -.235, .18)), CARDS + V((.012, .008, -.008)), CARDS, 5.6, 50),
        141: (C1 + V((-.12, -.33, .045)), C1 + V((.012, 0, -.018)), C1, 7.0, 52),
        230: (C1e + V((-.08, -.30, .035)), C1e + V((.014, 0, -.018)), C1e, 7.0, 52),
        275: (C1e + V((-.04, -.25, .02)), SH_, SH_, 7.0, 52),
        276: (CAT + V((.15, -.16, .15)), CAT, CAT, 8.0, 55), 350: (CAT + V((.05, -.20, .17)), CAT, CAT, 8.0, 55),
        400: (WHEN + V((-.06, -.18, .17)), WHEN, WHEN, 8.0, 55),
        401: (DN + V((.10, -.26, .14)), DN + V((0, .004, .004)), DN, 6.3, 52), 465: (DN + V((.075, -.22, .13)), DN + V((0, .004, .004)), DN, 6.3, 52),
        466: (PD + V((0, -.03, .40)), PD + V((0, .004, 0)), V((.04, 0, LIE)), 8.0, 46), 525: (PD + V((0, -.032, .43)), PD + V((0, .004, 0)), V((.04, 0, LIE)), 8.0, 46),
    }
else:
    C2 = at(1, 590, 1278); C2e = at(160, 590, 1278); ROWS = at(100, 590, 1840, .02)
    DET = at(200, 590, 1300, .015); Q = at(320, 552, 1960, .03); C4 = at(401, 590, 1278); C4e = at(500, 590, 1278)
    CAMK = {
        1: (C2 + V((.11, -.33, .05)), C2 + V((-.01, 0, -.01)), C2, 7.0, 52), 64: (C2 + V((.085, -.30, .045)), C2 + V((-.005, 0, -.01)), C2, 7.0, 52),
        140: (C2e + V((.05, -.30, .02)), ROWS, ROWS, 6.3, 52), 160: (C2e + V((.045, -.295, .02)), ROWS, ROWS, 6.3, 52),
        161: (DET + V((-.16, -.17, .12)), DET, DET, 8.0, 55), 285: (DET + V((-.05, -.21, .14)), DET, DET, 8.0, 55),
        286: (Q + V((.10, -.21, .12)), Q + V((0, 0, .012)), Q, 9.0, 52), 400: (Q + V((.06, -.18, .09)), Q + V((0, 0, .012)), Q, 9.0, 52),
        401: (C4 + V((-.10, -.40, .04)), C4 + V((-.04, 0, -.004)), C4, 7.0, 50), 500: (C4e + V((-.05, -.37, .03)), C4e + V((-.075, 0, -.004)), C4e, 7.0, 50),
    }
for f, (p, t, fc, fs, ln) in CAMK.items():
    cam.location = p; tgt.location = t; fo.location = fc
    for o in (cam, tgt, fo): o.keyframe_insert('location', frame=f)
    cam.data.dof.aperture_fstop = fs; cam.data.lens = ln
    cam.data.dof.keyframe_insert('aperture_fstop', frame=f); cam.data.keyframe_insert('lens', frame=f)
tc_ = cam.constraints.new('TRACK_TO'); tc_.target = tgt; tc_.track_axis = 'TRACK_NEGATIVE_Z'; tc_.up_axis = 'UP_Y'
cam.data.dof.focus_object = fo
for o in (cam, tgt, fo): served(o, cuts=CUTS)
ad = cam.data.animation_data
for fc in (ad.action.fcurves if hasattr(ad.action, 'fcurves') else [c for l in ad.action.layers for st in l.strips for cb in st.channelbags for c in cb.fcurves]):
    for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT' if int(kp.co.x) + 1 in CUTS else 'BEZIER'

if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('FRAMES'):
    for f in map(int, os.environ['FRAMES'].split(',')):
        s.frame_set(f); s.render.filepath = OUT + '/s_%04d' % f; bpy.ops.render.render(write_still=True)
elif os.environ.get('NO_RENDER') != '1': bpy.ops.render.render(animation=True)
