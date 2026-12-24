"""BankShift Film 02 "Move money, deposit a check". Usage:
  Blender -b -P anim_b2.py -- <ui_dir> <out_dir> [start end] [percent]
<ui_dir> holds layers/ (layers_b.py) and f2/ (ui_b2.py). Preview: Eevee 800x540. FINAL=1 [SPP]: Cycles 1600x1080.
Motion language ("machined"): every move runs on a straight rail and stops dead with a short cubic ease-out, no
overshoot, no floating; things lift, separate and seat back like precision parts. Cuts are hard; compose_b1 adds the
"shift" (horizontal band) transitions between shots.
  A   1-229  the phone floats upright at three-quarters on the transfer screen; the keyboard rises; the two account
             cards and the arrow control stand out of the screen (the arrow turns once on its axis while 1,020 is
             typed); they seat back; Transfer; the verification screen
  B 230-399  low and oblique over the pale sweep: the sample cheque lies flat, the phone glides in and hovers over it;
             the shutter, a flash; the cheque lifts, turns and shrinks into the deposit screen's thumbnail
  C 400-475  from above: the phone on the sweep beside the two account cards and the arrow, laid out in a row (end card)
"""
import bpy, sys, os, math, json
from mathutils import Vector, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, bankset
for m in (phone, phone2, bankset): importlib.reload(m)
from phone import reset_scene
from phone2 import build_phone, P, use_dims
from bankset import build_set, slab, cheque, ANDROID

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
s.render.filepath = OUT + '/c_'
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

sun = build_set(sun_elev=30, sun_azim=-140, slot=.016, slot_roll=40, spread=float(os.environ.get('SPREAD', '2.5')))
ph = build_phone('Phone', screen=os.path.join(UI, 'f2', 'screen', 's_0001.png'), sequence=(1, 475), metal=(.035, .035, .038, 1), rough=.3)
ph.rotation_mode = 'XYZ'
LIE = P['d'] / 2 + .0002
CHQ = Vector((-.005, .02, 0))
POSE = {
    1: ((0, 0, .105), (78, 0, -26)), 120: ((0, 0, .105), (78, 0, -22)), 229: ((0, 0, .105), (78, 0, -18)),
    230: ((.15, .02, .11), (0, 0, 4)), 256: ((CHQ.x, CHQ.y, .11), (0, 0, 2)),               # glides in over the cheque
    330: ((CHQ.x, CHQ.y, .11), (0, 0, 2)), 352: ((CHQ.x, CHQ.y, .115), (12, 0, 0)),
    399: ((CHQ.x, CHQ.y - .01, .12), (22, 0, -3)),
    400: ((.035, .0, LIE), (0, 0, -6)), 475: ((.035, .0, LIE), (0, 0, -6)),
}
for f, (loc, rot) in POSE.items():
    ph.location = loc; ph.rotation_euler = tuple(R(a) for a in rot)
    ph.keyframe_insert('location', frame=f); ph.keyframe_insert('rotation_euler', frame=f)
machined(ph, cuts=(230, 400))

def local(px, py, z): return Vector(((px / SW - .5) * P['sw'], (.5 - py / SH) * P['sh'], P['d'] / 2 + z))
def at(f, px, py, z=0.):
    s.frame_set(f); return ph.matrix_world @ local(px, py, z)
def width(b): return (b[2] - b[0]) / SW * P['sw']
FLUSH = .0003
B = META['boxes']
def card(name, img, box, f_pose, keys, spans, thick=.0032, rpx=42, spin=None):
    o = slab(name, os.path.join(L, img), width(box), radius_px=rpx, thickness=thick); o.rotation_mode = 'QUATERNION'
    s.frame_set(f_pose); q = ph.matrix_world.to_quaternion(); cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    for f, z in keys.items():
        o.location = ph.matrix_world @ local(cx, cy, FLUSH + z); o.rotation_quaternion = q
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    if spin:   # one full turn about the card's own vertical axis, in quarter steps so the slerp keeps direction
        a, b = spin
        for i in range(5):
            o.rotation_quaternion = q @ Quaternion(Vector((0, 1, 0)), R(90 * i)); o.keyframe_insert('rotation_quaternion', frame=round(a + (b - a) * i / 4))
    machined(o); vis(o, spans); return o

# ---------- A: the transfer cards and the arrow stand out of the screen ----------
card('Src', 'tr_src.png', B['tr_src'][1], 60, {40: 0, 60: .016, 146: .017, 168: 0}, [(40, 169)])
card('Dst', 'tr_dst.png', B['tr_dst'][1], 60, {43: 0, 63: .016, 148: .017, 168: 0}, [(40, 169)])
cx, cy, r = META['coin']
card('Coin', 'coin.png', (cx - r, cy - r, cx + r, cy + r), 60, {46: 0, 66: .026, 146: .026, 168: 0}, [(40, 169)],
     thick=.004, rpx=r, spin=(118, 146))

# ---------- B: the cheque ----------
chq = cheque('Cheque', os.path.join(L, 'cheque.png'), width=.152)
chq.rotation_mode = 'QUATERNION'
Q_DESK = Quaternion(Vector((0, 0, 1)), R(3))                     # crosswise under the phone, so both ends show beside it
for f in (1, 316):
    chq.location = CHQ; chq.rotation_quaternion = Q_DESK
    chq.keyframe_insert('location', frame=f); chq.keyframe_insert('rotation_quaternion', frame=f)
