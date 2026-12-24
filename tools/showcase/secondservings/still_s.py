"""Second Servings style frames. Usage:
  Blender -b -P still_s.py -- <assets/second-servings> <ui_dir> <out.png> <frame-name> [W H]
frame-name: serve | camera | listed | plate (the page's phone plate; also writes <out>.json with the screen quad). Cycles when FINAL=1 (SPP), else Eevee."""
import bpy, sys, os, math, json
from mathutils import Vector
V3 = Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, phone, phone2, bankset, servingset
for m in (phone, phone2, bankset, servingset): importlib.reload(m)
from phone import reset_scene
from phone2 import build_phone, P
from servingset import build_set, diecut, coin

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, UI, OUT, NAME = argv[:4]; RW, RH = (int(argv[4]), int(argv[5])) if len(argv) > 5 else (1600, 1080)
FINAL = os.environ.get('FINAL') == '1'; R = math.radians
L = os.path.join(UI, 'layers'); META = json.load(open(os.path.join(L, 'meta.json')))['boxes']
s = reset_scene(res=(RW, RH), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.render.film_transparent = False; s.render.image_settings.color_mode = 'RGB'; s.view_settings.view_transform = 'Standard'
if FINAL:
    s.cycles.device = 'GPU'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = True
    s.cycles.samples = int(os.environ.get('SPP', '96')); s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.transparent_max_bounces = 16
else:
    s.eevee.taa_render_samples = 32
    try: s.eevee.use_shadows = True; s.eevee.use_raytracing = True
    except Exception: pass
SW, SH = 1179, 2556
tmp = os.path.join(UI, 'still_screens')      # written by stills_prep.py (Blender's Python has no PIL)
def screen(n, lifted=()):
    return os.path.join(tmp, n + ('-' + '-'.join(lifted) if lifted else '') + '.png')
def local(px, py, z): return Vector(((px / SW - .5) * P['sw'], (.5 - py / SH) * P['sh'], P['d'] / 2 + z))
def width(b): return (b[2] - b[0]) / SW * P['sw']
def lift(ph, k, z, tilt=(0, 0, 0), kind='die'):
    b = META[k][1]; cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    o = coin(k, os.path.join(L, k + '.png'), width(b)) if kind == 'coin' else diecut(k, os.path.join(L, k + '.png'), width(b))
    bpy.context.view_layer.update()
    o.matrix_world = ph.matrix_world.copy(); o.location = ph.matrix_world @ local(cx, cy, .0003 + z)
    o.rotation_mode = 'XYZ'; o.rotation_euler = (ph.matrix_world.to_euler().x + R(tilt[0]), ph.matrix_world.to_euler().y + R(tilt[1]), ph.matrix_world.to_euler().z + R(tilt[2]))
    return o
ped = build_set()
TOP = ped['top']
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam); s.camera = cam
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.dof.use_dof = True
def look(pos, tgt, lens, fs):
    cam.location = pos; cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens; cam.data.dof.aperture_fstop = fs; cam.data.dof.focus_distance = (Vector(tgt) - Vector(pos)).length

if NAME == 'serve':      # the dashboard served on the pedestal; the share card and both lists lifted out
    ph = build_phone('Phone', screen=screen('home-6', ('share', 'pick', 'prod')), metal=(.80, .80, .82, 1), rough=.25)
    ph.location = (0, 0, TOP + P['d'] / 2 + .0002); ph.rotation_euler = (0, 0, R(-14)); bpy.context.view_layer.update()
    lift(ph, 'share', .012, (2, -3, 0)); lift(ph, 'pick', .030, (-4, 5, 0)); lift(ph, 'prod', .020, (4, -3, 0))
    c = ph.location + Vector((0, -.01, .0)); look(c + Vector((-.15, -.25, .20)), c + Vector((.012, .008, .012)), 50, 5.6)
elif NAME == 'camera':   # the phone upright over the pedestal; upload, camera and the bulb come forward
    ph = build_phone('Phone', screen=screen('home-13', ('bulb', 'upload', 'camera')), metal=(.80, .80, .82, 1), rough=.25)
    ph.location = (0, 0, TOP + .095); ph.rotation_euler = (R(82), 0, R(18)); bpy.context.view_layer.update()
    lift(ph, 'bulb', .020, (0, 6, 0)); lift(ph, 'upload', .030, (4, -8, -4)); lift(ph, 'camera', .022, (-4, 8, 5))
    c = ph.location; look(c + Vector((-.13, -.42, .05)), c + Vector((.012, 0, -.006)), 52, 8.0)
elif NAME == 'listed':   # Food listed: the check coin stands up out of the coral screen
    ph = build_phone('Phone', screen=screen('home-26', ('check',)), metal=(.80, .80, .82, 1), rough=.25)
    ph.location = (0, 0, TOP + P['d'] / 2 + .0002); ph.rotation_euler = (0, 0, R(8)); bpy.context.view_layer.update()
    o = lift(ph, 'check', .024, (58, 0, 0), kind='coin')
    c = ph.location; look(c + Vector((.09, -.25, .15)), c + Vector((0, .016, .018)), 52, 6.3)
elif NAME == 'plate':    # the gallery plate: upright phone over the pedestal, three-quarter view; the page maps screens on
    ph = build_phone('Phone', screen=screen('home-26', ('check',)), metal=(.80, .80, .82, 1), rough=.25)
    ph.location = (0, 0, TOP + .088); ph.rotation_euler = (R(80), 0, R(-16)); bpy.context.view_layer.update()
    c = ph.location; look(c + V3((.085, -.45, .085)), c + V3((0, 0, -.02)), 50, 8.0)
    from bpy_extras.object_utils import world_to_camera_view
    bpy.context.view_layer.update(); zt = P['d'] / 2 + .00002; q = []
    for lx, ly in ((-1, 1), (1, 1), (1, -1), (-1, -1)):
        wpt = ph.matrix_world @ V3((lx * P['sw'] / 2, ly * P['sh'] / 2, zt)); v = world_to_camera_view(s, cam, wpt)
        q.append([round(v.x * RW, 2), round((1 - v.y) * RH, 2)])
    json.dump({'size': [RW, RH], 'phone': {'quad': q}, 'screen_px': [1179, 2556], 'radius_px': round(P['sr'] / P['sw'] * 1179)}, open(OUT.rsplit('.', 1)[0] + '.json', 'w'))
s.render.filepath = OUT; bpy.ops.render.render(write_still=True)
