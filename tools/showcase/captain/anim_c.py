"""Captain films. Usage:
  Blender -b -P anim_c.py -- <film 1|2> <ui_dir> <out_dir> [start end] [percent]
<ui_dir> is ui_c.py's output. Preview: Eevee 800x540. FINAL=1 [SPP] [NOMB=1] [DEVICES=GPU]: Cycles 1600x1080. 25 fps.
"The morning mirror": the owner's desktop page on a slim display standing on a black slate vanity, in front of a
round mirror that the display half covers (the half-moon of Captain's 'C'); one hard window light from the left.
Motion language ("turn to the light"): a part of the page lifts off the glass and turns towards the window, like a
product turned in the hand to read its label; no overshoot, a measured ease-out, a hold, a quick ease-in back.
The camera moves slowly and low, along the glass; cuts are hard and compose_c covers them with the "eclipse".
Film 01 "A confident brand. A clearer skincare journey." (500):
  A   1-170  the hero, from the mirror's crescent in to 'Get a Personalized Routine', which lifts and is pressed
  B 171-330  through 'What is a personalized routine?' to the benefits; the four benefits lift and turn
  C 331-440  'How it works': the three steps lift and turn, the camera low along the glass
  D 441-500  the display at the left of the frame, the mirror behind it: the end card
Film 02 "Give the experience a clear personality." (500):
  A   1-170  'What clients are saying': the three reviews lift and turn
  B 171-330  the FAQ: the six questions lift one after another
  C 331-440  'Shop all', then 'Ready when you are': 'Get started' lifts
  D 441-500  the end card"""
import bpy, sys, os, math, json
from mathutils import Vector, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, display, vanityset
for m in (phone, phone2, display, vanityset): importlib.reload(m)
from phone import reset_scene
from display import build_display, D
from vanityset import build_set, tile, MIRROR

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

# ---------- set and display ----------
build_set()
if FINAL:                      # Cycles carries more of the window into the slate and plaster than Eevee: match the previews
    for o in bpy.data.objects:
        if o.type == 'LIGHT' and o.data.type == 'SPOT': o.data.energy *= float(os.environ.get('SPOTK', '1.0'))
SEQ = os.path.join(UI, 'f%d' % FILM, 'display', 's_0001.png')
dp = build_display('Display', screen=SEQ, sequence=(1, N))
dp.location = (-.06, -.02, 0); dp.rotation_euler = (0, 0, R(8))
bpy.context.view_layer.update()
panel = bpy.data.objects[dp['panel']]
TW, TH = META['tex']
def lp(px, py, z=0.): return Vector(((px / TW - .5) * D['sw'], (.5 - py / TH) * D['sh'], D['d'] / 2 + .0002 + z))
def dpt(u, v, z=0.): return panel.matrix_world @ lp(u * TW, v * TH, z)

def turn(k, a, b, ang=24., lift=.012, pitch=4., settle=16):
    """Lift a part off the glass by lift metres and turn it ang degrees towards the window (left), pitch degrees back;
    a measured ease-out over settle frames, hold, back in the last 12 frames with an ease-in."""
    x0, y0, x1, y1 = META['parts'][k]['box']; wm = (x1 - x0) / TW * D['sw']
    M = panel.matrix_world.copy(); q0 = M.to_quaternion()
    o = tile(k, os.path.join(LY, k + '.png'), wm); o.rotation_mode = 'QUATERNION'
    lift = lift + wm / 2 * math.sin(R(ang)) + .002            # the edge turning back must stay clear of the glass
    c0 = lp((x0 + x1) / 2, (y0 + y1) / 2)
    def key(f, u):
        o.location = M @ (c0 + Vector((0, 0, .0004 + lift * u)))
        o.rotation_quaternion = q0 @ Euler((R(-pitch * u), R(-ang * u), 0)).to_quaternion()
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    key(a, 0); key(a + settle, 1); key(b - 12, 1); key(b, 0)
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            fr = int(kp.co.x)
            if fr == a: kp.interpolation = 'CUBIC'; kp.easing = 'EASE_OUT'
            elif fr == b - 12: kp.interpolation = 'CUBIC'; kp.easing = 'EASE_IN'
            else: kp.interpolation = 'LINEAR'
    vis(o, a, b); return o

if FILM == 1:
    turn('cta', 48, 150, ang=18, lift=.020, pitch=6)
    for i, k in enumerate(('ben1', 'ben2', 'ben3', 'ben4')): turn(k, 224 + i * 8, 318, ang=26, lift=.012)
    for i, k in enumerate(('st1', 'st2', 'st3')): turn(k, 364 + i * 10, 436, ang=22, lift=.016)
