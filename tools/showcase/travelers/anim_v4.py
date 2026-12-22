"""Video 04 "Share a moment" (posting flow, App 16-35, ending in Patagonia). Usage:
  Blender -b -P anim_v4.py -- <ui_dir> <out_dir> [start end] [percent]
Preview: Eevee 800x540. FINAL=1 [SPP=48]: Cycles 1600x1080 (screen frames from ui_anim_v4.py at UIW=780).
25 fps, frames 1-550 (22.0 s), transparent background. Cycles on this Mac (Metal) faults when motion blur meets the
lifted 'Chosen' card, so final renders run frames 166-206 with NOMB=1 (slow motion there; no visible difference).
The rest of the description:: compose_v4.py adds the studio, contours and footage.

Motion language (deliberately unlike Video 02's edge-on whips and floating pins):
  tilt-up reveal (the phone rises from lying on its back), macro close-ups with shallow depth of field,
  thumbnails and the chosen photo lifting off the screen as real cards and settling back, a high "table" angle
  for the map, and the published post leaving the phone to become the landscape.
  S1   1-60  reveal: phone rises from flat to three-quarter, camera cranes down      (feed, App 1)
  S2  60-108 create: macro on the + button, tap, pull back for "Upload video?"       (App 16, 17)
  S3 108-206 select: phone swings left; Recents thumbnails lift in a wave, settle;
             the chosen photo lifts toward camera; Next                              (App 18)
  S4 206-290 compose: macro on the caption box while the caption is typed           (App 19-22)
  S5 290-404 locate: high table angle over the map; search, suggestion, zoom into
             Patagonia, pin, "Is this the correct location?"                          (App 22-31)
  S6 404-476 publish: loading, then the feed with "Your new video was posting."      (App 32, 34, 35)
  S7 476-550 payoff: the post lifts off and fills the frame (the composite turns it into
             Nahuel Huapi footage); the phone rises again over the landscape         (App 35)"""
import bpy, sys, os, math, json, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2
for m in (phone, phone2): importlib.reload(m)
from phone import reset_scene, key, card, area

argv = sys.argv[sys.argv.index('--') + 1:]
UI, OUT = argv[0], argv[1]
START = int(argv[2]) if len(argv) > 2 else 1
END = int(argv[3]) if len(argv) > 3 else 550
PCT = int(argv[4]) if len(argv) > 4 else 100
CUTS = UI.rstrip('/') + '_cuts'
FINAL = os.environ.get('FINAL') == '1'
R = math.radians

