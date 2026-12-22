"""Waste Connections stills from the Film 01 set, run on the scene saved by anim_w1.py (NO_RENDER=1 SAVE_BLEND=...).
  Blender -b <w1.blend> -P still_w.py -- plate <out_dir> [W H SPP]     interactive-slide plate (see-through screen)
  Blender -b <w1.blend> -P still_w.py -- frame <out.png> <frame> [W H SPP]   a Cycles style frame of the film
plate: sunrise light (frame 470), layers hidden, the laptop display a holdout; writes plate.png (RGBA, opaque except
the display) and plate.json with the display corners in image px (tl, tr, br, bl), for the page's CSS matrix3d."""
import bpy, sys, os, math, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')

argv = sys.argv[sys.argv.index('--') + 1:]
MODE = argv[0]
s = bpy.context.scene
def cycles(W, H, spp):
    s.render.engine = 'CYCLES'; s.cycles.device = 'GPU'
    prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    s.cycles.samples = spp; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.render.resolution_x, s.render.resolution_y = W, H; s.render.resolution_percentage = 100
    s.render.use_motion_blur = False

if MODE == 'frame':
    out, fr = argv[1], int(argv[2]); W = int(argv[3]) if len(argv) > 3 else 1600; H = int(argv[4]) if len(argv) > 4 else 1080
    cycles(W, H, int(argv[5]) if len(argv) > 5 else 64)
    s.frame_set(fr); s.render.filepath = out; s.render.image_settings.color_mode = 'RGB'
    bpy.ops.render.render(write_still=True); print('frame', out)
    sys.exit(0)

OUT = argv[1]; W = int(argv[2]) if len(argv) > 2 else 2000; H = int(argv[3]) if len(argv) > 3 else 1400
cycles(W, H, int(argv[4]) if len(argv) > 4 else 96)
s.frame_set(470)
for o in s.objects:
    if o.name.startswith(('Bar', 'Hi', 'Tile')) and o.type == 'MESH':
        o.animation_data_clear(); o.hide_render = True
lap = s.objects['Laptop']; scr = s.objects[lap['screen']]; lid = s.objects[lap['lid']]
m = bpy.data.materials.new('Hold'); m.use_nodes = True; nt = m.node_tree
for n in list(nt.nodes): nt.nodes.remove(n)
nt.links.new(nt.nodes.new('ShaderNodeHoldout').outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
scr.data.materials.clear(); scr.data.materials.append(m)
s.render.film_transparent = False
cam = s.objects['Cam']; cam.animation_data_clear(); cam.constraints.clear(); cam.data.animation_data_clear()
for n in ('CamTgt', 'Focus'):
    s.objects[n].animation_data_clear()
from laptop import L
def lpt(u, v): return lid.matrix_world @ Vector(((u - .5) * L['sw'], L['bot'] + (1 - v) * L['sh'], .0003))
SC = lpt(.5, .5)
cam.data.sensor_fit = 'HORIZONTAL'; cam.data.sensor_width = 36; cam.data.lens = 50
cam.location = SC + Vector((-.22, -.70, .09)); tgt = SC + Vector((-.025, 0, -.052))
cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.dof.use_dof = True; cam.data.dof.focus_object = None
cam.data.dof.focus_distance = (SC - cam.location).length; cam.data.dof.aperture_fstop = 5.6
bpy.context.view_layer.update()
def px(p):
    v = world_to_camera_view(s, cam, p); return [round(v.x * W, 2), round((1 - v.y) * H, 2)]
info = {'size': [W, H], 'laptop': {'aspect': '16:9', 'quad': [px(lpt(u, v)) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]}}
os.makedirs(OUT, exist_ok=True); json.dump(info, open(os.path.join(OUT, 'plate.json'), 'w'), indent=1)
s.render.filepath = os.path.join(OUT, 'plate.png'); s.render.image_settings.color_mode = 'RGBA'
bpy.ops.render.render(write_still=True); print('plate', info)
