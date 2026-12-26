"""Dek Noi Rewards films. Usage:
  Blender -b -P anim_r.py -- <film 1|2> <ui_dir> <out_dir> [start end] [percent]
<ui_dir> is ui_r.py's output. Preview: Eevee 800x540. FINAL=1 [SPP] [NOMB=1]: Cycles 1600x1080. 25 fps.
Motion language ("peel"): a part of the screen comes off the glass the way a receipt is torn off the roll: it hinges
up from its bottom edge and lifts, with a small springy overshoot (back ease-out) that settles; parts come off one after
another. They go back with a quick ease-in. The camera moves in soft arcs around the phone, as if walking round the
counter in the midday sun. Cuts are hard; compose_r adds the receipt-feed transition.
Film 01 "Turn receipts into points" (500):
  A   1-170  lying: Dashboard; the four counts peel up off it
  B 171-330  upright: Bill Review; Review is pressed, the bill opens; the receipt photo peels up
  C 331-440  lying, low camera: the bill's actions; the amount and points peel up; Approve is pressed
  D 441-500  from above, phone right: the end card
Film 02 "A catalogue the shop can afford" (500):
  A   1-170  upright: Customers; Nina C. and Arthit W. peel up; + Add is pressed, Add Points opens
  B 171-330  lying: Rewards; Bottled Water and Sweet Treat peel up; + New Reward is pressed, the form opens
  C 331-440  upright: Redemptions scrolls to the rejected redemptions and their reasons
  D 441-500  from above, phone right: the end card"""
import bpy, sys, os, math, json
from mathutils import Vector, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, cornershopset
for m in (phone, phone2, cornershopset): importlib.reload(m)
from phone import reset_scene
from phone2 import build_phone, P
from cornershopset import build_set, ticket

