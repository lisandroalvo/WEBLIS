"""Slide 02 (Version C) phone passes for the interactive web stage.
Renders the phone with a transparent display (body), the display's glass reflections on black (refl),
and writes the exact camera + screen-plane pose as JSON so the page can place the live interface
on the display with a true CSS 3D transform (same focal length, same plane).
Blender -b -P slide_render.py -- <out_dir> [scale] [samples]"""
import bpy, sys, os, math, json
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
a = sys.argv[sys.argv.index('--') + 1:]; out = a[0]; scale = float(a[1]) if len(a) > 1 else 2; spp = int(a[2]) if len(a) > 2 else 128
import phone, phone2
STAGE = (1000, 1200)                       # CSS px of the stage
POSE = dict(rx=-7, ry=-19, rz=5)           # tilt back, turn, roll (degrees)
s = phone.reset_scene(res=(int(STAGE[0] * scale), int(STAGE[1] * scale)), engine='CYCLES')
s.cycles.device = 'GPU'; s.cycles.samples = spp; s.cycles.use_denoising = True
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = True
s.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0, 0, 0, 1)
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); s.collection.objects.link(cam); s.camera = cam
cam.data.sensor_fit = 'HORIZONTAL'; cam.data.sensor_width = 36; cam.data.lens = 70
cam.location = (0, -.265, 0); cam.rotation_euler = (math.radians(90), 0, 0)
phone2.studio(warm=1.5)
HDRI = float(os.environ.get('HDRI', '.6')); ROT = float(os.environ.get('HROT', '0'))
if HDRI: phone2.studio_hdri(HDRI, math.radians(ROT))

def build(display):
    for o in list(bpy.data.objects):
        if o.name.startswith('Phone'): bpy.data.objects.remove(o, do_unlink=True)
    ph = phone2.build_phone('Phone', None, display=display)
    ph.location = (.004, 0, 0)
    ph.rotation_euler = (math.radians(90 + POSE['rx']), math.radians(POSE['rz']), math.radians(POSE['ry']))
    return ph

for name, disp in (('body', 'holdout'), ('full', 'black')):
    ph = build(disp)
    s.render.filepath = os.path.join(out, name + '.png'); bpy.ops.render.render(write_still=True)

# pose of the display plane in camera space -> CSS matrix3d (see slide02.js for the derivation)
bpy.context.view_layer.update()
scr = bpy.data.objects[ph['screen']]
M = cam.matrix_world.inverted() @ scr.matrix_world
P = phone2.P; k = 390 / P['sw']                       # CSS px per metre: the 390-px-wide interface = the display width
f_px = cam.data.lens / cam.data.sensor_width * STAGE[0]
def conv(v): return [v[0], -v[1], v[2]]               # camera space (y up, -z forward) -> CSS (y down, z to viewer)
ex, ey, ez = M.col[0].xyz.normalized(), M.col[1].xyz.normalized(), M.col[2].xyz.normalized()
t = M.col[3].xyz
cx, cy, cz = conv(ex), conv(-ey), conv(ez)
T = [k * t[0], -k * t[1], f_px + k * t[2]]
json.dump(dict(stage=STAGE, perspective=f_px, ui=[390, 844],
               matrix=[*cx, 0, *cy, 0, *cz, 0, *T, 1], pose=POSE, lens=cam.data.lens), open(os.path.join(out, 'pose.json'), 'w'), indent=1)
print('pose written', f_px)
