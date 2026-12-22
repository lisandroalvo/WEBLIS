"""Mediary interactive slide plate: the laptop and phone on the daylight table, rendered with see-through screens.
  Blender -b -P still_devices.py -- <out_dir> [W H SPP]
Writes <out>/plate.png (RGBA: everything opaque except the two displays) and <out>/plate.json with each display's
corners in image pixels (tl, tr, br, bl in the screen image's own orientation), so the page can map live screens
into the holes with a CSS matrix3d (perspective-correct) beneath the plate."""
import bpy, sys, os, math, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
from phone import reset_scene, mat, area
from phone2 import build_phone, card_light, P
from laptop import build_laptop, L

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]; W = int(argv[1]) if len(argv) > 1 else 2000; H = int(argv[2]) if len(argv) > 2 else 1400
SPP = int(argv[3]) if len(argv) > 3 else 96
R = math.radians
s = reset_scene(res=(W, H), engine='CYCLES', fps=25)
s.cycles.device = 'GPU'; prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'; prefs.get_devices()
for d in prefs.devices: d.use = True
s.cycles.samples = SPP; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'
wt = s.world.node_tree; w = wt.nodes['Background']; w.inputs['Color'].default_value = (.78, .86, .92, 1); w.inputs['Strength'].default_value = .32
bpy.ops.mesh.primitive_plane_add(size=60); t = bpy.context.active_object
t.data.materials.append(mat('TableM', **{'Base Color': (.62, .66, .68, 1), 'Roughness': .62, 'Coat Weight': .15, 'Coat Roughness': .25}))
sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); bpy.context.collection.objects.link(sun)
sun.data.energy = 4.6; sun.data.angle = R(1.6); sun.data.color = (1, .965, .91)
SD = Vector((-.55, .62, -.56)).normalized(); sun.rotation_euler = (-SD).to_track_quat('Z', 'Y').to_euler()
import bmesh
bm = bmesh.new()
def rect(x0, y0, x1, y1):
    bm.faces.new([bm.verts.new((x, y, 0)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))])
S, ww, hh, mu = 4, 1.3, 1.1, .045
rect(-S, -S, S, -hh / 2); rect(-S, hh / 2, S, S); rect(-S, -hh / 2, -ww / 2, hh / 2); rect(ww / 2, -hh / 2, S, hh / 2)
rect(-mu / 2, -hh / 2, mu / 2, hh / 2); rect(-ww / 2, -mu / 2, -mu / 2, mu / 2); rect(mu / 2, -mu / 2, ww / 2, mu / 2)
me = bpy.data.meshes.new('Win'); bm.to_mesh(me); win = bpy.data.objects.new('Win', me); bpy.context.collection.objects.link(win)
win.visible_camera = win.visible_glossy = win.visible_diffuse = False; win.rotation_mode = 'QUATERNION'
win.rotation_quaternion = SD.to_track_quat('Z', 'Y')
win.location = Vector((.05, .02, 0)) - SD * 1.6 + SD.cross(Vector((0, 0, 1))).normalized() * .30
card_light('SweepL', (-.5, -.55, .55), (0, 0, .05), .8, .5, 1.4); card_light('Top', (.1, -.1, .9), (0, 0, 0), .8, .25, 2.2)
card_light('Strip', (.6, -.1, .2), (0, 0, .05), .05, .7, 8)
area('Fill', (-.6, -.8, .7), (0, 0, .05), 1.2, 12, (.92, .95, 1)).visible_glossy = False

def holdout(o):
    m = bpy.data.materials.new('Hold'); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    nt.links.new(nt.nodes.new('ShaderNodeHoldout').outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    o.data.materials.clear(); o.data.materials.append(m)
lap = build_laptop('Laptop'); lap.location = (-.075, .10, 0); lap.rotation_euler = (0, 0, R(8))
ph = build_phone('Phone', display='holdout', metal=(.80, .80, .82, 1), rough=.24)
ph.location = (.205, -.085, P['d'] / 2 + .0001); ph.rotation_euler = (0, 0, R(-10))
holdout(bpy.data.objects[lap['screen']])

cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam); s.camera = cam
cam.data.lens = 50; cam.data.sensor_fit = 'HORIZONTAL'; cam.data.sensor_width = 36
cam.location = (.07, -.74, .50); tgt = Vector((.05, .03, .065))
cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = (tgt - cam.location).length; cam.data.dof.aperture_fstop = 8
bpy.context.view_layer.update()

def px(p):
    v = world_to_camera_view(s, cam, p); return [round(v.x * W, 2), round((1 - v.y) * H, 2)]
lid = bpy.data.objects[lap['lid']]
def lcorner(u, v): return lid.matrix_world @ Vector(((u - .5) * L['sw'], L['bot'] + (1 - v) * L['sh'], .0003))
def pcorner(u, v): return ph.matrix_world @ Vector(((u - .5) * P['sw'], (.5 - v) * P['sh'], P['d'] / 2 + .00002))
info = {'size': [W, H],
        'laptop': {'aspect': '16:9', 'quad': [px(lcorner(u, v)) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]},
        'phone': {'aspect': '%g:%g' % (P['sw'], P['sh']), 'quad': [px(pcorner(u, v)) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]}}
os.makedirs(OUT, exist_ok=True); json.dump(info, open(os.path.join(OUT, 'plate.json'), 'w'), indent=1)
s.render.filepath = os.path.join(OUT, 'plate.png'); s.render.image_settings.color_mode = 'RGBA'
bpy.ops.render.render(write_still=True); print('plate', info)
