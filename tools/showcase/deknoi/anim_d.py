"""Dek Noi Dashboard films. Usage:
  Blender -b -P anim_d.py -- <film 1|2> <ui_dir> <out_dir> [start end] [percent]
<ui_dir> is ui_d.py's output. Preview: Eevee 800x540. FINAL=1 [SPP] [NOMB=1]: Cycles 1600x1080. 25 fps.
Motion language ("stocked"): parts of the screen come off it the way stock goes onto a shelf: a quick, decisive rise
that stops dead (exponential ease-out, no overshoot, no float), each part landing on its own level in an even
stack with a red ledge under it, then taken back down the same way. The camera tracks in straight, steady dollies
like a security camera's patient pan, never an arc. Cuts are hard; compose_d adds the roller-shutter transition.
Film 01 "Know where the shop stands" (500):
  A   1-170  lying on the counter: Overview scrolls to its cards; Revenue, COGS, Gross Profit, OpEx stack up off it
  B 171-330  upright: Inventory; the search-and-scan bar and the missed-sales header come forward
  C 331-440  lying, low camera: Categories; Gross Profit and Top Category rise
  D 441-500  from above, phone right: the end card
Film 02 "Turn low stock into an order" (500):
  A   1-170  upright: Warehouse; Receive new stock and the three counts come forward as a row of tiles
  B 171-330  lying: Ordering; steps 2 and 3 stack up off the checklist
  C 331-440  upright: Flagged for reorder; "Order · 40 packs" is pressed; back to Ordering
  D 441-500  from above, phone right: the end card"""
import bpy, sys, os, math, json
from mathutils import Vector, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, bankset, minimartset
for m in (phone, phone2, bankset, minimartset): importlib.reload(m)
from phone import reset_scene
from phone2 import build_phone, P
from minimartset import build_set, carton, stock_slab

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
s.render.filepath = OUT + '/d_'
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

build_set()
for i, (sz, loc, rz) in enumerate((((.20, .15, .12), (-.34, .20, 0), 8), ((.15, .12, .09), (-.33, .20, .12), -6), ((.17, .13, .11), (.36, .26, 0), -14))):
    carton('Carton%d' % i, sz, loc, rz)
ph = build_phone('Phone', screen=os.path.join(UI, 'f%d' % FILM, 'screen', 's_0001.png'), sequence=(1, N), metal=(.035, .035, .04, 1), rough=.28)
ph.rotation_mode = 'XYZ'
LIE = P['d'] / 2 + .0002; UP = .0738          # the upright phone's lower edge just on the counter
if FILM == 1:
    CUTS = (171, 331, 441)
    POSE = {1: ((0, 0, LIE), (0, 0, -12)), 170: ((0, 0, LIE), (0, 0, -6)),
            171: ((0, 0, UP), (80, 0, 16)), 330: ((0, 0, UP), (80, 0, 8)),
            331: ((0, 0, LIE), (0, 0, 22)), 440: ((0, 0, LIE), (0, 0, 16)),
            441: ((.05, .01, LIE), (0, 0, 0)), 500: ((.05, .01, LIE), (0, 0, 0))}
else:
    CUTS = (171, 331, 441)
    POSE = {1: ((0, 0, UP), (80, 0, -16)), 170: ((0, 0, UP), (80, 0, -8)),
            171: ((0, 0, LIE), (0, 0, -20)), 330: ((0, 0, LIE), (0, 0, -14)),
            331: ((0, 0, UP), (82, 0, 12)), 440: ((0, 0, UP), (82, 0, 5)),
            441: ((.05, .01, LIE), (0, 0, 0)), 500: ((.05, .01, LIE), (0, 0, 0))}
for f, (loc, rot) in POSE.items():
    ph.location = loc; ph.rotation_euler = tuple(R(a) for a in rot)
    ph.keyframe_insert('location', frame=f); ph.keyframe_insert('rotation_euler', frame=f)
interp(ph, CUTS, 'LINEAR')

def local(px, py, z): return Vector(((px / SW - .5) * P['sw'], (.5 - py / SH) * P['sh'], P['d'] / 2 + z))
def at(f, px, py, z=0.):
    s.frame_set(f); return ph.matrix_world @ local(px, py, z)
