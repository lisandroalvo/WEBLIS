"""BankShift Film 01 "Connected accounts". Usage:
  Blender -b -P anim_b1.py -- <ui_dir> <out_dir> [start end] [percent]
<ui_dir> holds layers/ (layers_b.py) and f1/ (ui_b1.py). Preview: Eevee 800x540. FINAL=1 [SPP]: Cycles 1600x1080.
Motion language ("machined"): every move runs on a straight rail and stops dead with a short cubic ease-out, no
overshoot, no floating; things lift, separate and seat back like precision parts. Cuts are hard; compose_b1 adds the
"shift" (horizontal band) transitions between shots.
  A   1-137  the phone lies on the pale sweep; from straight above, the three account cards rise out of the overview
             as machined slabs while the camera tilts down to an oblique; they seat back
  B 137-272  the BankShift card is pressed and expands; the expanded card lifts out in four strips (institution,
             then each account) stepped in height; the camera runs low along them; they seat back; Checking 3654
  C 272-390  the phone stands at three-quarters, floating; the account's spend chart draws in
  D 390-475  from above: the phone and the BankShift card slab side by side, crossed by the bar of light (end card)"""
import bpy, sys, os, math, json
from mathutils import Vector, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, bankset
for m in (phone, phone2, bankset): importlib.reload(m)
from phone import reset_scene
from phone2 import build_phone, P, use_dims
from bankset import build_set, slab, ANDROID

