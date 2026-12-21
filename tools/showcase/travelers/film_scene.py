"""Travelers film, Blender pass. Usage:
  Blender -b -P film_scene.py -- <ui_dir> <out_dir> <pass: phone|earth> [start end] [percent]
phone: the phone alone on a transparent background, frames 91-480.
earth: the portfolio Earth on black, frames 91-215, phone hidden.
The camera and Earth are shared so both passes line up."""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone; importlib.reload(phone)
from phone import build_phone, reset_scene, area, key

argv = sys.argv[sys.argv.index('--') + 1:]
UI, OUT, PASS = argv[0], argv[1], argv[2]
START = int(argv[3]) if len(argv) > 3 else (91 if PASS == 'phone' else 91)
END = int(argv[4]) if len(argv) > 4 else (480 if PASS == 'phone' else 215)
PCT = int(argv[5]) if len(argv) > 5 else 100
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/../../..'

s = reset_scene()
s.render.resolution_percentage = PCT
s.frame_start, s.frame_end = START, END
ee = s.eevee
ee.taa_render_samples = 32
try:
    ee.use_raytracing = True; ee.ray_tracing_options.resolution_scale = '1'
except Exception: pass
s.render.filter_size = 1.2

# ---- camera (vertical 24 mm sensor, 50 mm lens: about 27 deg) ----
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50
cam.data.clip_start = .01; cam.data.clip_end = 100
s.camera = cam
cam.rotation_euler = (math.radians(90), 0, 0)   # looks along +Y
def camk(f, x, y, z): key(cam, f, loc=(x, y, z))
camk(91, .0, -.50, .0); camk(200, .0, -.40, .0)        # push-in over the Earth
camk(210, .0, -.36, .0); camk(330, .0, -.345, .0)
camk(440, .0, -.335, .0); camk(480, .0, -.37, .0)        # gentle pull-back to the end card

# ---- phone ----
ph = build_phone('Phone', screen=UI + '/ui_0001.png', sequence=(91, 390))
ph.rotation_mode = 'XYZ'
def pk(f, x, z, rx, ry, rz):
    # phone stands in the XZ plane facing -Y (towards the camera)
    # rx: tilt back, ry: turn (yaw, + shows the right edge), rz: roll in the picture plane
    key(ph, f, loc=(x, 0, z), rot=(math.radians(90 + rx), math.radians(-rz), math.radians(ry)))
pk(91,  .035, -.24, -28, 40, 14)     # below frame, turned away
pk(140, .045, -.004, -6, -24, 3)     # settles: three-quarter view, right of centre
pk(200, .046, .000, -4, -20, 2.5)
pk(232, .052, .000, -2, -9, 1)       # turns towards us for the story interaction
pk(330, .053, .002, -2, -7, .8)
pk(352, .050, .000, -3, -17, 1.6)    # map: three-quarter again
pk(440, .050, .000, -2, -12, 1)
pk(480, .052, .002, -1, -14, 1.2)

# ---- studio light: warm key, orange rim, cool fill (Travelers orange #F8A800 as the accent) ----
area('Key', (-.45, -.30, .45), (0, 0, 0), .30, 26, (1, .93, .84))
area('Rim', (.40, .30, .16), (0, 0, 0), .25, 60, (1, .58, .10))
area('RimL', (-.40, .30, -.10), (0, 0, 0), .20, 22, (1, .66, .25))
area('Fill', (.30, -.55, -.30), (0, 0, 0), .5, 5, (.75, .85, 1))
# a long soft card that the glass reflects as a diagonal highlight
area('Strip', (-.30, -.50, .30), (0, 0, 0), .7, 10, (1, 1, 1), shape='RECTANGLE', size_y=.04)

# ---- Earth (portfolio textures, CC BY 4.0 Solar System Scope) ----
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=1.0)
earth = bpy.context.active_object; earth.name = 'Earth'
bpy.ops.object.shade_smooth()
em = bpy.data.materials.new('EarthMat'); em.use_nodes = True; nt = em.node_tree
b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .7; b.inputs['Specular IOR Level'].default_value = .3
tday = nt.nodes.new('ShaderNodeTexImage'); tday.image = bpy.data.images.load(ROOT + '/assets/env/earth/day.webp')
tnc = nt.nodes.new('ShaderNodeTexImage'); tnc.image = bpy.data.images.load(ROOT + '/assets/env/earth/night-clouds.webp'); tnc.image.colorspace_settings.name = 'Non-Color'
sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tnc.outputs['Color'], sep.inputs['Color'])
mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
nt.links.new(sep.outputs['Green'], mix.inputs['Factor']); nt.links.new(tday.outputs['Color'], mix.inputs['A'])
mix.inputs['B'].default_value = (1, 1, 1, 1)
nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
earth.data.materials.append(em)
# atmosphere shell: emission by facing ratio, additive-looking
bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1.025)
atm = bpy.context.active_object; atm.name = 'Atmosphere'; bpy.ops.object.shade_smooth()
am = bpy.data.materials.new('Atm'); am.use_nodes = True; an = am.node_tree
for n in list(an.nodes): an.nodes.remove(n)
out = an.nodes.new('ShaderNodeOutputMaterial'); emi = an.nodes.new('ShaderNodeEmission'); tr = an.nodes.new('ShaderNodeBsdfTransparent')
mx = an.nodes.new('ShaderNodeMixShader'); lw = an.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .35
pw = an.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.4
emi.inputs['Color'].default_value = (.35, .6, 1, 1); emi.inputs['Strength'].default_value = 3.0
an.links.new(lw.outputs['Facing'], pw.inputs[0]); an.links.new(pw.outputs[0], mx.inputs['Fac'])
an.links.new(tr.outputs[0], mx.inputs[1]); an.links.new(emi.outputs[0], mx.inputs[2]); an.links.new(mx.outputs[0], out.inputs['Surface'])
try: am.surface_render_method = 'BLENDED'
except Exception: pass
atm.data.materials.append(am)
# place the Earth behind and below the phone; turn it so Florida rotates into view
for o in (earth, atm):
    o.location = (-.55, 2.6, -1.05)
earth.rotation_mode = atm.rotation_mode = 'XYZ'
for o in (earth, atm):
    key(o, 91, rot=(math.radians(-24), 0, math.radians(44)))
    key(o, 215, rot=(math.radians(-30), 0, math.radians(26)))
    key(o, 91, scale=(1, 1, 1)); key(o, 185, scale=(1, 1, 1)); key(o, 215, scale=(1.9, 1.9, 1.9))
sun = bpy.data.lights.new('Sun', 'SUN'); sun.energy = 4.2; sun.color = (1, .95, .88)
so = bpy.data.objects.new('Sun', sun); bpy.context.collection.objects.link(so); so.rotation_euler = (math.radians(55), math.radians(-35), math.radians(-25))

# ---- passes ----
if PASS == 'phone':
    for o in (earth, atm, so): o.hide_render = True
    s.render.film_transparent = True
else:
    for o in bpy.data.objects:
        if o.name.startswith('Phone') or o.type == 'LIGHT' and o.name != 'Sun': o.hide_render = True
    s.render.film_transparent = False
    s.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0, 0, 0, 1)

s.render.filepath = OUT + '/' + PASS + '_'
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT + f'/travelers-film-{PASS}.blend')
bpy.ops.render.render(animation=True)
