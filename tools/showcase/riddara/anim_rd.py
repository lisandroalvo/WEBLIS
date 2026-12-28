"""Riddara films. Usage:
  Blender -b -P anim_rd.py -- <film 1|2> <ui_dir> <out_dir> [start end] [percent]
<ui_dir> is ui_rd.py's output. Preview: Eevee 800x540. FINAL=1 [SPP] [NOMB=1] [DEVICES=GPU]: Cycles 1600x1080. 25 fps.
"In every colour": the owner's Riddara site on a slim display standing on a plinth of honed concrete in a showroom
after hours; behind it, the slanted blade of the site's RD6 section is a wall of light whose colour follows the
paint chosen on the screen. A fan of paint chips and a phone on a stand share the plinth.
Motion language ("the site's own curve"): every move uses the site's colour-change curve, cubic-bezier(.4,0,.2,1),
and its 5-degree turn: a part leaves the glass the way the pickup leaves the screen, quick and then settling, turned
a few degrees, holds, and goes back with the same curve reversed. The camera glides low along the plinth.
Film 01 "An electric pickup. In every colour." (500):
  A   1-170  the hero with its film playing; 'ติดต่อเรา' lifts and is pressed
  B 171-330  the RD6 section changes colour four times; the wall of light changes with it
  C 331-440  the three feature cards lift
  D 441-500  display and phone together, both change from yellow to green: the end card
Film 02 "Explain what comes after the sale." (500):
  A   1-170  services: the four service cards lift
  B 171-330  news: the three news cards lift
  C 331-440  the contact form lifts
  D 441-500  the end card"""
import bpy, sys, os, math, json
from mathutils import Vector, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, display, vanityset, showroomset
for m in (phone, phone2, display, vanityset, showroomset): importlib.reload(m)
from phone import reset_scene
from phone2 import build_phone, P
from display import build_display, D
from vanityset import tile
from showroomset import build_set, set_blade_colour, phone_stand

argv = sys.argv[sys.argv.index('--') + 1:]
FILM, UI, OUT = int(argv[0]), argv[1], argv[2]; N = 500
START = int(argv[3]) if len(argv) > 3 else 1
END = int(argv[4]) if len(argv) > 4 else N
PCT = int(argv[5]) if len(argv) > 5 else 100
FINAL = os.environ.get('FINAL') == '1'; R = math.radians
LY = os.path.join(UI, 'layers'); META = json.load(open(os.path.join(LY, 'meta.json')))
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
def bezier(x1, y1, x2, y2):
    def f(t):
        t = max(0., min(1., t)); lo, hi = 0., 1.
        for _ in range(30):
            m = (lo + hi) / 2; x = 3 * x1 * m * (1 - m) ** 2 + 3 * x2 * m * m * (1 - m) + m ** 3
            lo, hi = (m, hi) if x < t else (lo, m)
        m = (lo + hi) / 2; return 3 * y1 * m * (1 - m) ** 2 + 3 * y2 * m * m * (1 - m) + m ** 3
    return f
SITE = bezier(.4, 0, .2, 1)

# ---------- set, display, phone ----------
top, EM, SPILL = build_set()
if FINAL:
    SPILL.data.energy *= float(os.environ.get('SPILLK', '1.0'))
set_blade_colour(EM, SPILL, [tuple(c) for c in META['wall'][str(FILM)]], lk=34 * float(os.environ.get('SPILLK', '1.0')))
dp = build_display('Display', screen=os.path.join(UI, 'f%d' % FILM, 'display', 's_0001.png'), sequence=(1, N))
dp.location = (-.10, -.02, 0); dp.rotation_euler = (0, 0, R(6))
st = phone_stand((.42, -.10, 0), rz=-14)
ph = build_phone('Phone', screen=os.path.join(UI, 'f%d' % FILM, 'phone', 's_0001.png'), sequence=(1, N), metal=(.62, .62, .63, 1), rough=.24)
ph.rotation_mode = 'XYZ'; ph.parent = st
ph.location = (0, -.012 + .0, P['h'] / 2 * math.cos(R(12)) + .006); ph.rotation_euler = (R(90 - 12), 0, 0)
bpy.context.view_layer.update()
panel = bpy.data.objects[dp['panel']]
TW, TH = META['tex']
def lp(px, py, z=0.): return Vector(((px / TW - .5) * D['sw'], (.5 - py / TH) * D['sh'], D['d'] / 2 + .0002 + z))
def dpt(u, v, z=0.): return panel.matrix_world @ lp(u * TW, v * TH, z)

