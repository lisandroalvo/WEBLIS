"""Version 3 style frames (approval stills, 1600x1080, Cycles 64 spp). Usage:
  Blender -b -P style_v3.py -- <A|B|C> <screens_dir> <out.png>
A  premium studio: feed on the phone, the stories row and Kevin J.'s post lifted off the screen (slot left behind)
B  destination: Miami map with its places (App 14); the pin that opens Morningside Park rises out of the map in 3D
C  dimensional graphics: the place page (App 15), its post lifted, 3D Travelers pins and the app-icon globe
screens_dir holds the exports plus the prepared slot screens (see style_prep in the production doc)."""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, graphics3d
for m in (phone, phone2, graphics3d): importlib.reload(m)
from phone import reset_scene, card

V, SD, OUT = sys.argv[sys.argv.index('--') + 1:][:3]
s = reset_scene(res=(1600, 1080), engine='CYCLES', fps=25)
s.cycles.device = 'GPU'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = True
s.cycles.samples = 64; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.render.filter_size = 1.2
s.render.filepath = OUT
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50; cam.data.clip_start = .005
s.camera = cam; cam.rotation_euler = (math.radians(90), 0, 0)

K = .0642 / 780                     # metres per export pixel on the display
ZT = phone2.P['d'] / 2
def lift(ph, name, path, box, dz, dx=0, dy=0):
    """Cut-out `box` (export px) floats dz above the display, exactly over where it came from (+ dx, dy offset)."""
    x0, y0, x1, y1 = box; c = card(name, path, (x1 - x0) * K, .0011)
    c.parent = ph; c.location = (((x0 + x1) / 2 - 390) * K + dx, (844 - (y0 + y1) / 2) * K + dy, ZT + dz); return c
def pose(ph, x, z, rx, ry, rz):
    ph.location = (x, 0, z); ph.rotation_euler = (math.radians(90 + rx), math.radians(-rz), math.radians(ry))

C = '/Users/lisandroalvo/Desktop/WEBLIS/assets/showcase/travelers/c/'
if V == 'A':
    ph = phone2.build_phone('Phone', screen=SD + '/slotA.png'); pose(ph, .045, -.004, -4, -26, 3)
    lift(ph, 'Stories', C + 'cut-stories.webp', (24, 222, 780, 520), .018, .010, .004)
    lift(ph, 'Post', C + 'cut-post.webp', (36, 558, 776, 1540), .038, .024, -.004)
    cam.location = (.035, -.36, 0); phone2.studio(subject=(.045, 0, 0), warm=.9)
elif V == 'B':
    ph = phone2.build_phone('Phone', screen=SD + '/slotB.png'); pose(ph, -.052, -.002, -6, 20, -2.5)
    p = graphics3d.pin_icon('GoPin', .024); p.parent = ph
    p.rotation_euler = (0, 0, 0); p.location = ((611 - 390) * K, (844 - 866) * K, ZT + .030)   # its tip over the spot it rose from
    cam.location = (-.03, -.36, 0); phone2.studio(subject=(-.04, 0, 0), warm=.5)
else:
    ph = phone2.build_phone('Phone', screen=SD + '/slotC.png'); pose(ph, -.035, -.002, -4, 22, -2.5)
    lift(ph, 'PlacePost', C + 'cut-placepost.webp', (24, 418, 600, 1440), .032, -.016, -.002)
    for n, size, loc in (('PinA', .022, (.050, -.03, .040)), ('PinB', .016, (.078, .03, -.050)), ('PinC', .012, (-.100, -.05, .055))):
        o = graphics3d.pin_icon(n, size); o.location = loc; o.rotation_euler.z = math.radians(-18 if n != 'PinC' else 20)
    g = graphics3d.app_globe('Globe', .016); g.location = (.035, .01, -.058); g.rotation_euler = (0, 0, math.radians(-20))
    cam.location = (-.01, -.38, 0); phone2.studio(subject=(-.03, 0, 0), warm=.9)
phone2.studio_hdri(.75, 0.0)
bpy.ops.render.render(write_still=True)
