"""Kitchen Tune-Up films. Usage:
  Blender -b -P anim_k.py -- <film 1|2> <ui_dir> <out_dir> [start end] [percent]
<ui_dir> is ui_k.py's output. Preview: Eevee 800x540. FINAL=1 [SPP] [NOMB=1] [DEVICES=GPU]: Cycles 1600x1080. 25 fps.
One responsive page on three devices, set out on a white quartz island under three warm pendants: a laptop (the
desktop design), a tablet on an oak stand (the tablet design) and a phone on a smaller stand (the phone design).
Motion language ("swing"): a part of the page opens out of the glass like a cabinet door on its hinge, with a small
springy overshoot that settles (back ease-out, 18 frames), holds, and closes with a quick ease-in. A part with no
hinge comes straight forward. The camera moves from device to device in slow arcs; cuts are hard and compose_k
covers them with the "door swing" transition.
Film 01 "From kitchen inspiration. To the first conversation." (500):
  A   1-170  laptop, the hero: the photo swings open on its right edge, the estimate button comes forward and is pressed
  B 171-330  tablet, the gallery: four tiles swing open like a row of cabinet doors; the page scrolls on
  C 331-440  phone: scrolls to the reviews; the first review swings out
  D 441-500  the three devices together, to the right: the end card
Film 02 "A visible process helps set expectations." (500):
  A   1-170  tablet, the process: the four steps swing out one after another
  B 171-330  phone: scrolls to the enquiry form; the form swings out; the estimate button is pressed
  C 331-440  all three devices at the enquiry section, the camera tracking across them
  D 441-500  the end card"""
import bpy, sys, os, math, json
from mathutils import Vector, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, laptop, tablet, islandset
for m in (phone, phone2, laptop, tablet, islandset): importlib.reload(m)
from phone import reset_scene
from phone2 import build_phone, P
from laptop import build_laptop, L
from tablet import build_tablet, T
from islandset import build_set, door_card, stand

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

# ---------- set and devices ----------
build_set()
if FINAL:                                 # Cycles carries far more of the pendant light into the quartz than Eevee: match the approved previews
    for o in bpy.data.objects:
        if o.type != 'LIGHT': continue
        if o.data.type == 'SPOT': o.data.energy *= float(os.environ.get('SPOTK', '.25'))
        elif o.name.startswith('Window'): o.data.energy *= float(os.environ.get('WINK', '.8'))
SEQ = lambda d: os.path.join(UI, 'f%d' % FILM, d, 's_0001.png')
lap = build_laptop('Laptop', screen=SEQ('laptop'), sequence=(1, N), metal=(.74, .74, .75, 1), rough=.3)
lap.location = (-.24, .10, 0); lap.rotation_euler = (0, 0, R(12))
for m_ in bpy.data.materials:
    if m_.name.startswith('LaptopKey'):
        b_ = m_.node_tree.nodes['Principled BSDF']; b_.inputs['Roughness'].default_value = .75; b_.inputs['Specular IOR Level'].default_value = .2
tab = build_tablet('Tablet', screen=SEQ('tablet'), sequence=(1, N))
TLEAN = 72; tab.rotation_euler = (R(TLEAN), 0, R(-10))
tab.location = (.15, .07, .013 + T['h'] / 2 * math.sin(R(TLEAN)))
pho = build_phone('Phone', screen=SEQ('phone'), sequence=(1, N), metal=(.70, .70, .71, 1), rough=.22)
PLEAN = 76; pho.rotation_euler = (R(PLEAN), 0, R(-16))
pho.location = (.37, -.05, .011 + P['h'] / 2 * math.sin(R(PLEAN)))
bpy.context.view_layer.update()
def foot(o, D, rz, back):          # the stand goes under the device's lower edge, its lip just in front
    e = o.matrix_world @ Vector((0, -D['h'] / 2, -D['d'] / 2)); off = Euler((0, 0, R(rz))).to_matrix() @ Vector((0, -back, 0))
    return (e.x - off.x, e.y - off.y, 0)
stand('TabStand', foot(tab, T, -10, .010), -10, .17, lean=90 - TLEAN)
stand('PhoStand', foot(pho, P, -16, .007), -16, .075, depth=.035, lip=.010, lean=90 - PLEAN)
hinge = bpy.data.objects[lap['lid']]
TEX = META['tex']

