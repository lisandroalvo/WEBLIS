"""Travelers film, Version C, Blender passes. Usage:
  Blender -b -P film_scene_c.py -- <ui_dir> <out_dir> <pass: phone|earth> [start end] [percent] [spp]
phone: the v2 phone (phone2.py) alone on a transparent background, Cycles, frames 91-600.
earth: the portfolio Earth on black, Eevee, frames 91-215, phone hidden. Florida (25.8 N, 80.2 W) is
turned to face the camera as it pushes in, so the dive into the Miami Beach footage starts over Florida.
The camera is shared so both passes line up. Version B (film_scene.py) is kept unchanged."""
import bpy, sys, os, math
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2; importlib.reload(phone); importlib.reload(phone2)
from phone import reset_scene, key

argv = sys.argv[sys.argv.index('--') + 1:]
UI, OUT, PASS = argv[0], argv[1], argv[2]
START = int(argv[3]) if len(argv) > 3 else 91
END = int(argv[4]) if len(argv) > 4 else (600 if PASS == 'phone' else 215)
PCT = int(argv[5]) if len(argv) > 5 else 100
SPP = int(argv[6]) if len(argv) > 6 else 48
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/../../..'

s = reset_scene(engine='CYCLES' if PASS == 'phone' else 'BLENDER_EEVEE')
s.render.resolution_percentage = PCT
s.frame_start, s.frame_end = START, END
if PASS == 'phone':
    s.cycles.device = 'GPU'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    s.cycles.samples = SPP; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 4
    s.render.use_persistent_data = True
else:
    s.eevee.taa_render_samples = 32
s.render.filter_size = 1.2

# ---- camera: same lens as Version B, a little closer so the phone carries more of the frame ----
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50
cam.data.clip_start = .01; cam.data.clip_end = 100; s.camera = cam
cam.rotation_euler = (math.radians(90), 0, 0)
def camk(f, x, y, z): key(cam, f, loc=(x, y, z))
camk(91, 0, -.50, 0); camk(200, 0, -.40, 0)              # push-in over the Earth
camk(216, 0, -.345, 0); camk(300, 0, -.33, 0)            # stories
camk(380, 0, -.335, 0); camk(470, 0, -.325, 0)           # search
camk(540, 0, -.33, 0); camk(600, 0, -.36, 0)             # place page, gentle pull-back to the end card

# ---- phone v2 ----
ph = phone2.build_phone('Phone', screen=UI + '/ui_0001.png', sequence=(91, 510))
ph.rotation_mode = 'XYZ'
def pk(f, x, z, rx, ry, rz):
    key(ph, f, loc=(x, 0, z), rot=(math.radians(90 + rx), math.radians(-rz), math.radians(ry)))
pk(91,  .035, -.24, -28, 40, 14)     # below frame, turned away
pk(140, .045, -.004, -6, -24, 3)     # settles: three-quarter view, right of centre
pk(205, .046, .000, -4, -20, 2.5)
pk(236, .050, .000, -2, -8, 1)       # turns towards us for the stories
pk(350, .051, .002, -2, -6, .8)
pk(384, .049, .000, -3, -15, 1.5)    # map and search: three-quarter again
pk(470, .050, .000, -2, -10, 1)
pk(540, .050, .000, -2, -8, .8)      # place page
pk(600, .052, .002, -1, -13, 1.2)
for o in (ph, cam):
    for fc in (o.animation_data.action.fcurves if hasattr(o.animation_data.action, 'fcurves') else []):
        for kp in fc.keyframe_points: kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'

# ---- product lighting (phone2): soft cards and the CC0 studio HDRI in reflections; orange only as a faint rim ----
phone2.studio(subject=(.05, 0, 0), warm=1.2)
phone2.studio_hdri(.8, 0.0)

# ---- Earth (portfolio textures, CC BY 4.0 Solar System Scope) ----
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=1.0)
earth = bpy.context.active_object; earth.name = 'Earth'; bpy.ops.object.shade_smooth()
em = bpy.data.materials.new('EarthMat'); em.use_nodes = True; nt = em.node_tree
b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .7; b.inputs['Specular IOR Level'].default_value = .3
tday = nt.nodes.new('ShaderNodeTexImage'); tday.image = bpy.data.images.load(ROOT + '/assets/env/earth/day.webp')
tnc = nt.nodes.new('ShaderNodeTexImage'); tnc.image = bpy.data.images.load(ROOT + '/assets/env/earth/night-clouds.webp'); tnc.image.colorspace_settings.name = 'Non-Color'
sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tnc.outputs['Color'], sep.inputs['Color'])
mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
nt.links.new(sep.outputs['Green'], mix.inputs['Factor']); nt.links.new(tday.outputs['Color'], mix.inputs['A'])
mix.inputs['B'].default_value = (1, 1, 1, 1); nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
earth.data.materials.append(em)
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