# into the deposit screen's thumbnail (screen px 116..466 x 475..640), landscape on the glass
TH = (116, 475, 466, 640); sc = width(TH) / .152
s.frame_set(352); q352 = ph.matrix_world.to_quaternion()
mid = at(334, 300, 800, .05)
chq.location = mid; chq.rotation_quaternion = Q_DESK.slerp(q352, .6); chq.scale = (.55, .55, .55)
for p_ in ('location', 'rotation_quaternion', 'scale'): chq.keyframe_insert(p_, frame=334)
chq.scale = (1, 1, 1); chq.keyframe_insert('scale', frame=316)
chq.location = at(352, (TH[0] + TH[2]) / 2, (TH[1] + TH[3]) / 2, .0015); chq.rotation_quaternion = q352; chq.scale = (sc, sc, sc)
for p_ in ('location', 'rotation_quaternion', 'scale'): chq.keyframe_insert(p_, frame=352)
machined(chq); vis(chq, [(230, 352)])

# ---------- C: the end layout: phone, the two cards and the arrow in a row ----------
for name, img, box, x, y, th, rpx in (('EndSrc', 'tr_src.png', B['tr_src'][1], -.135, .035, .0032, 42),
                                      ('EndCoin', 'coin.png', (cx - r, cy - r, cx + r, cy + r), -.098, .035, .004, r),
                                      ('EndDst', 'tr_dst.png', B['tr_dst'][1], -.060, .035, .0032, 42)):
    o = slab(name, os.path.join(L, img), width(box), radius_px=rpx, thickness=th)
    o.location = (x, y, th + (.0042 if 'Coin' in name else 0)); o.rotation_euler = (0, 0, R(-6)); vis(o, [(400, 475)])

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
SC = at(10, 540, 1200); CARDS = at(80, 540, 660, .016); FLD = at(100, 330, 1120); KEYS = at(100, 540, 1900)
WT = at(220, 540, 1200)
P1 = at(260, 540, 1200); D2 = at(380, 540, 900)
PE = Vector((-.05, .01, 0))
CAMK = {
    1: (SC + Vector((.22, -.52, .07)), SC + Vector((-.03, 0, -.02)), SC, 9.0, 55),
    40: (SC + Vector((.17, -.44, .06)), SC + Vector((-.02, 0, -.01)), SC, 9.0, 55),
    66: (CARDS + Vector((.15, -.36, .06)), CARDS + Vector((-.01, 0, -.012)), CARDS, 8.0, 55),
    104: (FLD + Vector((.14, -.37, .03)), (CARDS + KEYS) / 2 + Vector((-.01, 0, 0)), FLD, 9.0, 55),
    150: (CARDS + Vector((.13, -.35, .04)), (CARDS + FLD) / 2 + Vector((0, 0, -.01)), CARDS, 9.0, 55),
    229: (WT + Vector((.15, -.40, .05)), WT + Vector((-.02, 0, -.01)), WT, 9.0, 55),
    230: (CHQ + Vector((.09, -.26, .40)), CHQ + Vector((.02, .01, .04)), CHQ + Vector((0, 0, .11)), 8.0, 50),
    300: (CHQ + Vector((.05, -.23, .38)), CHQ + Vector((0, .01, .05)), CHQ + Vector((0, 0, .11)), 8.0, 50),
    352: (CHQ + Vector((.03, -.30, .36)), CHQ + Vector((0, .01, .10)), CHQ + Vector((0, 0, .115)), 8.0, 50),
    399: (D2 + Vector((.02, -.28, .14)), D2 + Vector((0, 0, -.01)), D2, 8.0, 55),
    400: (PE + Vector((0, -.04, .46)), PE + Vector((0, .004, 0)), PE, 8.0, 50),
    475: (PE + Vector((0, -.045, .50)), PE + Vector((0, .004, 0)), PE, 8.0, 50),
}
for f, (p, t, fc, fs, ln) in CAMK.items():
    cam.location = p; tgt.location = t; fo.location = fc
    for o in (cam, tgt, fo): o.keyframe_insert('location', frame=f)
    cam.data.dof.aperture_fstop = fs; cam.data.lens = ln
    cam.data.dof.keyframe_insert('aperture_fstop', frame=f); cam.data.keyframe_insert('lens', frame=f)
tc_ = cam.constraints.new('TRACK_TO'); tc_.target = tgt; tc_.track_axis = 'TRACK_NEGATIVE_Z'; tc_.up_axis = 'UP_Y'
cam.data.dof.focus_object = fo
for o in (cam, tgt, fo): machined(o, cuts=(230, 400))
ad = cam.data.animation_data
for fc in (ad.action.fcurves if hasattr(ad.action, 'fcurves') else [c for l in ad.action.layers for st in l.strips for cb in st.channelbags for c in cb.fcurves]):
    for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT' if int(kp.co.x) + 1 in (230, 400) else 'BEZIER'

if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('FRAMES'):
    for f in map(int, os.environ['FRAMES'].split(',')):
        s.frame_set(f); s.render.filepath = OUT + '/c_%04d' % f; bpy.ops.render.render(write_still=True)
elif os.environ.get('NO_RENDER') != '1': bpy.ops.render.render(animation=True)