def width(b): return (b[2] - b[0]) / SW * P['sw']
def stocked(k, f_pose, a, b, h, up=0., side=0., tilt=0.):
    """Rise to height h (and shift up/side along the screen, metres) in 14 frames with an exponential ease-out that
    stops dead; hold; go back down in the last 12 frames with the mirror ease-in."""
    bx = META[k][1]; cx, cy = (bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2
    o = stock_slab(k, os.path.join(L, k + '.png'), width(bx)); o.rotation_mode = 'QUATERNION'
    s.frame_set(f_pose); M = ph.matrix_world.copy(); q0 = M.to_quaternion()
    def key(f, u):
        p = local(cx, cy, .0003 + h * u); p.y += up * u; p.x += side * u
        o.location = M @ p; o.rotation_quaternion = q0 @ Euler((R(tilt * u), 0, 0)).to_quaternion()
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    key(a, 0); key(a + 14, 1); key(b - 12, 1); key(b, 0)
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            fr = int(kp.co.x)
            kp.interpolation = 'EXPO' if fr == a else ('EXPO' if fr == b - 12 else 'LINEAR')
            kp.easing = 'EASE_OUT' if fr == a else 'EASE_IN'
    vis(o, a, b); return o

if FILM == 1:
    for i, k in enumerate(('opex', 'gp', 'cogs', 'rev')):          # the bottom card first, each one a level higher
        stocked(k, 82, 84 + i * 5, 160, .012 + i * .012, up=.006 * i, tilt=4)
    stocked('search', 200, 196, 300, .016, tilt=0); stocked('missed', 200, 203, 300, .028, tilt=0)
    stocked('cgp', 360, 350, 425, .030, up=.008, tilt=5); stocked('ctop', 360, 356, 425, .012, up=-.002, tilt=5)   # the upper card rises higher: two clear levels
else:
    stocked('recv', 30, 22, 150, .014)
    for i, k in enumerate(('t1', 't2', 't3')): stocked(k, 30, 30 + i * 5, 150, .026 + i * .004)
    stocked('step2', 200, 196, 300, .030, up=.010, tilt=4); stocked('step3', 200, 202, 300, .012, up=-.002, tilt=4)   # the upper step rises higher: both stay readable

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
    A0 = at(20, 590, 1278); STK = at(120, 590, 1300, .03)
    B0 = at(171, 590, 1278); B1 = at(330, 590, 1278); BF = at(250, 590, 1100, .02)
    C0 = at(331, 590, 1250, .015); C1 = at(440, 590, 1250, .015)
    CAMK = {
        1: (A0 + V((.0, -.02, .36)), A0, A0, 16.0, 50), 40: (A0 + V((.0, -.03, .34)), A0, A0, 16.0, 50),
        82: (STK + V((-.08, -.24, .14)), STK, STK, 14.0, 50), 170: (STK + V((-.06, -.22, .13)), STK, STK, 14.0, 50),
        171: (B0 + V((-.10, -.34, .03)), B0 + V((.01, 0, -.012)), BF, 7.0, 52), 330: (B1 + V((-.05, -.29, .02)), B1 + V((.012, 0, -.012)), BF, 7.0, 52),
        331: (C0 + V((.15, -.17, .10)), C0, C0, 14.0, 55), 440: (C1 + V((.10, -.20, .12)), C1, C1, 14.0, 55),
    }
else:
    A0 = at(1, 590, 1278); A1 = at(170, 590, 1278); AT = at(60, 590, 800, .02)
    B0 = at(171, 590, 1250, .02); B1 = at(330, 590, 1250, .02)
    C0 = at(331, 590, 1278); C1 = at(440, 590, 1278); CB = at(400, 590, 2350)
    CAMK = {
        1: (A0 + V((.10, -.34, .05)), A0 + V((-.01, 0, -.01)), AT, 7.0, 52), 170: (A1 + V((.05, -.30, .035)), A1 + V((-.01, 0, -.01)), AT, 7.0, 52),
        171: (B0 + V((-.12, -.16, .11)), B0, B0, 14.0, 55), 330: (B1 + V((-.05, -.19, .13)), B1, B1, 14.0, 55),
        331: (C0 + V((-.11, -.36, .03)), C0 + V((.01, 0, -.006)), C0, 7.0, 50), 390: (C1 + V((-.07, -.30, .00)), CB + V((0, 0, .02)), CB, 7.0, 50),
        440: (C1 + V((-.06, -.33, .02)), C1, C1, 7.0, 50),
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
        if o.name.endswith('Ledge') or o.name.endswith('Body') or o.name.endswith('Face'):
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
        s.frame_set(f); s.render.filepath = OUT + '/d_%04d' % f; bpy.ops.render.render(write_still=True)
elif os.environ.get('NO_RENDER') != '1': bpy.ops.render.render(animation=True)
