"""BankShift style frames (Cycles stills). Usage:
  Blender -b -P still_b.py -- <assets/bankshift> <ui_dir> <out.png> <1|2|3> [spp] [res%]
 1 "Institution to account": the phone lies on the grey sweep; the expanded BankShift card has lifted out of the
   accounts screen as four machined strips (header + three accounts), stepped in height, crossed by the slot light.
 2 "The transfer in context": the phone floats upright at three-quarters; the two account cards and the arrow
   control stand out of the transfer screen above the keypad.
 3 "Physical to digital": from above, the sample cheque on the sweep; the phone hovers over it on the deposit screen."""
import bpy, sys, os, math, json
from mathutils import Vector, Euler, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, bankset
for m in (phone, phone2, bankset): importlib.reload(m)
from phone import reset_scene
from phone2 import build_phone, P, use_dims
from bankset import build_set, slab, cheque, ANDROID

argv = sys.argv[sys.argv.index('--') + 1:]
A, UI, OUT, SF = argv[0], argv[1], argv[2], int(argv[3])
SPP = int(argv[4]) if len(argv) > 4 else 64; PCT = int(argv[5]) if len(argv) > 5 else 100
L = os.path.join(UI, 'layers'); META = json.load(open(os.path.join(L, 'meta.json')))
R = math.radians
s = reset_scene(res=(1600, 1080), engine='CYCLES'); s.render.resolution_percentage = PCT
s.render.film_transparent = False; s.render.image_settings.color_mode = 'RGB'
s.view_settings.view_transform = 'Standard'
s.cycles.device = 'GPU'; pr = bpy.context.preferences.addons['cycles'].preferences
pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = True
s.cycles.samples = SPP; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
s.cycles.denoising_use_gpu = False   # OIDN on the Metal GPU leaves a hard horizontal seam at full size; CPU OIDN is clean
s.render.filepath = OUT
use_dims(ANDROID)
SW, SH = 1080, 2400

def screen_local(px, py, z):
    return Vector(((px / SW - .5) * P['sw'], (.5 - py / SH) * P['sh'], P['d'] / 2 + z))
def place(o, ph, box, z, extra=Quaternion()):
    """Put a slab built from a screen cut-out over the spot it came from, `z` above the glass."""
    x0, y0, x1, y1 = box; o.rotation_mode = 'QUATERNION'
    o.location = ph.matrix_world @ screen_local((x0 + x1) / 2, (y0 + y1) / 2, z)
    o.rotation_quaternion = ph.matrix_world.to_quaternion() @ extra
def width(box): return (box[2] - box[0]) / SW * P['sw']

cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.clip_start = .005; s.camera = cam
cam.data.dof.use_dof = True
def look(p, t, lens, fstop, focus=None):
    cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens; cam.data.dof.aperture_fstop = fstop
    cam.data.dof.focus_distance = ((Vector(focus or t)) - Vector(p)).length
    bpy.context.view_layer.update()

if SF == 1:
    sun = build_set(sun_elev=34, sun_azim=-128, slot=.014, slot_roll=-58)
    ph = build_phone('Phone', screen=os.path.join(L, 'accounts-lifted.png'), metal=(.035, .035, .038, 1), rough=.3)
    ph.location = (0, 0, P['d'] / 2 + .0002); ph.rotation_euler = (0, 0, R(-9)); bpy.context.view_layer.update()
    for i, b in enumerate(META['strips']):
        o = slab('Strip%d' % i, os.path.join(L, 'acc_strip%d.png' % i), width(b), radius_px=42)
        place(o, ph, b, .052 - .011 * i + .006)
    c = ph.matrix_world @ screen_local(540, 900, .03)
    look(c + Vector((-.155, -.235, .20)), c + Vector((0, -.006, -.012)), 60, 4.5, c)
elif SF == 2:
    sun = build_set(sun_elev=28, sun_azim=-150, slot=.014, slot_roll=55)
    ph = build_phone('Phone', screen=os.path.join(L, 'transfer-lifted.png'), metal=(.035, .035, .038, 1), rough=.3)
    ph.rotation_mode = 'XYZ'; ph.location = (0, 0, .105); ph.rotation_euler = (R(78), 0, R(-24))
    bpy.context.view_layer.update()
    for k in ('tr_src', 'tr_dst'):
        b = META['boxes'][k][1]; o = slab(k, os.path.join(L, k + '.png'), width(b), radius_px=42); place(o, ph, b, .016)
    cx, cy, r = META['coin']; o = slab('Coin', os.path.join(L, 'coin.png'), width((0, 0, 2 * r, 0)), radius_px=r, thickness=.004)
    place(o, ph, (cx - r, cy - r, cx + r, cy + r), .024)
    c = ph.matrix_world @ screen_local(540, 1000, .01)
    look(c + Vector((.135, -.34, .04)), c + Vector((-.012, 0, -.02)), 58, 11.0, ph.matrix_world @ screen_local(540, 700, .016))
elif SF == 4:   # gallery plate: the phone floating upright, screen black; its corners go to plate.json
    s.render.resolution_x, s.render.resolution_y = 1400, 1600
    sun = build_set(sun_elev=30, sun_azim=-140, slot=.016, slot_roll=40)
    ph = build_phone('Phone', display='black', metal=(.035, .035, .038, 1), rough=.3)
    ph.rotation_mode = 'XYZ'; ph.location = (0, 0, .105); ph.rotation_euler = (R(80), 0, R(-16)); bpy.context.view_layer.update()
    c = ph.matrix_world @ screen_local(540, 1200, 0)
    look(c + Vector((.085, -.40, .03)), c + Vector((-.004, 0, -.004)), 60, 11.0, c)
else:
    sun = build_set(sun_elev=40, sun_azim=-140, slot=.016, slot_roll=0)
    ch = cheque('Cheque', os.path.join(L, 'cheque.png')); ch.location = (-.035, .02, 0); ch.rotation_euler = (0, 0, R(8))
    ph = build_phone('Phone', screen=os.path.join(L, 'deposit-entry.png'), metal=(.035, .035, .038, 1), rough=.3)
    ph.location = (.05, -.01, .075); ph.rotation_euler = (R(-6), R(5), R(-14))
    bpy.context.view_layer.update()
    look((.006, -.012, .52), (.006, .004, 0), 52, 6.0, (.04, 0, .07))
for pre in filter(None, os.environ.get('HIDE', '').split(',')):     # debugging: HIDE=Phone,Slot ...
    for o in bpy.data.objects:
        if o.name.startswith(pre): o.hide_render = True
if os.environ.get('NODOF'): cam.data.dof.use_dof = False
if os.environ.get('NODN'): s.cycles.use_denoising = False
bpy.ops.render.render(write_still=True)
if SF == 4:
    from bpy_extras.object_utils import world_to_camera_view
    W_, H_ = s.render.resolution_x, s.render.resolution_y; q = []
    for px, py in ((0, 0), (SW, 0), (SW, SH), (0, SH)):           # screen corners, clockwise from top-left
        v = world_to_camera_view(s, cam, ph.matrix_world @ screen_local(px, py, 0)); q.append([round(v.x * W_, 2), round((1 - v.y) * H_, 2)])
    json.dump({'size': [W_, H_], 'phone': {'screen': [SW, SH], 'quad': q}}, open(os.path.splitext(OUT)[0] + '.json', 'w'), indent=1)
    print('quad', q)
print('still', SF, OUT)
