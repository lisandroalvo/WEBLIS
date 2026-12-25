"""Volindo films, both from one scene. Usage:
  Blender -b -P anim_v.py -- <film 1|2> <ui_dir> <out_dir> [start end]
<ui_dir> is ui_v.py's output. Preview: Eevee 800x540. FINAL=1 [SPP] [NOMB=1]: Cycles 1600x1080. 25 fps.

Identity "Evening concierge" (unlike Travelers' orange studio, Gifts for Good's linen daylight, BankShift's grey slot
light and Second Servings' aqua sweep): a dark walnut desk after hours, one warm brass desk lamp, a deep teal rim
(the sidebar gradient of the owner's screens), charcoal everywhere else. Interface pieces leave the screen as dark
slabs with a brass edge (the app's gold) and are presented to the camera like a concierge laying options on a desk:
slow, deliberate, never thrown. The camera moves like a dolly on a long, quiet track.
Film 01 "From finding a stay to booking it" (1-525):
  S1   1-130 the search: low past the brass bell; the search panel lifts and is presented, then returns
  S2 130-262 options: the page scrolls to the hotel cards; three cards are dealt out in front of the screen
  S3 262-380 the hotel: from the right; the page scrolls to Rooms; the first room slides forward with its BOOKING button
  S4 380-480 the booking: the Sales Summary swings out of the page towards the camera, down to TOTAL
  S5 480-525 pull back across the desk for the end card
Film 02 "Keep the journey in view" (1-500):
  R1   1-124 Manage Reservations from above-left; the filter bar lifts and is presented
  R2 124-236 the reservation rows lift into a cascade of index cards, then settle back
  R3 236-420 the page scrolls; the client lifts, then the travel history below it
  R4 420-500 pull back for the end card"""
import bpy, sys, os, math, json
from mathutils import Vector, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, laptop, conciergeset
for m in (phone, phone2, laptop, conciergeset): importlib.reload(m)
from phone import reset_scene, mat, rr_mesh, rr_points
from laptop import build_laptop, L
from conciergeset import build_set, build_bell, build_wallet, build_key, brass

argv = sys.argv[sys.argv.index('--') + 1:]
FILM, UI, OUT = argv[0], argv[1], argv[2]
N = 525 if FILM == '1' else 500
START = int(argv[3]) if len(argv) > 3 else 1
END = int(argv[4]) if len(argv) > 4 else N
FINAL = os.environ.get('FINAL') == '1'
R = math.radians
META = json.load(open(os.path.join(UI, 'layers', 'meta.json')))
T = META['T1'] if FILM == '1' else META['T2']

s = reset_scene(res=(1600, 1080) if FINAL else (800, 540), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.frame_start, s.frame_end = START, END
s.render.film_transparent = False; s.render.image_settings.color_mode = 'RGB'
s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
if FINAL:
    s.cycles.device = 'GPU'; prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    s.cycles.samples = int(os.environ.get('SPP', '64')); s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 2
    s.render.use_persistent_data = True
else:
    s.eevee.taa_render_samples = int(os.environ.get('TAA', '24'))
    try: s.eevee.use_shadows = True; s.eevee.use_raytracing = True
    except Exception: pass
s.render.use_motion_blur = os.environ.get('NOMB') != '1'; s.render.motion_blur_shutter = .35; s.render.motion_blur_position = 'START'   # never sample across a cut
s.render.filepath = OUT + '/v_'

# ---------- set ----------
build_set(lamp_energy=float(os.environ.get('LAMP', 15)))
lap = build_laptop('Laptop', screen=os.path.join(UI, 'f' + FILM, 'l_0001.png'), sequence=(1, N),
                   metal=(.20, .20, .21, 1), rough=.30, keys=(.018, .018, .02, 1))
lap.location = (0, .10, 0); lap.rotation_euler = (0, 0, R(-5 if FILM == '1' else 6))
bell = build_bell('Bell'); bell.location = (-.29, -.13, 0)
wal = build_wallet('Wallet'); wal.location = (-.45, .13, 0); wal.rotation_euler = (0, 0, R(16))
key = build_key('Key'); key.location = (.27, -.12, .0); key.rotation_euler = (0, 0, R(160))
if FILM == '2':
    bell.location = (.35, -.06, 0); wal.location = (-.95, .40, 0)   # bell right, wallet off the desk: the end card stays clear
    key.location = (-.44, -.25, 0); key.rotation_euler = (0, 0, R(200))
# the keyboard is dark and matte (Eevee and Cycles both caught the lamp on glossy keys)
for m_ in bpy.data.materials:
    if m_.name.startswith('LaptopKey'):
        b_ = m_.node_tree.nodes['Principled BSDF']; b_.inputs['Roughness'].default_value = .78; b_.inputs['Specular IOR Level'].default_value = .15
    if m_.name.startswith('LaptopWell'): m_.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.03, .03, .032, 1)
