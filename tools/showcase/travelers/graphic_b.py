"""Travelers premium still, Version B (Cycles). Usage:
  Blender -b -P graphic_b.py -- <out.png> [percent] [samples]
Composition: the feed on a titanium phone in a dark studio lit by a low Travelers-orange glow; the stories
row, a place card, a traveller's post float off the screen as real cards; three map pins."""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone; importlib.reload(phone)
from phone import build_phone, reset_scene, area, card, pin, mat

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]; PCT = int(argv[1]) if len(argv) > 1 else 100; SPP = int(argv[2]) if len(argv) > 2 else 256
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/../../..'; A = ROOT + '/assets/showcase/travelers/'

s = reset_scene(res=(3640, 2048), engine='CYCLES')
s.render.resolution_percentage = PCT; s.render.film_transparent = False
s.cycles.samples = SPP; s.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    s.cycles.device = 'GPU'
except Exception as e: print('GPU setup', e)
s.view_settings.view_transform = 'Standard'
s.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0, 0, 0, 1)

cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.lens = 85; cam.data.sensor_width = 36; s.camera = cam
cam.location = (-.006, -.70, .012); cam.rotation_euler = (math.radians(89), 0, 0)
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = .69; cam.data.dof.aperture_fstop = 11

ph = build_phone('Phone', screen=ROOT + '/assets/recovered/App 1.png')
ph.location = (.040, 0, -.004)
ph.rotation_euler = (math.radians(90 - 5), math.radians(4), math.radians(24))   # tilt back, roll, turn to show the left edge

# floating cards, in the phone's own screen space (x right, y up, z out of the glass)
def float_card(name, file, w, x, y, z, ry=0, rx=0, rz=0):
    c = card(name, A + file, w); c.parent = ph
    c.location = (x, y, z); c.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
    return c
float_card('Stories', 'ui-stories.webp', .061, -.050, .046, .026, ry=-8, rz=1.5)
float_card('Place', 'ui-place.webp', .060, .024, -.004, .034, ry=-4, rz=-1)
float_card('Post', 'ui-post.webp', .041, -.074, -.020, .006, ry=-14, rz=2)
# (search card left out: at this angle it read as a white blur)

for i, (loc, sz, rz) in enumerate((((.094, -.03, .050), .015, -18), ((-.104, .04, .034), .011, 22), ((.086, -.05, -.054), .009, -30))):
    p = pin(f'Pin{i}', sz); p.location = loc; p.rotation_euler = (math.radians(6), 0, math.radians(rz))

# backdrop: self-lit, near-black with a warm Travelers-orange glow low behind the phone (not affected by the studio lights)
bpy.ops.mesh.primitive_plane_add(size=3.2); bd = bpy.context.active_object; bd.name = 'Backdrop'
bd.rotation_euler = (math.radians(90), 0, 0); bd.location = (0, .55, 0)
bm = bpy.data.materials.new('Glow'); bm.use_nodes = True; nt = bm.node_tree
for n in list(nt.nodes): nt.nodes.remove(n)
o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission')
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'
cr = nt.nodes.new('ShaderNodeValToRGB')
GS = (2.6, 3.8, 1); GC = (.10, -.17)
mp.inputs['Scale'].default_value = GS; mp.inputs['Location'].default_value = (-GC[0] * GS[0], -GC[1] * GS[1], 0)
els = cr.color_ramp.elements
els[0].position = 0; els[0].color = (.006, .005, .004, 1)
els[1].position = 1; els[1].color = (.95, .46, .06, 1)
for pos, col in ((.32, (.035, .014, .003, 1)), (.72, (.36, .12, .012, 1))):
    m = els.new(pos); m.color = col
nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], gr.inputs['Vector'])
nt.links.new(gr.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], e.inputs['Color']); nt.links.new(e.outputs[0], o.inputs['Surface'])
bd.data.materials.append(bm)
area('Key', (-.55, -.55, .55), (0, 0, 0), .5, 22, (1, .94, .86))
area('Rim', (.45, .35, .10), (0, 0, 0), .3, 70, (1, .55, .08))
area('Under', (.05, .1, -.45), (0, 0, 0), .4, 10, (1, .5, .07))
area('Fill', (.45, -.6, -.15), (0, 0, 0), .6, 5, (.7, .82, 1))
area('Strip', (-.25, -.65, .35), (0, 0, 0), .9, 9, (1, 1, 1), size_y=.05)

s.render.filepath = OUT
bpy.ops.wm.save_as_mainfile(filepath=os.path.splitext(OUT)[0] + '.blend')
bpy.ops.render.render(write_still=True)
