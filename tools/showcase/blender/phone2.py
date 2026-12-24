"""Phone v2 (Version C): flat-sided notch-era phone with micro-bevelled metal band, separate front glass,
antenna lines, proper buttons and a product-photography light rig. The Travelers screens include their own
status bar and notch, so the model adds no camera cutout. Units: metres (71.5 x 146.7 x 7.65 mm; display
64.2 x 139.0 mm, the same aspect as the 780 x 1688 exports). phone.py (v1) is kept for Version B."""
import bpy, bmesh, math, os
from mathutils import Vector
from phone import rr_points, rr_mesh, mat, image_mat, area

P = dict(w=.0715, h=.1467, d=.00765, r=.0108, sw=.0642, sh=.1390, sr=.0091)

def use_dims(dims):
    """Switch the device proportions in place (e.g. bankset.ANDROID for 20:9 exports); P stays the same dict, so
    scripts that imported P see the change. Call before build_phone."""
    P.update(dims)

def _rr_prism(name, w, h, r, z0, z1, n=36):
    """Closed rounded-rectangle prism between z0 and z1 (flat sides)."""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    pts = rr_points(w, h, r, n)
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]; hi = [bm.verts.new((x, y, z1)) for x, y in pts]
    bm.faces.new(list(reversed(lo))); bm.faces.new(hi)
    for i in range(len(pts)):
        j = (i + 1) % len(pts); bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return o

def _bevel(o, width, segs=4, angle=40):
    m = o.modifiers.new('Bevel', 'BEVEL'); m.width = width; m.segments = segs
    m.limit_method = 'ANGLE'; m.angle_limit = math.radians(angle); m.harden_normals = False
    for p in o.data.polygons: p.use_smooth = True
    try:
        sm = o.modifiers.new('Smooth', 'NODES')  # Blender 4.1+: smooth by angle node group, if bundled
        o.modifiers.remove(sm)
    except Exception: pass
    return m

def _flat_sides(o):
    """Keep the long sides crisp: weighted normals give flat faces with smooth bevels."""
    wn = o.modifiers.new('WN', 'WEIGHTED_NORMAL'); wn.keep_sharp = True

def build_phone(name='Phone', screen=None, sequence=None, display='image',
                metal=(.30, .30, .31, 1), rough=.2):
    """display: 'image' (screen texture), 'black' (glass reflections only) or 'holdout' (transparent hole)."""
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    d = P['d']; zt = d / 2
    # metal band: flat sides, micro bevel on the top and bottom edges
    band = _rr_prism(name + 'Band', P['w'], P['h'], P['r'], -zt, zt - .0005)
    _bevel(band, .00055, 5); _flat_sides(band)
    m_metal = mat('Metal', **{'Base Color': metal, 'Metallic': 1.0, 'Roughness': rough, 'Anisotropic': .25})
    band.data.materials.append(m_metal)
    # front glass slab sitting on the band, rounded edge
    glass = _rr_prism(name + 'Glass', P['w'] - .0005, P['h'] - .0005, P['r'] - .00025, zt - .0007, zt)
    _bevel(glass, .00045, 5, 30); _flat_sides(glass)
    glass.data.materials.append(mat('FrontGlass', **{'Base Color': (.002, .002, .0025, 1), 'Roughness': .015,
                                                       'Specular IOR Level': .5, 'Coat Weight': 1.0, 'Coat Roughness': .01}))
    # display, just above the glass surface (the glass is the black bezel around it)
    disp = rr_mesh(name + 'Screen', P['sw'], P['sh'], P['sr'], zt + .00002)
    if display == 'image' and screen:
        dm = image_mat('Display', screen, sequence=sequence, spec=.0, rough=.02)
        b = dm.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = .1; b.inputs['Coat Roughness'].default_value = .01
    elif display == 'black':
        dm = mat('DisplayOff', **{'Base Color': (0, 0, 0, 1), 'Specular IOR Level': 0.0, 'Roughness': .5, 'Coat Weight': .1, 'Coat Roughness': .01})
    else:
        dm = bpy.data.materials.new('Holdout'); dm.use_nodes = True; nt = dm.node_tree
        for n in list(nt.nodes): nt.nodes.remove(n)
        out = nt.nodes.new('ShaderNodeOutputMaterial'); h = nt.nodes.new('ShaderNodeHoldout')
        nt.links.new(h.outputs[0], out.inputs['Surface'])
    disp.data.materials.append(dm); bpy.context.collection.objects.link(disp)
    # antenna lines: thin dark inserts across the band
    m_ant = mat('Antenna', **{'Base Color': (.05, .05, .055, 1), 'Roughness': .45})
    for x, y, sx, sy in ((-P['w'] / 2, .058, .0004, .0012), (P['w'] / 2, .058, .0004, .0012),
                         (-P['w'] / 2, -.058, .0004, .0012), (P['w'] / 2, -.058, .0004, .0012),
                         (.018, -P['h'] / 2, .0012, .0004)):
        bpy.ops.mesh.primitive_cube_add(size=1); a = bpy.context.active_object; a.name = name + 'Ant'
        a.scale = (sx, sy, d * .78); a.location = (x, y, -.0002); a.parent = root; a.data.materials.append(m_ant)
    # buttons: rounded, slightly proud of the band
    for x, y, h in ((-P['w'] / 2 - .00035, .041, .0048), (-P['w'] / 2 - .00035, .027, .0090),
                    (-P['w'] / 2 - .00035, .0135, .0090), (P['w'] / 2 + .00035, .025, .0140)):
        bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.active_object; b.name = name + 'Btn'
        b.scale = (.0010, h, .0024); b.location = (x, y, -.0003); b.parent = root
        md = b.modifiers.new('bev', 'BEVEL'); md.width = .00045; md.segments = 5
        for p in b.data.polygons: p.use_smooth = True
        b.data.materials.append(m_metal)
    for o in (band, glass, disp): o.parent = root
    bpy.context.view_layer.objects.active = None
    root['screen'] = disp.name
    return root