bpy.context.view_layer.update()

lid = bpy.data.objects[lap['lid']]
QD = lid.matrix_world.to_quaternion()
DN = (QD @ Vector((0, 0, 1))).normalized()
BAR_V = .024 * 16 / 9
def page_uv(x, y, srcw): return x / srcw, BAR_V + y / srcw * 16 / 9
def disp_pt(u, v, n=0.0): return lid.matrix_world @ Vector(((u - .5) * L['sw'], L['bot'] + (1 - v) * L['sh'], .0003 + n))
SC = disp_pt(.5, .5)
def layer_center(k, scroll=0):
    x0, y0, x1, y1 = META['BOX'][k]; sw = META['SRCW'][k]
    return disp_pt(*page_uv((x0 + x1) / 2, (y0 + y1) / 2 - scroll, sw)), (x1 - x0) / sw * L['sw']

def ui_card(name, k, thick=.0022, r_frac=.03, glow=.82):
    """A crop of the owner's screen on the front of a thin charcoal slab with a fine brass edge."""
    path = os.path.join(UI, 'layers', k + '.png')
    img = bpy.data.images.load(path); w_px, h_px = img.size
    _, width = layer_center(k); h = width * h_px / w_px; r = min(width, h) * r_frac
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root); root.rotation_mode = 'QUATERNION'
    face = rr_mesh(name + 'Face', width, h, r, thick / 2 + .00002); bpy.context.collection.objects.link(face)
    m = bpy.data.materials.new(name + 'M'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Cubic'
    dk = nt.nodes.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.inputs['Factor'].default_value = .6; dk.inputs['B'].default_value = (0, 0, 0, 1)
    nt.links.new(tx.outputs['Color'], dk.inputs['A']); nt.links.new(dk.outputs['Result'], b.inputs['Base Color'])
    nt.links.new(tx.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = glow; b.inputs['Roughness'].default_value = .22
    b.inputs['Specular IOR Level'].default_value = .35; b.inputs['Coat Weight'].default_value = .3
    face.data.materials.append(m)
    cu = bpy.data.curves.new(name + 'Slab', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    sp = cu.splines.new('POLY'); pts = rr_points(width - .0006, h - .0006, max(.0003, r - .0003), 12)
    sp.points.add(len(pts) - 1)
    for p, (x, y) in zip(sp.points, pts): p.co = (x, y, 0, 1)
    sp.use_cyclic_u = True; cu.extrude = thick / 2 - .0003; cu.bevel_depth = .0003; cu.bevel_resolution = 3
    slab = bpy.data.objects.new(name + 'Slab', cu); bpy.context.collection.objects.link(slab)
    slab.data.materials.append(brass(name + 'Edge', .2))
    for o in (face, slab): o.parent = root
    return root

def kq(o, f, loc, q, sc=1.0):
    o.location = loc; o.rotation_quaternion = q; o.scale = (sc, sc, sc)
    for p in ('location', 'rotation_quaternion', 'scale'): o.keyframe_insert(p, frame=f)
def vis(o, frames):
    for ob in [o] + list(o.children):
        for f, v in frames:
            ob.hide_render = not v; ob.hide_viewport = not v
            ob.keyframe_insert('hide_render', frame=f); ob.keyframe_insert('hide_viewport', frame=f)
def tilt(q, yaw=0., pitch=0.): return q @ Quaternion(Vector((0, 1, 0)), R(yaw)) @ Quaternion(Vector((1, 0, 0)), R(pitch))
def present(o, f0, hold_until, back_at, base, hold, q_hold, sc=1.1, drift=Vector((0, 0, .002)), hide=None):
    """Lift off the screen, ease out to a presented position, breathe, return to the screen (if back_at); or stay
    out until a cut (hide)."""
    vis(o, [(1, False), (f0, True)] + ([(back_at or hide, False)] if (back_at or hide) else []))
    kq(o, f0, base + DN * .0012, QD)
    kq(o, f0 + 12, base + DN * .03, QD.slerp(q_hold, .35), 1 + (sc - 1) * .4)
    kq(o, f0 + 30, hold, q_hold, sc)
    kq(o, hold_until, hold + drift, q_hold @ Quaternion(Vector((0, 1, 0)), R(1.5)), sc)
    if back_at:
        kq(o, back_at - 14, base + DN * .03, QD.slerp(q_hold, .3), 1.02)
        kq(o, back_at - 1, base + DN * .0012, QD)

ANIM = []
CAM_FOCUS = {}
if FILM == '1':
    pc, _ = layer_center('panel')
    PH = pc + DN * .11 + Vector((-.01, -.03, .028))
    panel = ui_card('Panel', 'panel'); ANIM.append(panel)
    present(panel, T['panel'][0], T['panel'][1] - 16, T['panel'][1], pc, PH, tilt(QD, 4, -10), 1.12)
    # three hotel cards dealt out in front of the screen, staggered, fanned
    cards = []
    for i, k in enumerate(('c1', 'c2', 'c3')):
        cc, _ = layer_center(k, META['SCROLL']['cards']); c = ui_card('Card' + k, k); ANIM.append(c); cards.append(c)
        f0 = T['cards'] + i * 7
        dx = (-1, 0, 1)[i]
        hold = SC + DN * .15 + Vector((dx * .096, -.02 - .012 * abs(dx), -.03 + .012 * (1 - abs(dx))))
        present(c, f0, T['hotel'] - 1, None, cc, hold, tilt(QD, -dx * 12, -14), 1.32, hide=T['hotel'])
    FAN = SC + DN * .15 + Vector((0, -.02, -.025))
    rc, _ = layer_center('room', META['SCROLL']['rooms'])
    RH = rc + DN * .10 + Vector((.035, -.03, .012))
    room = ui_card('Room', 'room'); ANIM.append(room)
    present(room, T['room'], T['book'] - 1, None, rc, RH, tilt(QD, -10, -8), 1.12, hide=T['book'])
    smc, _ = layer_center('summary')
    SH = smc + DN * .12 + Vector((.05, -.04, -.01))
    summ = ui_card('Summary', 'summary', r_frac=.015); ANIM.append(summ)
    present(summ, T['summary'], 474, 498, smc, SH, tilt(QD, -22, -6), 1.06)
    BELL = Vector(bell.location) + Vector((0, 0, .03))
    CAMK = {  # f: (position, look-at, focus, f-stop)
        1:   (Vector((-.62, -.40, .075)), SC + Vector((-.05, -.04, -.04)), BELL, 2.4),
        34:  (Vector((-.40, -.52, .10)), SC + Vector((-.02, 0, -.03)), SC, 3.2),
        62:  (PH + Vector((-.07, -.40, .03)), PH + Vector((.0, 0, -.012)), PH, 6.0),
        112: (PH + Vector((-.04, -.43, .045)), PH + Vector((.01, 0, -.014)), PH, 6.0),
        134: (Vector((-.10, -.60, .20)), SC + Vector((0, 0, -.03)), SC, 4.0),
        176: (Vector((.0, -.62, .19)), SC + Vector((0, 0, -.04)), SC, 4.5),
        214: (FAN + Vector((.02, -.50, .065)), FAN + Vector((0, 0, -.004)), FAN, 7.0),
        261: (FAN + Vector((.06, -.47, .07)), FAN + Vector((.01, 0, -.004)), FAN, 7.0),
        262: (Vector((.46, -.40, .26)), SC + Vector((-.02, 0, -.04)), SC, 4.0),
        330: (Vector((.34, -.46, .22)), SC + Vector((.0, 0, -.04)), SC, 4.5),
        354: (RH + Vector((.0, -.40, .06)), RH + Vector((0, 0, -.006)), RH, 6.5),
        379: (RH + Vector((-.03, -.38, .065)), RH + Vector((0, 0, -.006)), RH, 6.5),
        380: (Vector((-.16, -.56, .24)), SC + Vector((.03, 0, -.04)), SC, 4.0),
        420: (SH + Vector((-.16, -.40, .04)), SH + Vector((-.01, 0, -.004)), SH, 7.0),
        474: (SH + Vector((-.13, -.37, .03)), SH + Vector((-.005, 0, -.014)), SH, 7.0),
        525: (Vector((.02, -.88, .40)), Vector((-.17, .05, .05)), SC, 5.6),   # laptop to the right: room for the end card
    }
    CUTS = (261, 379)
else:
    fc, _ = layer_center('filter')
    FH = fc + DN * .10 + Vector((0, -.03, .02))
    filt = ui_card('Filter', 'filter'); ANIM.append(filt)
    present(filt, T['filter'][0], T['filter'][1] - 16, T['filter'][1], fc, FH, tilt(QD, 0, -12), 1.1)
    rows = []
    for i, k in enumerate(('r1', 'r2', 'r3', 'r4', 'r5')):
        rcn, _ = layer_center(k); r_ = ui_card('Row' + k, k, thick=.0016, r_frac=.08); ANIM.append(r_); rows.append(r_)
        f0 = T['rows'] + i * 6
        hold = SC + DN * (.06 + .026 * i) + Vector((.0, -.004 * i, .055 - .032 * i))
        present(r_, f0, T['scroll'][0] - 30, T['scroll'][0] - 10, rcn, hold, tilt(QD, 0, -16 - 3 * i), 1.08)
    ROWS = SC + DN * .11 + Vector((0, -.01, .0))
    end = META['SCROLL']['res_end']
    cc, _ = layer_center('client', end); hc, _ = layer_center('history', end)
    CH = cc + DN * .12 + Vector((-.01, -.03, .0)); HH = hc + DN * .085 + Vector((.01, -.02, -.02))
    cli = ui_card('Client', 'client'); his = ui_card('History', 'history'); ANIM += [cli, his]
    present(cli, T['client'], 424, 446, cc, CH, tilt(QD, 6, -14), 1.1)
    present(his, T['history'], 428, 450, hc, HH, tilt(QD, 4, -8), 1.06)
    PAIR = (CH + HH) / 2
    BELL = Vector(bell.location) + Vector((0, 0, .03))
    CAMK = {
        1:   (Vector((-.46, -.50, .34)), SC + Vector((.02, 0, -.05)), SC, 3.5),
        36:  (Vector((-.30, -.52, .24)), SC + Vector((.0, 0, -.04)), SC, 4.0),
        64:  (FH + Vector((-.06, -.40, .06)), FH + Vector((0, 0, -.008)), FH, 6.0),
        110: (FH + Vector((-.03, -.42, .07)), FH + Vector((.01, 0, -.01)), FH, 6.0),
        130: (Vector((.06, -.56, .24)), SC + Vector((0, 0, -.03)), SC, 4.5),
        170: (ROWS + Vector((.10, -.47, .06)), ROWS + Vector((0, 0, -.004)), ROWS, 7.5),
        226: (ROWS + Vector((.13, -.49, .07)), ROWS + Vector((0, 0, -.006)), ROWS, 7.5),
        262: (Vector((.36, -.46, .24)), SC + Vector((-.02, 0, -.045)), SC, 4.5),
        300: (Vector((.26, -.48, .20)), SC + Vector((0, 0, -.04)), SC, 4.5),
        344: (PAIR + Vector((.05, -.44, .07)), PAIR + Vector((0, 0, .002)), PAIR, 7.0),
        420: (PAIR + Vector((.08, -.42, .08)), PAIR + Vector((.005, 0, .0)), PAIR, 7.0),
        500: (Vector((-.10, -.88, .40)), Vector((-.21, .05, .05)), SC, 5.6),
    }
    CUTS = ()

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
for f, (p, t, fc_, fs) in CAMK.items():
    cam.location = p; tgt.location = t; fo.location = fc_
    for o in (cam, tgt, fo): o.keyframe_insert('location', frame=f)
    cam.data.dof.aperture_fstop = fs; cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
tc_ = cam.constraints.new('TRACK_TO'); tc_.target = tgt; tc_.track_axis = 'TRACK_NEGATIVE_Z'; tc_.up_axis = 'UP_Y'
cam.data.dof.focus_object = fo
def fcurves(o):
    ad = o.animation_data
    try: return list(ad.action.fcurves)
    except AttributeError:
        return [fc for l in ad.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
for o in (cam, tgt, fo):
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'
            if int(kp.co.x) in CUTS: kp.interpolation = 'CONSTANT'
for o in ANIM:
    for fc in fcurves(o):
        if fc.data_path.startswith('hide'): continue
        for kp in fc.keyframe_points: kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'

if os.environ.get('SAVE_BLEND'):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('PLATE'):              # the page's laptop plate: display off, cards hidden, screen quad -> plate.json
    import json
    from bpy_extras.object_utils import world_to_camera_view
    s.frame_set(int(os.environ['PLATE']))
    dsp = bpy.data.objects[lap['screen']]; off = bpy.data.materials.new('PlateOff'); off.use_nodes = True
    ob = off.node_tree.nodes['Principled BSDF']; ob.inputs['Base Color'].default_value = (0, 0, 0, 1); ob.inputs['Roughness'].default_value = .5
    dsp.data.materials[0] = off
    for o in ANIM: o.animation_data_clear(); o.hide_render = True
    s.render.filepath = OUT + '/plate.png'; bpy.ops.render.render(write_still=True)
    rx, ry = s.render.resolution_x, s.render.resolution_y
    q = []
    for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)):
        c = world_to_camera_view(s, s.camera, disp_pt(u, v)); q.append([round(c.x * rx, 2), round((1 - c.y) * ry, 2)])
    json.dump(dict(size=[rx, ry], display={'quad': q}, frame=int(os.environ['PLATE'])), open(OUT + '/plate.json', 'w'))
    print('plate', q)
elif os.environ.get('FRAMES'):            # stills: FRAMES="1,80,230"
    for f in [int(x) for x in os.environ['FRAMES'].split(',')]:
        s.frame_set(f); s.render.filepath = OUT + '/v_%04d.png' % f; bpy.ops.render.render(write_still=True)
elif os.environ.get('NO_RENDER') != '1':
    bpy.ops.render.render(animation=True)