def corner_r(path):
    """Corner radius of a lifted part, read from its own transparent corners, so the lacquer body behind it follows
    the part's real shape (the pill-shaped button would otherwise show a dark square around it)."""
    import numpy as np
    img = bpy.data.images.load(path, check_existing=True); w, h = img.size
    a = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(h, w, 4)[:, :, 3]
    d = 0
    while d < min(w, h) // 2 and a[d, d] < .5: d += 1
    return min(max(2., d * 3.414), min(w, h) / 2 * .98)

def lift(k, a, b, out=.026, turn=14., roll=5., settle=22, back=16):
    """A part leaves the glass with the site's curve: out by `out` metres, turned `turn` degrees towards the softbox
    (left) and `roll` degrees in its own plane (the pickup's 5 degrees); holds; returns with the curve reversed."""
    x0, y0, x1, y1 = META['parts'][k]['box']; wm = (x1 - x0) / TW * D['sw']
    M = panel.matrix_world.copy(); q0 = M.to_quaternion()
    o = tile(k, os.path.join(LY, k + '.png'), wm, radius_px=corner_r(os.path.join(LY, k + '.png')))
    o.rotation_mode = 'QUATERNION'
    out = out + wm / 2 * math.sin(R(turn)) + .002
    c0 = lp((x0 + x1) / 2, (y0 + y1) / 2)
    def put(f, u):
        o.location = M @ (c0 + Vector((0, 0, .0004 + out * u)))
        o.rotation_quaternion = q0 @ Euler((R(-3 * u), R(-turn * u), R(roll * u))).to_quaternion()
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    for f in range(a, b + 1):
        if f <= a + settle: u = SITE((f - a) / settle)
        elif f >= b - back: u = SITE((b - f) / back)
        else: u = 1
        put(f, u)
    for fc in fcurves(o):
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
    vis(o, a, b); return o

if FILM == 1:
    lift('cta', 60, 150, out=.030, turn=10, roll=5)
    for i, k in enumerate(('fc1', 'fc2', 'fc3')): lift(k, 366 + i * 8, 436, out=.022, turn=16)
else:
    for i, k in enumerate(('sv1', 'sv2', 'sv3', 'sv4')): lift(k, 30 + i * 8, 150, out=.028, turn=18)
    for i, k in enumerate(('nw1', 'nw2', 'nw3')): lift(k, 214 + i * 10, 318, out=.022, turn=16)
    lift('form', 366, 436, out=.045, turn=20, roll=5)

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.clip_start = .04   # .005 made the screen and its glass z-fight in Eevee wide shots
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
V = Vector
CUTS = (171, 331, 441)
C = dpt(.5, .5)
PH = ph.matrix_world.translation.copy()
MID = (C + PH) / 2
END_K = {441: (MID + V((-.30, -1.75, .16)), MID + V((.10, 0, .02)), C, 8.0, 40), 500: (MID + V((-.24, -1.70, .15)), MID + V((.10, 0, .02)), C, 8.0, 40)}
if FILM == 1:
    CTA = dpt(.41, .60); F0 = dpt(.25, .62); F1 = dpt(.75, .62)
    CAMK = {
        1: (C + V((-.34, -1.20, .14)), C + V((.06, 0, .04)), C, 5.6, 40),
        90: (CTA + V((-.20, -.62, .06)), CTA + V((.03, 0, .01)), CTA, 4.5, 46),
        170: (CTA + V((-.10, -.48, .04)), CTA, CTA, 4.0, 50),
        171: (C + V((.42, -1.35, .02)), C + V((-.16, .25, .10)), C, 6.5, 36),       # the wall behind the display
        330: (C + V((.26, -1.20, .04)), C + V((-.14, .25, .10)), C, 6.5, 36),
        331: (F0 + V((-.18, -.55, .04)), F0, F0, 4.5, 50), 440: (F1 + V((.10, -.58, .02)), F1, F1, 4.5, 50),
    }