argv = sys.argv[sys.argv.index('--') + 1:]
UI, OUT = argv[0], argv[1]
START = int(argv[2]) if len(argv) > 2 else 1
END = int(argv[3]) if len(argv) > 3 else 475
PCT = int(argv[4]) if len(argv) > 4 else 100
FINAL = os.environ.get('FINAL') == '1'
R = math.radians
L = os.path.join(UI, 'layers'); META = json.load(open(os.path.join(L, 'meta.json')))
s = reset_scene(res=(1600, 1080) if FINAL else (800, 540), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.render.resolution_percentage = PCT; s.frame_start, s.frame_end = START, END
s.render.film_transparent = False; s.render.image_settings.color_mode = 'RGB'; s.view_settings.view_transform = 'Standard'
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
s.render.use_motion_blur = os.environ.get('NOMB') != '1'; s.render.motion_blur_shutter = .35; s.render.motion_blur_position = 'START'   # never sample across a cut
s.render.filepath = OUT + '/b_'
use_dims(ANDROID); SW, SH = 1080, 2400

def fcurves(o):
    ad = o.animation_data
    try: return list(ad.action.fcurves)
    except AttributeError:
        return [fc for l in ad.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
def machined(o, cuts=()):
    """Bezier keys with flat handles at every key: each move starts and stops dead (ease in/out), no overshoot."""
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            if fc.data_path.startswith('hide'): kp.interpolation = 'CONSTANT'; continue
            kp.interpolation = 'CONSTANT' if int(kp.co.x) + 1 in cuts else 'BEZIER'   # hold the last key before a cut, so the cut is clean (no blur smear)
            kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
def vis(o, spans):
    """spans: [(first, last)] frames where o renders."""
    for c in [o] + list(o.children):
        try: c.cycles.use_motion_blur = False      # Cycles Metal faults (GPU page fault) with motion-blurred slabs
        except AttributeError: pass
        c.hide_render = True; c.keyframe_insert('hide_render', frame=1)
        for a, b in spans:
            c.hide_render = False; c.keyframe_insert('hide_render', frame=a)
            c.hide_render = True; c.keyframe_insert('hide_render', frame=b + 1)
        machined(c)

sun = build_set(sun_elev=34, sun_azim=-128, slot=.016, slot_roll=-58, spread=float(os.environ.get('SPREAD', '2.5')))
ph = build_phone('Phone', screen=os.path.join(UI, 'f1', 'screen', 's_0001.png'), sequence=(1, 475), metal=(.035, .035, .038, 1), rough=.3)
ph.rotation_mode = 'XYZ'
LIE = P['d'] / 2 + .0002
POSE = {  # phone: lying for A and B, floating upright for C, lying again for D
    1: ((0, 0, LIE), (0, 0, -8)), 271: ((0, 0, LIE), (0, 0, -8)),
    272: ((0, 0, .105), (78, 0, -22)), 330: ((0, 0, .105), (78, 0, -19)), 389: ((0, 0, .105), (78, 0, -17)),
    390: ((.03, .0, LIE), (0, 0, 6)), 475: ((.03, .0, LIE), (0, 0, 6)),
}
for f, (loc, rot) in POSE.items():
    ph.location = loc; ph.rotation_euler = tuple(R(a) for a in rot)
    ph.keyframe_insert('location', frame=f); ph.keyframe_insert('rotation_euler', frame=f)
machined(ph, cuts=(272, 390))

def local(px, py, z): return Vector(((px / SW - .5) * P['sw'], (.5 - py / SH) * P['sh'], P['d'] / 2 + z))
def at(f, px, py, z=0.):
    s.frame_set(f); return ph.matrix_world @ local(px, py, z)
def width(b): return (b[2] - b[0]) / SW * P['sw']
FLUSH = .0003
def card(name, img, box, f_pose, keys, spans):
    """A slab over `box`; keys: {frame: height above the glass}."""
    o = slab(name, os.path.join(L, img), width(box), radius_px=42); o.rotation_mode = 'QUATERNION'
    s.frame_set(f_pose); q = ph.matrix_world.to_quaternion(); cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    for f, z in keys.items():
        o.location = ph.matrix_world @ local(cx, cy, FLUSH + z); o.rotation_quaternion = q
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    machined(o); vis(o, spans); return o

# ---------- A: the three account cards rise out of the overview ----------
B = META['boxes']
for i, (k, h) in enumerate((('ov_bank', .030), ('ov_td', .022), ('ov_td2', .026))):
    d = i * 3
    card(k, k + '.png', B[k][1], 10, {22 + d: 0, 46 + d: h, 104: h + .002, 108 + d: h + .002, 126: 0}, [(22, 125)])
# ---------- B: the expanded BankShift card lifts out in four strips ----------
for i, b in enumerate(META['strips']):
    h = .040 - .009 * i; d = i * 3
    card('Strip%d' % i, 'acc_strip%d.png' % i, b, 170, {178 + d: 0, 200 + d: h, 228: h + .002, 232 + d * 0: h + .002, 250: 0}, [(178, 249)])

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
S0 = at(10, 540, 1100); CARDS = at(10, 540, 740, .02); STR = at(170, 540, 930, .02); ROW = at(170, 540, 860)
C1 = at(300, 540, 1100, 0); CH = at(300, 600, 1100, 0); PD = Vector((.03, 0, 0))
CAMK = {  # f: (position, look-at, focus, f-stop, lens)
    1: (S0 + Vector((.004, -.035, .40)), S0, S0, 8.0, 50),                                   # straight down
    20: (S0 + Vector((.004, -.04, .38)), S0, S0, 8.0, 50),
    70: (CARDS + Vector((-.12, -.24, .21)), CARDS + Vector((.026, .0, -.022)), CARDS, 5.6, 52),
    136: (CARDS + Vector((-.095, -.235, .20)), CARDS + Vector((.026, .0, -.022)), CARDS, 5.6, 52),
    137: (S0 + Vector((-.06, -.20, .22)), S0 + Vector((0, .02, 0)), S0, 6.3, 55),
    172: (STR + Vector((-.15, -.20, .15)), STR + Vector((.004, .004, -.008)), STR, 5.0, 58),  # low, along the strips
    226: (STR + Vector((.06, -.25, .12)), STR + Vector((0, .004, -.006)), STR, 5.0, 58),
    258: (ROW + Vector((.02, -.13, .21)), ROW, ROW, 5.6, 55),
    271: (ROW + Vector((.02, -.11, .20)), ROW, ROW, 5.6, 55),
    272: (C1 + Vector((.15, -.43, .035)), C1 + Vector((-.022, 0, -.012)), C1, 9.0, 58),           # the upright phone
    389: (C1 + Vector((.10, -.34, .03)), CH + Vector((-.02, 0, -.008)), CH, 9.0, 58),
    390: (PD + Vector((-.03, -.04, .43)), PD + Vector((-.03, .004, 0)), PD, 8.0, 50),        # from above
    475: (PD + Vector((-.03, -.045, .47)), PD + Vector((-.03, .004, 0)), PD, 8.0, 50),
}
for f, (p, t, fc, fs, ln) in CAMK.items():
    cam.location = p; tgt.location = t; fo.location = fc
    for o in (cam, tgt, fo): o.keyframe_insert('location', frame=f)
    cam.data.dof.aperture_fstop = fs; cam.data.lens = ln
    cam.data.dof.keyframe_insert('aperture_fstop', frame=f); cam.data.keyframe_insert('lens', frame=f)
tc_ = cam.constraints.new('TRACK_TO'); tc_.target = tgt; tc_.track_axis = 'TRACK_NEGATIVE_Z'; tc_.up_axis = 'UP_Y'
cam.data.dof.focus_object = fo
for o in (cam, tgt, fo): machined(o, cuts=(137, 272, 390))
ad = cam.data.animation_data
for fc in (ad.action.fcurves if hasattr(ad.action, 'fcurves') else [c for l in ad.action.layers for st in l.strips for cb in st.channelbags for c in cb.fcurves]):
    for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT' if int(kp.co.x) + 1 in (137, 272, 390) else 'BEZIER'

# ---------- D: the BankShift card slab beside the phone ----------
endc = slab('EndCard', os.path.join(L, 'acc_card.png'), width(B['acc_card'][1]) * 1.0, thickness=.0034, radius_px=42)
endc.location = (-.075, .012, .0034); endc.rotation_euler = (0, 0, R(-4)); vis(endc, [(390, 475)])

if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('FRAMES'):            # spot checks: FRAMES=1,40,190 renders just those frames
    for f in map(int, os.environ['FRAMES'].split(',')):
        s.frame_set(f); s.render.filepath = OUT + '/b_%04d' % f; bpy.ops.render.render(write_still=True)
elif os.environ.get('NO_RENDER') != '1': bpy.ops.render.render(animation=True)