argv = sys.argv[sys.argv.index('--') + 1:]
FILM, UI, OUT = int(argv[0]), argv[1], argv[2]; N = 500
START = int(argv[3]) if len(argv) > 3 else 1
END = int(argv[4]) if len(argv) > 4 else N
PCT = int(argv[5]) if len(argv) > 5 else 100
FINAL = os.environ.get('FINAL') == '1'; R = math.radians
L = os.path.join(UI, 'layers'); META = json.load(open(os.path.join(L, 'meta.json')))['boxes']
s = reset_scene(res=(1600, 1080) if FINAL else (800, 540), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.render.resolution_percentage = PCT; s.frame_start, s.frame_end = START, END
s.render.film_transparent = False; s.render.image_settings.color_mode = 'RGB'; s.view_settings.view_transform = 'Standard'
if os.environ.get('EXPO'): s.view_settings.exposure = float(os.environ['EXPO'])
if FINAL:
    s.cycles.device = 'GPU'; prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    DEV = os.environ.get('DEVICES', 'GPU')                 # GPU only: mixing in the CPU split frames into mismatched bands
    for d in prefs.devices: d.use = (d.type != 'CPU') if DEV == 'GPU' else (d.type == 'CPU') if DEV == 'CPU' else True
    if DEV == 'CPU': s.cycles.device = 'CPU'
    s.cycles.samples = int(os.environ.get('SPP', '64')); s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = os.environ.get('ADAPT') != '0'; s.cycles.adaptive_threshold = .02
    s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 4; s.cycles.transparent_max_bounces = 16
    s.render.use_persistent_data = True
else:
    s.eevee.taa_render_samples = int(os.environ.get('TAA', '24'))
    try: s.eevee.use_shadows = True; s.eevee.use_raytracing = True
    except Exception: pass
s.render.use_motion_blur = os.environ.get('NOMB') != '1'; s.render.motion_blur_shutter = .35; s.render.motion_blur_position = 'START'
s.render.filepath = OUT + '/r_'
SW, SH = 1179, 2556

def fcurves(o):
    ad = o.animation_data
    try: return list(ad.action.fcurves)
    except AttributeError:
        return [fc for l in ad.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
def interp(o, cuts=(), kind='BEZIER'):
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            if fc.data_path.startswith('hide'): kp.interpolation = 'CONSTANT'; continue
            kp.interpolation = 'CONSTANT' if int(kp.co.x) + 1 in cuts else kind
            kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
def vis(o, a, b):
    for c in [o] + list(o.children):
        try: c.cycles.use_motion_blur = False
        except AttributeError: pass
        c.hide_render = True; c.keyframe_insert('hide_render', frame=1)
        c.hide_render = False; c.keyframe_insert('hide_render', frame=a)
        c.hide_render = True; c.keyframe_insert('hide_render', frame=b + 1)
        for fc in fcurves(c):
            for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'

build_set(print_img=os.path.join(L, 'receipt_print.png'))
ph = build_phone('Phone', screen=os.path.join(UI, 'f%d' % FILM, 'screen', 's_0001.png'), sequence=(1, N), metal=(.70, .70, .71, 1), rough=.22)
ph.rotation_mode = 'XYZ'
LIE = P['d'] / 2 + .0002; UP = .0738          # the upright phone's lower edge just on the counter
CUTS = (171, 331, 441)
if FILM == 1:
    POSE = {1: ((0, 0, LIE), (0, 0, -14)), 170: ((0, 0, LIE), (0, 0, -6)),
            171: ((0, 0, UP), (80, 0, 14)), 330: ((0, 0, UP), (80, 0, 6)),
            331: ((0, 0, LIE), (0, 0, 20)), 440: ((0, 0, LIE), (0, 0, 12)),
            441: ((.05, .01, LIE), (0, 0, 0)), 500: ((.05, .01, LIE), (0, 0, 0))}
else:
    POSE = {1: ((0, 0, UP), (80, 0, -14)), 170: ((0, 0, UP), (80, 0, -6)),
            171: ((0, 0, LIE), (0, 0, -18)), 330: ((0, 0, LIE), (0, 0, -10)),
            331: ((0, 0, UP), (82, 0, 12)), 440: ((0, 0, UP), (82, 0, 4)),
            441: ((.05, .01, LIE), (0, 0, 0)), 500: ((.05, .01, LIE), (0, 0, 0))}
for f, (loc, rot) in POSE.items():
    ph.location = loc; ph.rotation_euler = tuple(R(a) for a in rot)
    ph.keyframe_insert('location', frame=f); ph.keyframe_insert('rotation_euler', frame=f)
interp(ph, CUTS, 'LINEAR')

def local(px, py, z): return Vector(((px / SW - .5) * P['sw'], (.5 - py / SH) * P['sh'], P['d'] / 2 + z))
def at(f, px, py, z=0.):
    s.frame_set(f); return ph.matrix_world @ local(px, py, z)
def width(b): return (b[2] - b[0]) / SW * P['sw']
def peel(k, f_pose, a, b, h, ang=18., up=0.):
    """Hinge up from the part's bottom edge (its face turns towards the camera) by ang degrees and lift h (metres) in 16 frames with a springy back ease-out;
    hold; go back down in the last 12 frames with an ease-in."""
    bx = META[k][1]; cx, top, bot = (bx[0] + bx[2]) / 2, bx[1], bx[3]
    hh = (bot - top) / SH * P['sh']
    o = ticket(k, os.path.join(L, k + '.png'), width(bx)); o.rotation_mode = 'QUATERNION'
    s.frame_set(f_pose); M = ph.matrix_world.copy(); q0 = M.to_quaternion()
    def key(f, u):
        th = R(ang * u); pv = local(cx, bot, .0003 + h * u); pv.y += up * u
        p = pv + Vector((0, hh / 2 * math.cos(th), hh / 2 * math.sin(th)))
        o.location = M @ p; o.rotation_quaternion = q0 @ Euler((th, 0, 0)).to_quaternion()
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    key(a, 0); key(a + 16, 1); key(b - 12, 1); key(b, 0)
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            fr = int(kp.co.x)
            if fr == a: kp.interpolation = 'BACK'; kp.easing = 'EASE_OUT'; kp.back = 1.4
            elif fr == b - 12: kp.interpolation = 'EXPO'; kp.easing = 'EASE_IN'
            else: kp.interpolation = 'LINEAR'
    vis(o, a, b); return o

if FILM == 1:
    for i, k in enumerate(('d1', 'd2', 'd3', 'd4')): peel(k, 60, 70 + i * 5, 150, .010 + (i // 2) * .006, ang=22 - (i // 2) * 6)
    peel('photo', 230, 240, 315, .030, ang=26)
    peel('amount', 340, 345, 405, .016, ang=20)
else:
    peel('nina', 15, 22, 118, .030, ang=26); peel('arthit', 15, 28, 118, .016, ang=16)
    peel('water', 190, 196, 296, .018, ang=20); peel('treat', 190, 202, 296, .010, ang=14)

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
V = Vector
END_P = V((.05, .01, LIE)); ENDT = V((-.035, .012, 0))
END_K = {441: (ENDT + V((0, -.035, .40)), ENDT + V((0, .004, 0)), END_P, 11.0, 46), 500: (ENDT + V((0, -.036, .42)), ENDT + V((0, .004, 0)), END_P, 11.0, 46)}
if FILM == 1:
    A0 = at(20, 590, 1278); STK = at(110, 590, 980, .02)
    B0 = at(171, 590, 1278); B1 = at(330, 590, 1100); BF = at(280, 590, 1040, .02)
    C0 = at(331, 590, 1500, .012); C1 = at(440, 590, 1500, .012)
    CAMK = {
        1: (A0 + V((-.10, -.06, .34)), A0, A0, 16.0, 50), 50: (A0 + V((-.04, -.10, .32)), A0, A0, 16.0, 50),
        66: (STK + V((-.16, -.20, .15)), STK, STK, 14.0, 50), 170: (STK + V((.04, -.25, .14)), STK, STK, 14.0, 50),
        171: (B0 + V((.16, -.40, .06)), B0 + V((-.01, 0, -.01)), B0, 7.0, 50), 236: (B1 + V((.12, -.34, .04)), B1, BF, 7.0, 50),
        330: (B1 + V((-.14, -.32, .04)), B1 + V((.008, 0, -.008)), BF, 7.0, 50),
        331: (C0 + V((-.16, -.16, .10)), C0, C0, 14.0, 55), 440: (C1 + V((.02, -.23, .12)), C1, C1, 14.0, 55),
    }
else:
    A0 = at(1, 590, 1278); A1 = at(170, 590, 1278); AT = at(60, 590, 1100, .02)
    B0 = at(171, 590, 1250, .02); B1 = at(330, 590, 1250, .02)
    C0 = at(331, 590, 1278); C1 = at(440, 590, 1278)
    CAMK = {
        1: (A0 + V((-.14, -.32, .06)), A0 + V((.01, 0, -.01)), AT, 7.0, 52), 170: (A1 + V((.12, -.30, .035)), A1 + V((-.01, 0, -.01)), AT, 7.0, 52),
        171: (B0 + V((.20, -.22, .18)), B0, B0, 14.0, 55), 330: (B1 + V((-.06, -.26, .17)), B1, B1, 14.0, 55),
        331: (C0 + V((.12, -.34, .03)), C0 + V((-.035, 0, -.006)), C0, 7.0, 50), 440: (C1 + V((-.06, -.32, .02)), C1 + V((-.025, 0, 0)), C1, 7.0, 50),
    }
CAMK.update(END_K)
for f, (p, t, fc, fs, ln) in CAMK.items():
    cam.location = p; tgt.location = t; fo.location = fc
    for o in (cam, tgt, fo): o.keyframe_insert('location', frame=f)
    cam.data.dof.aperture_fstop = fs; cam.data.lens = ln
    cam.data.dof.keyframe_insert('aperture_fstop', frame=f); cam.data.keyframe_insert('lens', frame=f)
tc_ = cam.constraints.new('TRACK_TO'); tc_.target = tgt; tc_.track_axis = 'TRACK_NEGATIVE_Z'; tc_.up_axis = 'UP_Y'
cam.data.dof.focus_object = fo
for o in (cam, tgt, fo): interp(o, CUTS)
ad = cam.data.animation_data
for fc in (ad.action.fcurves if hasattr(ad.action, 'fcurves') else [c for l in ad.action.layers for st in l.strips for cb in st.channelbags for c in cb.fcurves]):
    for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT' if int(kp.co.x) + 1 in CUTS else 'BEZIER'

if os.environ.get('PLATE'):              # the page's phone plate: upright, display off, no lifted parts -> plate.png + plate.json
    from bpy_extras.object_utils import world_to_camera_view
    s.render.resolution_x, s.render.resolution_y = (1200, 900) if FINAL else (600, 450); s.render.resolution_percentage = 100
    for o in bpy.data.objects:
        if o.animation_data and o not in (ph, cam, tgt, fo): o.hide_render = True
        if o.animation_data: o.animation_data_clear()
    cam.data.animation_data_clear()
    for o in bpy.data.objects:
        if o.name.endswith('Body') or o.name.endswith('Face'):
            if o.parent and o.parent.hide_render: o.hide_render = True
    ph.location = (0, 0, UP); ph.rotation_euler = (R(80), 0, R(-10)); bpy.context.view_layer.update()
    C = ph.matrix_world @ local(SW / 2, SH / 2, 0)
    cam.location = C + V((-.13, -.40, .06)); tgt.location = C + V((.0, 0, -.01)); fo.location = C
    cam.data.lens = 50; cam.data.dof.aperture_fstop = 11
    off = bpy.data.materials.new('PlateOff'); off.use_nodes = True
    ob = off.node_tree.nodes['Principled BSDF']; ob.inputs['Base Color'].default_value = (0, 0, 0, 1); ob.inputs['Roughness'].default_value = .5
    bpy.data.objects['PhoneScreen'].data.materials[0] = off
    s.render.filepath = OUT + '/plate.png'; bpy.ops.render.render(write_still=True)
    bpy.context.view_layer.update(); rx, ry = s.render.resolution_x, s.render.resolution_y; q = []
    for px, py in ((0, 0), (SW, 0), (SW, SH), (0, SH)):
        c = world_to_camera_view(s, cam, ph.matrix_world @ local(px, py, 0)); q.append([round(c.x * rx, 2), round((1 - c.y) * ry, 2)])
    json.dump(dict(size=[rx, ry], display={'quad': q}, radius=P['sr'] / P['sw']), open(OUT + '/plate.json', 'w')); print('plate', q)
    sys.exit(0)
if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('FRAMES'):
    for f in map(int, os.environ['FRAMES'].split(',')):
        s.frame_set(f); s.render.filepath = OUT + '/r_%04d' % f; bpy.ops.render.render(write_still=True)
elif os.environ.get('NO_RENDER') != '1': bpy.ops.render.render(animation=True)