else:
    SV = dpt(.30, .55); NW = dpt(.5, .58); FM = dpt(.70, .55)
    CAMK = {
        1: (SV + V((-.26, -.70, .05)), SV, SV, 4.5, 46), 170: (SV + V((-.12, -.62, .04)), SV, SV, 4.5, 46),
        171: (NW + V((.22, -.62, .04)), NW, NW, 4.5, 46), 330: (NW + V((.02, -.58, .03)), NW, NW, 4.5, 46),
        331: (FM + V((.30, -.86, .05)), FM + V((-.03, 0, 0)), FM, 5.0, 44), 440: (FM + V((.10, -.78, .04)), FM + V((-.03, 0, 0)), FM, 5.0, 44),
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
for fc in (ad.action.fcurves if hasattr(ad.action, 'fcurves') else [c for l in ad.action.layers for st_ in l.strips for cb in st_.channelbags for c in cb.fcurves]):
    for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT' if int(kp.co.x) + 1 in CUTS else 'BEZIER'

if os.environ.get('PLATE'):              # the page's plate: the display off -> plate.png + plate.json (the screen quad)
    from bpy_extras.object_utils import world_to_camera_view
    s.render.resolution_x, s.render.resolution_y = 1600, 900; s.render.resolution_percentage = 100
    s.frame_set(int(os.environ.get('PLATE_FRAME', '2')))
    for o in bpy.data.objects:
        if o.animation_data and o not in (cam, tgt, fo): o.hide_render = True
        if o.animation_data: o.animation_data_clear()
    cam.data.animation_data_clear()
    for o in bpy.data.objects:
        if o.parent and o.parent.hide_render: o.hide_render = True
    cam.location = C + V((-.20, -1.16, .10)); tgt.location = C + V((.06, 0, .0)); fo.location = C
    cam.data.lens = 46; cam.data.dof.aperture_fstop = 11
    off = bpy.data.materials.new('PlateOff'); off.use_nodes = True
    ob = off.node_tree.nodes['Principled BSDF']; ob.inputs['Base Color'].default_value = (0, 0, 0, 1); ob.inputs['Roughness'].default_value = .5
    scr = bpy.data.objects[dp['screen']]
    for i in range(len(scr.material_slots)): scr.material_slots[i].link = 'OBJECT'; scr.material_slots[i].material = off
    s.render.filepath = OUT + '/plate.png'; bpy.ops.render.render(write_still=True)
    bpy.context.view_layer.update(); rx, ry = s.render.resolution_x, s.render.resolution_y; q = []
    for px, py in ((0, 0), (TW, 0), (TW, TH), (0, TH)):
        c = world_to_camera_view(s, cam, panel.matrix_world @ lp(px, py)); q.append([round(c.x * rx, 2), round((1 - c.y) * ry, 2)])
    json.dump(dict(size=[rx, ry], quad=q, tex=[TW, TH], bar=META['bar']), open(OUT + '/plate.json', 'w')); print('plate', q)
    sys.exit(0)
if os.environ.get('STILL'):              # the page's colour slide: the set in one paint colour, the RD6 section on screen
    i = int(os.environ['STILL']); BGC = [(255, 255, 255), (0, 0, 0), (0, 102, 204), (74, 97, 60), (128, 128, 128), (192, 192, 192), (255, 215, 0)]
    for o in bpy.data.objects:
        if o.name.startswith(tuple(META['parts'])): o.hide_render = True; o.animation_data_clear()
    for o in list(bpy.data.objects):
        if o.parent and o.parent.name.startswith(tuple(META['parts'])): o.hide_render = True; o.animation_data_clear()
    EM.inputs['Color'].default_value if hasattr(EM, 'inputs') else None
    set_blade_colour(EM, SPILL, [BGC[i]] * 3, lk=34)
    for o, img in ((bpy.data.objects[dp['screen']], os.path.join(LY, 'col_%d.png' % i)), ):
        for n in o.data.materials[0].node_tree.nodes:
            if n.type == 'TEX_IMAGE': n.image = bpy.data.images.load(img); n.image.source = 'FILE'
    for o in bpy.data.objects:
        if o.name.startswith('Phone') and o.type == 'MESH' and o.data.materials:
            for m in o.data.materials:
                if m and m.node_tree:
                    for n in m.node_tree.nodes:
                        if n.type == 'TEX_IMAGE' and n.image and n.image.source == 'SEQUENCE':
                            n.image = bpy.data.images.load(os.path.join(LY, 'mcol_%d.png' % i)); n.image.source = 'FILE'
    cam.animation_data_clear(); tgt.animation_data_clear(); fo.animation_data_clear(); cam.data.animation_data_clear()
    s.frame_set(2); T0 = V(((C.x * 2 + PH.x) / 3, C.y, C.z - .06)); cam.location = T0 + V((-.30, -1.30, .12)); tgt.location = T0; fo.location = C
    cam.data.lens = 40; cam.data.dof.aperture_fstop = 8
    s.render.resolution_x, s.render.resolution_y = (1600, 1000) if FINAL else (1200, 750); s.render.resolution_percentage = 100
    s.render.filepath = OUT + '/col_%d.png' % i; bpy.ops.render.render(write_still=True); sys.exit(0)
if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('FRAMES'):
    for f in map(int, os.environ['FRAMES'].split(',')):
        s.frame_set(f); s.render.filepath = OUT + '/r_%04d' % f; bpy.ops.render.render(write_still=True)
elif os.environ.get('NO_RENDER') != '1': bpy.ops.render.render(animation=True)
