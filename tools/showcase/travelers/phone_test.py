"""Close-up material tests: phone v1 vs v2 in the same pose and light.
Blender -b -P phone_test.py -- <out_dir> <v1|v2> <wide|close> [samples]"""
import bpy, sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'blender'))
a = sys.argv[sys.argv.index('--') + 1:]; out, ver, shot = a[0], a[1], a[2]; spp = int(a[3]) if len(a) > 3 else 64
import phone, phone2
s = phone.reset_scene(res=(1200, 1500) if shot == 'wide' else (1200, 900), engine='CYCLES')
s.cycles.device = 'GPU'; s.cycles.samples = spp; s.cycles.use_denoising = True
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = True
scr = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', 'assets', 'recovered', 'App 1.png'))
if ver == 'v2':
    ph = phone2.build_phone('Phone', scr); phone2.studio(warm=6)
else:
    ph = phone.build_phone('Phone', scr)
    phone.area('Key', (-.35, -.45, .42), (0, 0, 0), .55, 55); phone.area('Fill', (.4, -.35, -.2), (0, 0, 0), .5, 3)
ph.rotation_euler = (math.radians(90 - 6), math.radians(4), math.radians(-24))
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); s.collection.objects.link(cam); s.camera = cam
cam.data.sensor_fit = 'HORIZONTAL'; cam.data.sensor_width = 36
if shot == 'wide':
    cam.data.lens = 85; cam.location = (0, -.40, 0); cam.rotation_euler = (math.radians(90), 0, 0)
else:   # top corner, frame, bevel and buttons
    cam.data.lens = 100; cam.location = (-.028, -.16, .062); cam.rotation_euler = (math.radians(90), 0, 0)
    cam.data.dof.use_dof = True; cam.data.dof.focus_distance = .17; cam.data.dof.aperture_fstop = 16
s.render.filepath = os.path.join(out, f'{ver}-{shot}.png'); bpy.ops.render.render(write_still=True)