def disp(dev, px, py, z=0.):
    """Display px of a device's texture -> world point; z is metres out of the glass."""
    tw, th = TEX[dev]
    if dev == 'laptop': return hinge.matrix_world @ Vector(((px / tw - .5) * L['sw'], L['bot'] + (1 - py / th) * L['sh'], .0003 + z))
    o, D = (tab, T) if dev == 'tablet' else (pho, P)
    return o.matrix_world @ Vector(((px / tw - .5) * D['sw'], (.5 - py / th) * D['sh'], D['d'] / 2 + .0002 + z))
def dmat(dev):
    if dev == 'laptop': return hinge.matrix_world.copy(), (L['sw'], L['sh'])
    o, D = (tab, T) if dev == 'tablet' else (pho, P)
    return o.matrix_world.copy(), (D['sw'], D['sh'])

def swing(k, a, b, ang=58., lift=.004, settle=18):
    """Open out of the glass on the part's hinge (its left or right edge) by ang degrees, lifted lift metres, with a
    springy back ease-out over settle frames; hold; close in the last 12 frames with an ease-in. 'lift' parts come
    straight forward instead."""
    pm = META['parts'][k]; dev = pm['dev']; x0, y0, x1, y1 = pm['box']; tw, th = TEX[dev]
    M, (sw, sh) = dmat(dev); q0 = M.to_quaternion()
    wm = (x1 - x0) / tw * sw; yc = (y0 + y1) / 2
    o = door_card(k, os.path.join(LY, k + '.png'), wm); o.rotation_mode = 'QUATERNION'
    def lp(px, py, z):                                    # display px -> device-local metres (relative to M)
        if dev == 'laptop': return Vector(((px / tw - .5) * sw, L['bot'] + (1 - py / th) * sh, .0003 + z))
        D = T if dev == 'tablet' else P
        return Vector(((px / tw - .5) * sw, (.5 - py / th) * sh, D['d'] / 2 + .0002 + z))
    def key(f, u):
        th_ = R(ang * u)
        if pm['hinge'] == 'l':
            c = lp(x0, yc, .0004 + lift * u) + Vector((wm / 2 * math.cos(th_), 0, wm / 2 * math.sin(th_))); rot = Euler((0, -th_, 0))
        elif pm['hinge'] == 'r':
            c = lp(x1, yc, .0004 + lift * u) + Vector((-wm / 2 * math.cos(th_), 0, wm / 2 * math.sin(th_))); rot = Euler((0, th_, 0))
        else:
            c = lp((x0 + x1) / 2, yc, .0004 + lift * u); rot = Euler((R(-6 * u), 0, 0))
        o.location = M @ c; o.rotation_quaternion = q0 @ rot.to_quaternion()
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    key(a, 0); key(a + settle, 1); key(b - 12, 1); key(b, 0)
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            fr = int(kp.co.x)
            if fr == a: kp.interpolation = 'BACK'; kp.easing = 'EASE_OUT'; kp.back = 1.3
            elif fr == b - 12: kp.interpolation = 'CUBIC'; kp.easing = 'EASE_IN'
            else: kp.interpolation = 'LINEAR'
    vis(o, a, b); return o

if FILM == 1:
    swing('hero', 52, 150, ang=38, lift=.006); swing('cta', 64, 150, ang=0, lift=.014)
    for i, k in enumerate(('g1', 'g2', 'g3', 'g4')): swing(k, 196 + i * 8, 296, ang=46, lift=.003)
    swing('review', 372, 432, ang=34, lift=.010)
