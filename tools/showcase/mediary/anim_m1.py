"""Mediary Film 01 "From conversation". Usage:
  Blender -b -P anim_m1.py -- <ui_dir> <out_dir> [start end] [percent]
<ui_dir> holds phone/p_####.png and laptop/l_####.png from ui_m1.py. Preview: Eevee 800x540. FINAL=1 [SPP]: Cycles
1600x1080. 25 fps, frames 1-520 (20.8 s). Rendered with its own set (no transparent background): a bright
clinic-morning table under window light. compose_m1.py adds type, logo and grade.

Identity (deliberately unlike Travelers' dark studios): high-key daylight, matte white surfaces, a light aluminium
phone and laptop, slow window shadows that mark the passing of the consultation, and one graphic idea: the
recorded voice (the app's teal waveform) rises off the phone as bars, travels to the desktop and arranges itself
into the three rings of the E&M coding level (the app's own green / red / blue gauge).
  S1   1-75  arrive: high, slow descent over the phone on the table, "Ready to Record"      (mobile, ready)
  S2  75-100 record: closer on the record button, tap; recording starts on phone + desktop  (mobile, recording)
  S3 100-200 listen: low angle; waveform bars rise from the screen and grow into a line;
             the window light sweeps across the table (the visit takes its time)
  S4 200-290 structure: bars fly to the laptop and form the three coding rings              (desktop, recording + E&M)
  S5 290-362 explain: rings sweep and turn; camera pushes through their centre to the screen
  S6 362-440 the note: glide across the generated note and its explanation                 (desktop, encounter note)
  S7 440-520 resolve: pull back to the pair on the table; phone shows the summary            (mobile summary)"""
import bpy, bmesh, sys, os, math, random
from mathutils import Vector, Matrix, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, laptop
for m in (phone, phone2, laptop): importlib.reload(m)
from phone import reset_scene, mat, area
from phone2 import build_phone, card_light, P
from laptop import build_laptop, L

argv = sys.argv[sys.argv.index('--') + 1:]
UI, OUT = argv[0], argv[1]
START = int(argv[2]) if len(argv) > 2 else 1
END = int(argv[3]) if len(argv) > 3 else 520
PCT = int(argv[4]) if len(argv) > 4 else 100
FINAL = os.environ.get('FINAL') == '1'
R = math.radians

s = reset_scene(res=(1600, 1080) if FINAL else (800, 540), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.render.resolution_percentage = PCT; s.frame_start, s.frame_end = START, END
s.render.film_transparent = False
s.render.image_settings.color_mode = 'RGB'
s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'   # screens keep their exact colours
if FINAL:
    s.cycles.device = 'GPU'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    s.cycles.samples = int(os.environ.get('SPP', '48')); s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 4
    s.render.use_persistent_data = True
else:
    s.eevee.taa_render_samples = int(os.environ.get('TAA', '24'))
    try: s.eevee.use_shadows = True; s.eevee.use_raytracing = True
    except Exception: pass
s.render.use_motion_blur = os.environ.get('NOMB') != '1'; s.render.motion_blur_shutter = .35
s.render.filepath = OUT + '/m_'

# ---------- set: table, sky fill, window light ----------
wt = s.world.node_tree; w = wt.nodes['Background']; w.inputs['Color'].default_value = (.78, .86, .92, 1); w.inputs['Strength'].default_value = .32
# the camera sees a pale, airy backdrop; everything else gets the soft sky fill
bgc = wt.nodes.new('ShaderNodeBackground'); bgc.inputs['Color'].default_value = (.83, .89, .92, 1); bgc.inputs['Strength'].default_value = 1
lp = wt.nodes.new('ShaderNodeLightPath'); mx = wt.nodes.new('ShaderNodeMixShader')
wt.links.new(lp.outputs['Is Camera Ray'], mx.inputs['Fac']); wt.links.new(w.outputs[0], mx.inputs[1]); wt.links.new(bgc.outputs[0], mx.inputs[2])
wt.links.new(mx.outputs[0], wt.nodes['World Output'].inputs['Surface'])
bpy.ops.mesh.primitive_plane_add(size=60); table = bpy.context.active_object; table.name = 'Table'
table.data.materials.append(mat('TableM', **{'Base Color': (.62, .66, .68, 1), 'Roughness': .62, 'Coat Weight': .15, 'Coat Roughness': .25}))

sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); bpy.context.collection.objects.link(sun)
sun.data.energy = 4.6; sun.data.angle = R(1.6); sun.data.color = (1, .965, .91)
SUN_DIR = Vector((-.55, .62, -.56)).normalized()          # light travels from back-right-high towards front-left
sun.rotation_euler = (-SUN_DIR).to_track_quat('Z', 'Y').to_euler()