# Florida's position on the sphere, read from the mesh's own UVs (so it matches how the texture is mapped)
LAT, LON = 25.8, -80.2
u_t, v_t = (LON + 180) / 360, (LAT + 90) / 180
me = earth.data; uvl = me.uv_layers.active.data; best = None
for poly in me.polygons:
    for li in poly.loop_indices:
        u, v = uvl[li].uv; dd = (u - u_t) ** 2 + (v - v_t) ** 2
        if best is None or dd < best[0]: best = (dd, me.vertices[me.loops[li].vertex_index].co.copy())
fl = best[1].normalized()
C = Vector((-.55, 2.6, -1.05))                      # Earth centre, behind and below the phone (as in Version B)
# Florida should sit where the camera ray through screen point (0.30, 0.60) meets the globe at frame 196:
# left of the phone, a little below the middle, and facing the viewer enough to read as Florida.
cam_at = Vector((0, -.404, 0)); ray = Vector(((2 * .30 - 1) * .3556, 1, (1 - 2 * .60) * .24)).normalized()
oc = cam_at - C; bq = oc.dot(ray); cq = oc.dot(oc) - 1.0; disc = bq * bq - cq
to_cam = ((cam_at + ray * (-bq - math.sqrt(disc))) - C).normalized() if disc > 0 else (cam_at - C).normalized()
def frame_from(fwd, up=Vector((0, 0, 1))):
    u2 = (up - fwd * up.dot(fwd)).normalized(); r = fwd.cross(u2)
    return Matrix((fwd, u2, r)).transposed()
R_end = frame_from(to_cam) @ frame_from(fl).transposed()     # maps Florida -> to_cam, keeps north up
for o in (earth, atm):
    o.location = C; o.rotation_mode = 'QUATERNION'
    q_end = R_end.to_quaternion()
    q_start = (Matrix.Rotation(math.radians(38), 3, R_end @ Vector((0, 0, 1))) @ R_end).to_quaternion()  # Florida still to the west
    o.rotation_quaternion = q_start; o.keyframe_insert('rotation_quaternion', frame=91)
    o.rotation_quaternion = q_end; o.keyframe_insert('rotation_quaternion', frame=196)
    key(o, 91, scale=(1, 1, 1)); key(o, 182, scale=(1, 1, 1)); key(o, 215, scale=(1.9, 1.9, 1.9))
sun = bpy.data.lights.new('Sun', 'SUN'); sun.energy = 4.2; sun.color = (1, .95, .88)
so = bpy.data.objects.new('Sun', sun); bpy.context.collection.objects.link(so); so.rotation_euler = (math.radians(55), math.radians(-35), math.radians(-25))

# where Florida lands on screen at frame 196 (for the composite's dive)
s.frame_set(196)
from bpy_extras.object_utils import world_to_camera_view
p = world_to_camera_view(s, cam, earth.matrix_world @ (best[1]))
print('FLORIDA_SCREEN', round(p.x, 4), round(1 - p.y, 4), round(p.z, 3))

if PASS == 'phone':
    for o in (earth, atm, so): o.hide_render = True
    s.render.film_transparent = True
else:
    for o in bpy.data.objects:
        if o.name.startswith('Phone') or (o.type == 'LIGHT' and o.name != 'Sun') or o.type == 'MESH' and o.name not in ('Earth', 'Atmosphere'):
            o.hide_render = True
    s.render.film_transparent = False
    w = s.world.node_tree
    for n in list(w.nodes): w.nodes.remove(n)
    o_ = w.nodes.new('ShaderNodeOutputWorld'); bg = w.nodes.new('ShaderNodeBackground'); bg.inputs['Color'].default_value = (0, 0, 0, 1)
    w.links.new(bg.outputs[0], o_.inputs['Surface'])

s.render.filepath = OUT + '/' + PASS + '_'
os.makedirs(OUT, exist_ok=True)
if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=OUT + f'/travelers-film-c-{PASS}.blend')
if os.environ.get('ONLY') : 
    for f in [int(x) for x in os.environ['ONLY'].split(',')]:
        s.frame_set(f); s.render.filepath = OUT + f'/{PASS}_{f:04d}.png'; bpy.ops.render.render(write_still=True)
else:
    bpy.ops.render.render(animation=True)