else:
    for i, k in enumerate(('rv1', 'rv2', 'rv3')): turn(k, 30 + i * 10, 150, ang=24, lift=.016)
    for i, k in enumerate(('q1', 'q2', 'q3', 'q4', 'q5', 'q6')): turn(k, 214 + i * 6, 318, ang=10, lift=.010, pitch=8)
    turn('go', 414, 440, ang=12, lift=.016, settle=12)

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
V = Vector
CUTS = (171, 331, 441)
C = dpt(.5, .5)
ENDT = C + V((.24, .06, .02))
END_K = {441: (C + V((.02, -1.78, .24)), ENDT, C, 8.0, 40), 500: (C + V((-.02, -1.74, .23)), ENDT + V((-.01, 0, 0)), C, 8.0, 40)}
if FILM == 1:
    CTA = dpt(.50, .78); B0 = dpt(.22, .62); B1 = dpt(.78, .62); ST = dpt(.5, .69)
    CAMK = {
        1: (C + V((-.40, -1.30, .17)), C + V((.08, .02, .04)), C, 6.0, 40),
        90: (CTA + V((-.22, -.66, .07)), CTA + V((.04, 0, .02)), CTA, 5.0, 46),
        170: (CTA + V((-.11, -.50, .05)), CTA, CTA, 4.5, 50),
        171: (B0 + V((-.22, -.52, .05)), B0, B0, 7.0, 50), 330: (B1 + V((.08, -.55, .04)), B1, B1, 7.0, 50),
        331: (ST + V((.26, -.58, -.03)), ST + V((.02, 0, .0)), ST, 4.0, 52), 440: (ST + V((-.16, -.60, -.01)), ST, ST, 4.0, 52),
    }
else:
    RV = dpt(.5, .54); FQ = dpt(.50, .41); SH = dpt(.5, .5); GO = dpt(.755, .425)
    CAMK = {
        1: (RV + V((.30, -.62, .06)), RV, RV, 4.0, 50), 170: (RV + V((.08, -.56, .04)), RV, RV, 4.0, 50),
        171: (FQ + V((-.12, -.44, .0)), FQ, FQ, 5.6, 55), 330: (FQ + V((.04, -.40, .03)), FQ, FQ, 5.6, 55),
        331: (SH + V((-.30, -1.00, .10)), SH, SH, 5.6, 45), 400: (SH + V((-.16, -.94, .07)), SH, SH, 5.6, 45),
        440: (GO + V((-.12, -.46, .04)), GO, GO, 5.6, 50),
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

if os.environ.get('PLATE'):              # the page's plate: the display off -> plate.png + plate.json (the screen quad)
    from bpy_extras.object_utils import world_to_camera_view
    s.render.resolution_x, s.render.resolution_y = 1600, 900; s.render.resolution_percentage = 100
    for o in bpy.data.objects:
        if o.animation_data and o not in (cam, tgt, fo): o.hide_render = True
        if o.animation_data: o.animation_data_clear()
    cam.data.animation_data_clear()
    for o in bpy.data.objects:
        if o.parent and o.parent.hide_render: o.hide_render = True
    cam.location = C + V((-.22, -1.18, .10)); tgt.location = C + V((.05, 0, .0)); fo.location = C
    cam.data.lens = 46; cam.data.dof.aperture_fstop = 11
    off = bpy.data.materials.new('PlateOff'); off.use_nodes = True
    ob = off.node_tree.nodes['Principled BSDF']; ob.inputs['Base Color'].default_value = (0, 0, 0, 1); ob.inputs['Roughness'].default_value = .5
    bpy.data.objects[dp['screen']].data.materials[0] = off
    s.render.filepath = OUT + '/plate.png'; bpy.ops.render.render(write_still=True)
    bpy.context.view_layer.update(); rx, ry = s.render.resolution_x, s.render.resolution_y; q = []
    for px, py in ((0, 0), (TW, 0), (TW, TH), (0, TH)):
        c = world_to_camera_view(s, cam, panel.matrix_world @ lp(px, py)); q.append([round(c.x * rx, 2), round((1 - c.y) * ry, 2)])
    json.dump(dict(size=[rx, ry], quad=q, tex=[TW, TH], bar=META['bar']), open(OUT + '/plate.json', 'w')); print('plate', q)
    sys.exit(0)
if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('FRAMES'):
    for f in map(int, os.environ['FRAMES'].split(',')):
        s.frame_set(f); s.render.filepath = OUT + '/r_%04d' % f; bpy.ops.render.render(write_still=True)
elif os.environ.get('NO_RENDER') != '1': bpy.ops.render.render(animation=True)