s = reset_scene(res=(1600, 1080) if FINAL else (800, 540), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.render.resolution_percentage = PCT; s.frame_start, s.frame_end = START, END
if FINAL:
    s.cycles.device = 'GPU'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    s.cycles.samples = int(os.environ.get('SPP', '48')); s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 4
    s.render.use_persistent_data = True
else:
    s.eevee.taa_render_samples = 24
s.render.use_motion_blur = os.environ.get('NOMB') != '1'; s.render.motion_blur_shutter = .4
s.render.filepath = OUT + '/r_'

# ---------- camera: position, tilt (down, degrees), focus and aperture all keyed ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam; cam.rotation_mode = 'XYZ'
CAM = {  # f: (x, y, z, tilt, fstop)
    1: (.020, -.40, .100, 14, 5.6), 48: (.025, -.40, .020, 3, 5.6), 60: (.030, -.38, .010, 1.5, 5),
    72: (.062, -.180, -.040, 0, 3.4), 82: (.062, -.175, -.040, 0, 5.6),            # macro on the + button
    92: (.045, -.220, -.014, 0, 5.6), 104: (.044, -.215, -.014, 0, 5.6),            # back for the alert
    124: (.000, -.400, .000, 0, 5), 160: (.004, -.370, .002, 0, 4.5), 190: (-.006, -.330, .012, 0, 4),
    198: (-.010, -.300, .020, 0, 3.5),                                               # towards Next
    216: (.012, -.170, .030, 0, 3.8), 236: (.012, -.160, .015, 0, 3.8), 278: (.010, -.152, .016, 0, 3.8),
    300: (-.012, -.360, .080, 12, 4.5), 330: (-.010, -.330, .075, 11, 4), 352: (-.009, -.320, .070, 10.5, 4),
    370: (-.008, -.300, .062, 10, 4),                                               # the table angle over the map
    390: (-.008, -.320, .010, 1, 4), 404: (-.008, -.310, .010, 1, 4),
    424: (.012, -.380, .000, 0, 5), 442: (.010, -.330, .020, 0, 4), 470: (.000, -.300, .016, 0, 4),
    480: (.000, -.340, -.005, 0, 4), 504: (.000, -.320, -.005, 0, 4),
    505: (.010, -.360, .000, 0, 6), 540: (.012, -.350, .000, 0, 6), 550: (.012, -.348, .000, 0, 6)}
for f, (x, y, z, tilt, fs) in CAM.items():
    key(cam, f, loc=(x, y, z), rot=(R(90 - tilt), 0, 0))
    cam.data.dof.focus_distance = max(.08, -y); cam.data.dof.aperture_fstop = fs
    cam.data.dof.keyframe_insert('focus_distance', frame=f); cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
for f, d in ((176, .33), (182, .29), (194, .27), (200, .30), (486, .16), (496, .07), (504, .06)):            # focus rides the post as it flies at the camera
    cam.data.dof.focus_distance = d; cam.data.dof.keyframe_insert('focus_distance', frame=f)

# ---------- phone ----------
ph = phone2.build_phone('Phone', screen=UI + '/ui_0001.png', sequence=(1, 550)); ph.rotation_mode = 'XYZ'
PH = {  # f: (x, z, rx, ry, rz)   rx: tilt back (negative = lying back), ry: yaw
    1: (.030, -.035, -74, -10, 0), 48: (.040, .000, -6, -18, 2), 60: (.040, .001, -5, -16, 1.8),
    72: (.040, .001, -4, -10, 1.2), 92: (.040, .001, -3, -6, .8), 104: (.040, .001, -3, -6, .8),
    124: (-.035, .000, -4, 20, -2), 160: (-.036, .000, -3.5, 18, -1.8), 196: (-.036, .001, -3, 16, -1.6),
    216: (.000, .000, -3, -6, .5), 278: (.000, .001, -2.5, -5, .4),
    300: (.035, -.005, -34, -12, 1), 330: (.035, -.004, -30, -10, 1), 370: (.035, -.003, -28, -9, .9),
    390: (.035, .000, -8, -8, .8), 404: (.035, .000, -7, -7, .7),
    424: (-.035, .000, -4, 14, -1.5), 442: (-.036, .001, -3, 10, -1), 470: (-.036, .001, -3, 8, -.8),
    480: (.000, .000, -2, 0, 0), 504: (.000, .000, -2, 0, 0),
    505: (.050, -.140, -70, -20, 0), 532: (.045, -.004, -6, -20, 2), 540: (.046, -.003, -5.5, -19, 1.9), 550: (.046, -.003, -5.3, -18.6, 1.9)}
for f, (x, z, rx, ry, rz) in PH.items():
    key(ph, f, loc=(x, 0, z), rot=(R(90 + rx), R(-rz), R(ry)))

# ---------- cards lifted off the screen (cut-outs from the same exports, timings from ui_anim_v4) ----------
K = .0642 / 780; ZT = phone2.P['d'] / 2
LIFTS = json.load(open(CUTS + '/lifts.json'))['lifts']
random.seed(4); cards = []
ONLY = os.environ.get('CARDS')                          # debug: comma list of card names to build
for name, (x0, y0, x1, y1), st, up, hold, down in LIFTS:
    if ONLY is not None and name not in ONLY.split(','): continue
    c = card(name, f'{CUTS}/{name}.png', (x1 - x0) * K, .0010); c.parent = ph; c.rotation_mode = 'XYZ'
    home = (((x0 + x1) / 2 - 390) * K, (844 - (y0 + y1) / 2) * K, ZT + .0006)
    if name.startswith('Thumb'):
        i = int(name[5:]); col, row = i % 4, i // 4                         # the grid levitates as one sheet
        top = (home[0] * 1.10, home[1] + .0015 * (1 - row), home[2] + .012 + .0025 * row)   # with gaps opening
        trot = (R(-12), R(4), 0); sc = 1.0
    elif name == 'Chosen':
        top = (home[0] - .010, home[1] - .002, home[2] + .045); trot = (R(-3), R(-16), R(1.5)); sc = 1.05
    else:                                                                         # the published post
        top = (home[0], home[1] + .004, home[2] + .24); trot = (0, 0, 0); sc = 1.05
    # hidden with keyed render visibility, never scale 0 (zero-size geometry faults Cycles on Metal)
    off, on = (1, st), ((504, 505) if name == 'Post' else (hold + down, hold + down + 1))
    def vis(f, show):
        for o in [c] + list(c.children_recursive):
            o.hide_render = o.hide_viewport = not show
            o.keyframe_insert('hide_render', frame=f); o.keyframe_insert('hide_viewport', frame=f)
    vis(1, False); vis(st, True); vis(on[1], False)
    for o in [c] + list(c.children_recursive):          # no motion blur across a visibility switch (Metal faults)
        try: o.cycles.use_motion_blur = False
        except Exception: pass
        try: o.visible_shadow = os.environ.get('CARD_SHADOW', '0') == '1'
        except Exception: pass
    key(c, st, loc=home, rot=(0, 0, 0), scale=(1, 1, 1))
    key(c, st + up, loc=top, rot=trot, scale=(sc,) * 3)
    if name == 'Post':
        key(c, 504, loc=top, rot=trot, scale=(sc,) * 3)
    else:
        key(c, hold, loc=top, rot=trot, scale=(sc,) * 3); key(c, hold + down, loc=home, rot=(0, 0, 0), scale=(1, 1, 1))
    cards.append(c)

def curves(o):
    ad = o.animation_data
    if not ad or not ad.action: return []
    try: return list(ad.action.fcurves)
    except Exception:
        return [fc for l in ad.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
CUT = {505}                                                   # the cut into the landscape: hold, then jump
for o in [cam, cam.data, ph] + cards:
    for fc in curves(o):
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'; kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
            if int(kp.co.x) + 1 in CUT: kp.interpolation = 'CONSTANT'
for fc in curves(ph):                                         # the two tilt-up reveals: strong ease-out
    for kp in fc.keyframe_points:
        if int(kp.co.x) in (1, 505): kp.interpolation = 'EXPO'; kp.easing = 'EASE_OUT'

# ---------- light: cool product studio, no orange rim ----------
phone2.studio(subject=(0, 0, 0), warm=0)
area('RimCool', (.24, .32, .16), (0, 0, 0), .3, 2.2, (.62, .78, 1))
phone2.studio_hdri(.7, 0.0)
# exact focus where it matters: measured every frame along the camera axis to the screen centre / the flying post
from mathutils import Vector
for a, b, tgt in ((72, 124, None), (478, 504, 'Post')):
    for f in range(a, b + 1):
        s.frame_set(f)
        o = bpy.data.objects[tgt] if tgt else None
        p = o.matrix_world.translation if o else ph.matrix_world @ Vector((0, 0, ZT))
        fwd = cam.matrix_world.to_quaternion() @ Vector((0, 0, -1))
        cam.data.dof.focus_distance = max(.03, (p - cam.matrix_world.translation).dot(fwd))
        cam.data.dof.keyframe_insert('focus_distance', frame=f)
if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=OUT + '/anim_v4.blend')
bpy.ops.render.render(animation=True)