def card_light(name, loc, target, sx, sy, strength, color=(1, 1, 1)):
    """Reflection card: an emissive plane seen only in reflections (not by the camera)."""
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = (sx, sy, 1); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('Z', 'Y').to_euler()
    m = bpy.data.materials.new(name + 'M'); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*color, 1); em.inputs['Strength'].default_value = strength
    # soft falloff across the card, like a diffused softbox
    tc = nt.nodes.new('ShaderNodeTexCoord'); gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-1, -1, 0)
    mp.inputs['Scale'].default_value = (2.0, 2.0, 1)   # 0 at the card's edges, 1 in the middle: no hard reflection edges
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], gr.inputs['Vector'])
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = strength
    nt.links.new(gr.outputs['Fac'], mul.inputs[0]); nt.links.new(mul.outputs[0], em.inputs['Strength'])
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    o.data.materials.append(m)
    o.visible_camera = False; o.visible_shadow = False
    return o

def studio(subject=(0, 0, 0), warm=.0):
    """Product-photography rig around a phone at `subject` facing -Y (camera on -Y)."""
    sx, sy, sz = subject
    # key softbox high camera-left, large and soft
    k = area('Key', (sx - .35, sy - .45, sz + .42), subject, .55, 55, (1, .985, .97))
    k.visible_glossy = False   # lights only light; reflections come from the soft cards below
    # long strip lights either side for the clean vertical edge highlights on the metal band
    card_light('StripL', (sx - .22, sy + .06, sz + .0), subject, .04, .6, 22)
    card_light('StripR', (sx + .20, sy + .02, sz + .03), subject, .04, .7, 22)
    # big overhead reflection card: the soft gradient sweep on the glass
    card_light('Sweep', (sx - .26, sy - .36, sz + .13), subject, .42, .30, 1.6)
    card_light('Top', (sx + .02, sy - .06, sz + .30), subject, .30, .05, 10)
    # low fill, very weak, keeps the shadow side from going flat black
    area('Fill', (sx + .4, sy - .35, sz - .2), subject, .5, 3, (.9, .93, 1)).visible_glossy = False
    # restrained warm rim from behind (Travelers orange only as an accent)
    if warm:
        area('Rim', (sx + .22, sy + .35, sz + .12), subject, .25, warm, (1, .55, .18))

def studio_hdri(strength=.6, rotate=0.0, name='studio.exr'):
    """Reflections only: the CC0 studio HDRI bundled with Blender (Poly Haven, Greg Zaal) is seen by glossy
    rays; the camera and diffuse light still see black, so the background stays the page's own."""
    import glob
    path = glob.glob(os.path.join(os.path.dirname(bpy.app.binary_path), '..', 'Resources', '*', 'datafiles', 'studiolights', 'world', name))[0]
    w = bpy.context.scene.world; nt = w.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputWorld'); env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(path)
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, rotate)
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
    bg = nt.nodes.new('ShaderNodeBackground'); bg.inputs['Strength'].default_value = strength
    nt.links.new(env.outputs['Color'], bg.inputs['Color'])
    black = nt.nodes.new('ShaderNodeBackground'); black.inputs['Color'].default_value = (0, 0, 0, 1)
    lp = nt.nodes.new('ShaderNodeLightPath'); mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Glossy Ray'], mix.inputs['Fac'])
    nt.links.new(black.outputs[0], mix.inputs[1]); nt.links.new(bg.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
