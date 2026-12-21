"""Shared Blender building blocks for the case-study showcase: a notch-era phone (the Travelers screens
include their own status bar and notch, so the model adds no cutout), floating UI cards, studio lights.
Units are metres. Phone: 71.5 x 146.7 x 7.8 mm; display 64.2 x 139.0 mm = 780 x 1688 px at the same aspect."""
import bpy, bmesh, math
from mathutils import Vector

PHONE = dict(w=.0715, h=.1467, d=.0078, r=.0112, sw=.0642, sh=.1390, sr=.0094)

def rr_points(w, h, r, n=18):
    pts = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def rr_mesh(name, w, h, r, z=0.0, uv=True):
    """Flat rounded rectangle; UVs span its bounds 0..1 so an image fills it exactly."""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for x, y in rr_points(w, h, r)]
    face = bm.faces.new(vs)
    if uv:
        lay = bm.loops.layers.uv.new()
        for l in face.loops:
            l[lay].uv = (l.vert.co.x / w + .5, l.vert.co.y / h + .5)
    bm.to_mesh(me); bm.free()
    return bpy.data.objects.new(name, me)

def mat(name, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    for k, v in kw.items():
        b.inputs[k].default_value = v
    return m

def image_mat(name, path, strength=1.0, spec=.06, rough=.02, sequence=None, alpha=False):
    """Display material: the image is emitted at its own colours (no lighting), with a glass-like reflection on top."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['Emission Strength'].default_value = strength
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.interpolation = 'Cubic'
    img = bpy.data.images.load(path)
    if sequence:
        img.source = 'SEQUENCE'
        tex.image_user.frame_duration = sequence[1]; tex.image_user.frame_start = sequence[0]
        tex.image_user.frame_offset = 0; tex.image_user.use_auto_refresh = True
    tex.image = img
    nt.links.new(tex.outputs['Color'], b.inputs['Emission Color'])
    if alpha:
        nt.links.new(tex.outputs['Alpha'], b.inputs['Alpha'])
        m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else None
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    return m

def build_phone(name='Phone', screen=None, sequence=None, frame_color=(.42, .40, .37, 1)):
    P = PHONE
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    # body: 2D rounded-rect curve, extruded, with a rounded edge profile
    cu = bpy.data.curves.new(name + 'Body', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    bev = .0016
    sp = cu.splines.new('POLY'); pts = rr_points(P['w'] - 2 * bev, P['h'] - 2 * bev, P['r'] - bev, 24)
    sp.points.add(len(pts) - 1)
    for p, (x, y) in zip(sp.points, pts): p.co = (x, y, 0, 1)
    sp.use_cyclic_u = True
    cu.extrude = P['d'] / 2 - bev; cu.bevel_depth = bev; cu.bevel_resolution = 8
    body = bpy.data.objects.new(name + 'Body', cu); body.parent = root
    bpy.context.collection.objects.link(body)
    body.data.materials.append(mat('Titanium', **{'Base Color': frame_color, 'Metallic': 1.0, 'Roughness': .26, 'Anisotropic': .35}))
    z = P['d'] / 2
    glass = rr_mesh(name + 'Glass', P['w'] - .0022, P['h'] - .0022, P['r'] - .0011, z + .00005, uv=False)
    glass.data.materials.append(mat('BlackGlass', **{'Base Color': (.004, .004, .005, 1), 'Roughness': .035, 'Coat Weight': 1.0, 'Coat Roughness': .02}))
    disp = rr_mesh(name + 'Screen', P['sw'], P['sh'], P['sr'], z + .00012)
    if screen:
        disp.data.materials.append(image_mat('Display', screen, sequence=sequence))
    for o in (glass, disp):
        o.parent = root; bpy.context.collection.objects.link(o)
    # side buttons
    btn_m = body.data.materials[0]
    for x, y, h in ((-P['w']/2 - .0004, .040, .0045), (-P['w']/2 - .0004, .027, .0085), (-P['w']/2 - .0004, .0145, .0085), (P['w']/2 + .0004, .025, .013)):
        bpy.ops.mesh.primitive_cube_add(size=1)
        b = bpy.context.active_object; b.name = name + 'Btn'
        b.scale = (.0009, h, .0026); b.location = (x, y, 0); b.parent = root
        md = b.modifiers.new('bev', 'BEVEL'); md.width = .00045; md.segments = 4
        b.data.materials.append(btn_m)
    root['screen'] = disp.name
    return root

def card(name, path, width, thickness=.0012, radius_px=None):
    """A floating UI card: the original cut-out on the front face of a thin rounded slab."""
    img = bpy.data.images.load(path); w_px, h_px = img.size
    h = width * h_px / w_px; r = min(width, h) * .06 if radius_px is None else width * radius_px / w_px
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    face = rr_mesh(name + 'Face', width, h, r, thickness / 2 + .00002)
    m = image_mat(name + 'Mat', path, spec=.15, rough=.25, alpha=True); m.node_tree.nodes['Image Texture'].image = img
    face.data.materials.append(m)
    cu = bpy.data.curves.new(name + 'Slab', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    sp = cu.splines.new('POLY'); pts = rr_points(width - .0006, h - .0006, max(.0003, r - .0003), 12)
    sp.points.add(len(pts) - 1)
    for p, (x, y) in zip(sp.points, pts): p.co = (x, y, 0, 1)
    sp.use_cyclic_u = True; cu.extrude = thickness / 2 - .0003; cu.bevel_depth = .0003; cu.bevel_resolution = 3
    slab = bpy.data.objects.new(name + 'Slab', cu)
    slab.data.materials.append(mat(name + 'Edge', **{'Base Color': (.93, .92, .9, 1), 'Roughness': .4}))
    for o in (face, slab):
        o.parent = root; bpy.context.collection.objects.link(o)
    return root

def area(name, loc, target, size, energy, color=(1, 1, 1), shape='RECTANGLE', size_y=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = color; l.shape = shape
    l.size = size; l.size_y = size_y or size
    o = bpy.data.objects.new(name, l); bpy.context.collection.objects.link(o)
    o.location = loc
    d = Vector(target) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return o

def reset_scene(res=(1600, 1080), engine='BLENDER_EEVEE', fps=30):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = engine; s.render.resolution_x, s.render.resolution_y = res; s.render.resolution_percentage = 100
    s.render.fps = fps
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    s.render.film_transparent = True
    w = bpy.data.worlds.new('World'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.012, .01, .009, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1
    return s

def key(obj, frame, loc=None, rot=None, scale=None):
    if loc is not None: obj.location = loc; obj.keyframe_insert('location', frame=frame)
    if rot is not None: obj.rotation_euler = rot; obj.keyframe_insert('rotation_euler', frame=frame)
    if scale is not None: obj.scale = scale; obj.keyframe_insert('scale', frame=frame)

def smooth_keys(obj, interp='BEZIER', easing='AUTO'):
    ad = obj.animation_data
    if not ad or not ad.action: return
    for fc in getattr(ad.action, 'fcurves', []) or []:
        for k in fc.keyframe_points:
            k.interpolation = interp; k.easing = easing
            k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'

def pin(name, size=.012, color=(.85, .22, .0, 1)):
    """The app's map pin as a 3D object: an orange teardrop with a white ring."""
    r = size * .5
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r); head = bpy.context.active_object
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=r * .93, radius2=0, depth=size * 1.05)
    tip = bpy.context.active_object; tip.location.z = -size * .5; tip.rotation_euler.x = math.pi
    bpy.ops.object.select_all(action='DESELECT'); head.select_set(True); tip.select_set(True)
    bpy.context.view_layer.objects.active = head; bpy.ops.object.join(); bpy.ops.object.shade_smooth()
    head.name = name
    head.data.materials.append(mat(name + 'Mat', **{'Base Color': color, 'Roughness': .22, 'Coat Weight': 1.0, 'Coat Roughness': .05}))
    bpy.ops.mesh.primitive_torus_add(major_radius=r * .45, minor_radius=r * .13, major_segments=48, minor_segments=16)
    ring = bpy.context.active_object; ring.name = name + 'Ring'; ring.rotation_euler.x = math.pi / 2
    ring.location = (0, -r * .86, 0); ring.parent = head; bpy.ops.object.shade_smooth()
    ring.data.materials.append(mat(name + 'RingMat', **{'Base Color': (1, 1, 1, 1), 'Roughness': .3}))
    return head