else:
    for i, k in enumerate(('s1', 's2', 's3', 's4')): swing(k, 30 + i * 8, 150, ang=40, lift=.004)
    swing('form', 226, 300, ang=30, lift=.008)

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
V = Vector
CUTS = (171, 331, 441)
LW, LH = TEX['laptop']; TW_, TH_ = TEX['tablet']; PW_, PH_ = TEX['phone']
LC = disp('laptop', LW / 2, LH / 2); TC = disp('tablet', TW_ / 2, TH_ / 2); PC = disp('phone', PW_ / 2, PH_ / 2)
GROUP = (LC + TC + PC) / 3
ENDT = GROUP + V((-.20, .0, -.03))
END_K = {441: (ENDT + V((-.04, -1.10, .38)), ENDT, TC, 9.0, 30), 500: (ENDT + V((-.07, -1.12, .39)), ENDT + V((-.006, 0, 0)), TC, 9.0, 30)}
if FILM == 1:
    LH0 = disp('laptop', LW * .30, LH * .55); HERO = disp('laptop', LW * .80, LH * .55, .02)
    TG = disp('tablet', TW_ * .02, TH_ * .55); PR = disp('phone', -PW_ * .30, PH_ * .52)
    CAMK = {
        1: (LH0 + V((-.24, -.47, .08)), LH0, LC, 5.6, 50), 60: (LH0 + V((-.14, -.51, .07)), LH0, HERO, 5.6, 50),
        170: (LH0 + V((.08, -.53, .06)), LH0 + V((.01, 0, 0)), HERO, 5.6, 50),
        171: (TG + V((.20, -.56, .06)), TG, TC, 5.6, 50), 330: (TG + V((-.12, -.58, .05)), TG, TC, 5.6, 50),
        331: (PR + V((.12, -.36, .03)), PR, PC, 4.0, 50), 440: (PR + V((-.08, -.35, .02)), PR, PC, 4.0, 50),
    }
else:
    TP = disp('tablet', TW_ * .12, TH_ * .55); PE = disp('phone', PW_ * 1.30, PH_ * .55)
    CAMK = {
        1: (TP + V((.14, -.56, .06)), TP, TC, 5.6, 50), 170: (TP + V((-.07, -.58, .05)), TP, TC, 5.6, 50),
        171: (PE + V((-.12, -.36, .04)), PE, PC, 4.0, 50), 330: (PE + V((.07, -.35, .03)), PE, PC, 4.0, 50),
        331: (GROUP + V((-.36, -1.12, .30)), GROUP + V((-.05, 0, 0)), TC, 8.0, 36), 440: (GROUP + V((.26, -1.12, .28)), GROUP + V((.05, 0, 0)), TC, 8.0, 36),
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

if os.environ.get('PLATE'):              # the page's plate: three devices, displays off -> plate.png + plate.json (three quads)
    from bpy_extras.object_utils import world_to_camera_view
    s.render.resolution_x, s.render.resolution_y = 1600, 900; s.render.resolution_percentage = 100
    for o in bpy.data.objects:
        if o.animation_data and o not in (cam, tgt, fo): o.hide_render = True
        if o.animation_data: o.animation_data_clear()
    cam.data.animation_data_clear()
    for o in bpy.data.objects:
        if o.parent and o.parent.hide_render: o.hide_render = True
    cam.location = GROUP + V((-.07, -.98, .24)); tgt.location = GROUP + V((-.035, 0, -.012)); fo.location = TC
    cam.data.lens = 45; cam.data.dof.aperture_fstop = 11
    off = bpy.data.materials.new('PlateOff'); off.use_nodes = True
    ob = off.node_tree.nodes['Principled BSDF']; ob.inputs['Base Color'].default_value = (0, 0, 0, 1); ob.inputs['Roughness'].default_value = .5
    for nm in (lap['screen'], tab['screen'], pho['screen']): bpy.data.objects[nm].data.materials[0] = off
    s.render.filepath = OUT + '/plate.png'; bpy.ops.render.render(write_still=True)
    bpy.context.view_layer.update(); rx, ry = s.render.resolution_x, s.render.resolution_y; quads = {}
    for dev in ('laptop', 'tablet', 'phone'):
        tw, th = TEX[dev]; q = []
        for px, py in ((0, 0), (tw, 0), (tw, th), (0, th)):
            c = world_to_camera_view(s, cam, disp(dev, px, py)); q.append([round(c.x * rx, 2), round((1 - c.y) * ry, 2)])
        quads[dev] = q
    json.dump(dict(size=[rx, ry], quads=quads, tex=TEX), open(OUT + '/plate.json', 'w')); print('plate', quads)
    sys.exit(0)
if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('FRAMES'):
    for f in map(int, os.environ['FRAMES'].split(',')):
        s.frame_set(f); s.render.filepath = OUT + '/r_%04d' % f; bpy.ops.render.render(write_still=True)
elif os.environ.get('NO_RENDER') != '1': bpy.ops.render.render(animation=True)