def window(name, w=1.3, h=1.1, frame=.06, mull=.045, size=8):
    """A wall with a four-pane window (occluder only: casts the window-frame light pattern, never seen)."""
    bm = bmesh.new()
    def rect(x0, y0, x1, y1):
        v = [bm.verts.new((x, y, 0)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; bm.faces.new(v)
    S = size / 2
    rect(-S, -S, S, -h / 2); rect(-S, h / 2, S, S); rect(-S, -h / 2, -w / 2, h / 2); rect(w / 2, -h / 2, S, h / 2)
    rect(-mull / 2, -h / 2, mull / 2, h / 2); rect(-w / 2, -mull / 2, -mull / 2, mull / 2); rect(mull / 2, -mull / 2, w / 2, mull / 2)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.visible_camera = False; o.visible_glossy = False; o.visible_diffuse = False
    return o
win = window('Window'); win.rotation_mode = 'QUATERNION'
win.rotation_quaternion = SUN_DIR.to_track_quat('Z', 'Y')
def win_at(f, off):  # window centred on the sun ray through the set, slid sideways for the sweep
    side = SUN_DIR.cross(Vector((0, 0, 1))).normalized()
    win.location = Vector((.05, .02, 0)) - SUN_DIR * 1.6 + side * off; win.keyframe_insert('location', frame=f)
for f, off in ((1, .42), (100, .40), (190, -.05), (300, -.08), (440, -.10), (520, -.12)): win_at(f, off)

# soft reflection cards for the devices (seen only in reflections)
card_light('SweepL', (-.5, -.55, .55), (0, 0, .05), .8, .5, 1.4)
card_light('Top', (.1, -.1, .9), (0, 0, 0), .8, .25, 2.2)
card_light('Strip', (.6, -.1, .2), (0, 0, .05), .05, .7, 8)
area('Fill', (-.6, -.8, .7), (0, 0, .05), 1.2, 12, (.92, .95, 1)).visible_glossy = False

# ---------- devices ----------
SEQ = (1, 520)
lap = build_laptop('Laptop', screen=os.path.join(UI, 'laptop', 'l_0001.png'), sequence=SEQ)
lap.location = (-.10, .14, 0); lap.rotation_euler = (0, 0, R(14))
ph = build_phone('Phone', screen=os.path.join(UI, 'phone', 'p_0001.png'), sequence=SEQ, metal=(.80, .80, .82, 1), rough=.24)
ZT = P['d'] / 2
ph.location = (.17, -.09, ZT + .0001); ph.rotation_euler = (0, 0, R(-16))
bpy.context.view_layer.update()

def phone_pt(x, y, z=0.0):  # phone-local (screen plane = +ZT) to world
    return ph.matrix_world @ Vector((x, y, ZT + z))
lid = bpy.data.objects[lap['lid']]
def disp_pt(u, v, n=0.0):    # laptop display: u,v in 0..1 from the texture's top-left; n = metres in front
    return lid.matrix_world @ Vector(((u - .5) * L['sw'], L['bot'] + (1 - v) * L['sh'], .0003 + n))
DN = (lid.matrix_world.to_quaternion() @ Vector((0, 0, 1))).normalized()   # display normal (towards viewer)
DX = (lid.matrix_world.to_quaternion() @ Vector((1, 0, 0))).normalized()
DY = (lid.matrix_world.to_quaternion() @ Vector((0, 1, 0))).normalized()

# ---------- bars: the recorded voice ----------
COLS = dict(teal=(.31, .71, .64), green=(.086, .59, .50), red=(.94, .32, .33), blue=(.23, .50, .67))
def lin(c): return tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c) + (1,)
bm_ = mat('BarM', **{'Base Color': (1, 1, 1, 1), 'Roughness': .28, 'Coat Weight': .6, 'Coat Roughness': .08})
nt = bm_.node_tree; oi = nt.nodes.new('ShaderNodeObjectInfo')
nt.links.new(oi.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
RINGS = [('green', .046, 30, 300), ('red', .037, 24, 270), ('blue', .028, 18, 245)]   # colour, radius, bars, arc
N = sum(r[2] for r in RINGS)
RC = disp_pt(.864, .45, .075)        # ring centre: in front of the E&M panel
bars = []
for i in range(N):
    bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.active_object; b.name = 'Bar%02d' % i
    bv = b.modifiers.new('bev', 'BEVEL'); bv.width = .00095; bv.segments = 4
    for p in b.data.polygons: p.use_smooth = True
    b.data.materials.append(bm_); b.rotation_mode = 'QUATERNION'; bars.append(b)
    b.visible_shadow = True

# line layout (above the phone, along its width, growing from the centre outward)
random.seed(7)
order = sorted(range(N), key=lambda i: abs(i - (N - 1) / 2))
LINE_X = [(-.13 + .26 * i / (N - 1)) for i in range(N)]
PH_UP = Vector((0, 0, 1))
line_axis = (ph.matrix_world.to_quaternion() @ Vector((1, 0, 0))).normalized()
LINE_C = phone_pt(0, .0125, .034)
phases = [(random.uniform(0, 6.3), random.uniform(.11, .2), random.uniform(.5, 1)) for _ in range(N)]
def amp(i, f):
    a, sp, g = phases[i]; env = math.exp(-((LINE_X[i]) / .085) ** 2)
    talk = .55 + .45 * math.sin(f * .045 + 1.3) * math.sin(f * .021)      # phrases and pauses
    v = abs(math.sin(f * sp + a)) * .7 + abs(math.sin(f * sp * 2.3 + a * 1.7)) * .3
    return .004 + .044 * env * g * max(.15, talk) * v

# ring layout
ring_slots = []
for col, rad, n, arc in RINGS:
    for k in range(n):
        ang = R(90) - R(arc) * (k + .5) / n                      # clockwise from the top
        ring_slots.append((col, rad, ang))
assign = list(range(N)); random.shuffle(assign)                  # which bar goes to which ring slot
q_line = Quaternion()                                            # bars stand along world Z on the line
def ring_pose(slot, spin=0.0, sweep=1.0):
    col, rad, ang = ring_slots[slot]; a = ang + spin
    p = RC + (DX * math.cos(a) + DY * math.sin(a)) * rad
    radial = (DX * math.cos(a) + DY * math.sin(a)).normalized()
    q = radial.to_track_quat('Z', 'Y')                           # bar length (local Z) along the radius
    return p, q, col

def setkey(b, f, loc, q, sc, col):
    b.location = loc; b.rotation_quaternion = q; b.scale = sc; b.color = lin(COLS[col])
    b.keyframe_insert('location', frame=f); b.keyframe_insert('rotation_quaternion', frame=f)
    b.keyframe_insert('scale', frame=f); b.keyframe_insert('color', frame=f)

def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)
W_BAR = .0021
for rank, i in enumerate(order):
    b = bars[i]; born = 100 + rank * .9                      # line grows from the centre outward
    base = LINE_C + line_axis * LINE_X[i]
    slot = assign[i]
    depart = 200 + (LINE_X[i] + .13) / .26 * 34                # bars leave in a wave, left to right (towards laptop)
    arrive = depart + 46
    # hidden before birth
    b.hide_render = True; b.keyframe_insert('hide_render', frame=1); b.hide_viewport = True; b.keyframe_insert('hide_viewport', frame=1)
    b.hide_render = False; b.keyframe_insert('hide_render', frame=int(born)); b.hide_viewport = False; b.keyframe_insert('hide_viewport', frame=int(born))
    setkey(b, int(born), phone_pt(LINE_X[i] if abs(LINE_X[i]) < .03 else 0, .0125, .001), q_line, (W_BAR, W_BAR, .0005), 'teal')
    f = int(born) + 2
    while f < depart:
        setkey(b, f, base, q_line, (W_BAR, W_BAR, amp(i, f)), 'teal'); f += 3
    p1, q1, col = ring_pose(slot)
    for k in range(0, 47, 3):
        t = ease(k / 46); ff = int(depart) + k
        # arc through the air: up and towards the camera side, then into the ring
        mid = (base + p1) / 2 + Vector((0, -.06, .10))
        pos = base.lerp(mid, t * 2) if t < .5 else mid.lerp(p1, (t - .5) * 2)
        pos = (1 - t) ** 2 * base + 2 * (1 - t) * t * mid + t * t * p1
        q = q_line.slerp(q1, ease((k - 10) / 36))
        L_ = amp(i, ff) * (1 - t) + .0075 * t
        setkey(b, ff, pos, q, (W_BAR, W_BAR, L_), 'teal' if t < .55 else col)
    # rings: settle, turn a quarter, then the camera passes through (bars spread out of its way)
    for ff in range(int(arrive) + 3, 363, 3):
        spin = R(-28) * ease((ff - 280) / 70)
        p, q, col = ring_pose(slot, spin)
        if ff > 336:  # open up as the camera approaches
            p = RC + (p - RC) * (1 + 1.6 * ease((ff - 336) / 26))
        setkey(b, ff, p, q, (W_BAR, W_BAR, .0075), col)
    b.hide_render = True; b.keyframe_insert('hide_render', frame=364); b.hide_viewport = True; b.keyframe_insert('hide_viewport', frame=364)

# ---------- camera ----------
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50; cam.data.clip_start = .005
cam.data.dof.use_dof = True; s.camera = cam; cam.rotation_mode = 'QUATERNION'
tgt = bpy.data.objects.new('CamTgt', None); bpy.context.collection.objects.link(tgt)
PC = phone_pt(0, 0); BTN = phone_pt(0, -.139 / 2 + (1 - .8766) * .139)
CAMK = {  # f: (position, look-at, f-stop)
    1: (PC + Vector((-.12, -.25, .33)), PC + Vector((-.045, .03, 0)), 4.0),
    70: (PC + Vector((-.08, -.19, .24)), PC + Vector((-.035, .02, 0)), 4.0),
    88: (BTN + Vector((-.02, -.10, .15)), BTN + Vector((0, .01, 0)), 3.2),
    100: (BTN + Vector((-.03, -.12, .14)), BTN + Vector((0, .03, .005)), 3.2),
    125: (LINE_C + Vector((.08, -.40, .02)), LINE_C + Vector((0, 0, -.004)), 3.6),
    196: (LINE_C + Vector((-.03, -.36, .01)), LINE_C + Vector((-.02, 0, 0)), 3.6),
    246: ((LINE_C + RC) / 2 + Vector((.02, -.52, .10)), (LINE_C + RC) / 2 + Vector((0, 0, .03)), 4.5),
    292: (RC + DN * .40 + Vector((.05, 0, .02)), RC, 4.0),
    330: (RC + DN * .23 + Vector((.02, 0, .01)), RC, 3.4),
    356: (RC + DN * .015, RC - DN * .06, 3.4),
    364: (disp_pt(.30, .34, .11), disp_pt(.31, .36, 0), 3.2),          # inside the note: the patient header
    398: (disp_pt(.40, .46, .30), disp_pt(.26, .48, 0), 3.6),          # pull back; the screen moves to the right
    446: (disp_pt(.60, .52, .50), disp_pt(.12, .52, 0), 5.0),
    500: (Vector((.17, -.75, .35)), Vector((.083, .0, .06)), 6.3),        # settle, then hold
    520: (Vector((.171, -.752, .351)), Vector((.083, .0, .06)), 6.3),
}
for f, (p, t, fs) in CAMK.items():
    cam.location = p; tgt.location = t
    cam.keyframe_insert('location', frame=f); tgt.keyframe_insert('location', frame=f)
    cam.data.dof.aperture_fstop = fs; cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
tc = cam.constraints.new('TRACK_TO'); tc.target = tgt; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
# focus has its own point: it follows the look-at, except that during the pull-back to the resolve it
# stays on the laptop screen (the look-at passes in front of the laptop there and would soften it)
fo = bpy.data.objects.new('Focus', None); bpy.context.collection.objects.link(fo)
FOK = {f: t for f, (p, t, fs) in CAMK.items()}
FOK[446] = disp_pt(.45, .50, 0); FOK[478] = disp_pt(.45, .50, 0)
FOK[500] = (disp_pt(.45, .50, 0) + CAMK[500][1]) / 2; FOK[520] = FOK[500]
for f in sorted(FOK):
    fo.location = FOK[f]; fo.keyframe_insert('location', frame=f)
cam.data.dof.focus_object = fo
# cuts: the push-through ends inside the screen at 362 -> new shot on the note at 364 (constant across the cut)
def fcurves(o):
    ad = o.animation_data
    try: return list(ad.action.fcurves)
    except AttributeError:
        return [fc for l in ad.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
for o in (cam, tgt, fo):
    for fc in fcurves(o):
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'
            if int(kp.co.x) == 356: kp.interpolation = 'CONSTANT'

if os.environ.get('SAVE_BLEND'):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
if os.environ.get('NO_RENDER') != '1':
    bpy.ops.render.render(animation=True)
