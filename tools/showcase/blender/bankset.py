"""BankShift set: "monochrome precision". A pale, cool grey seamless sweep (the app's own white-to-grey gradients),
one hard daylight key falling through a narrow slot (a single crisp bar of light, long exact shadows), a big soft
overhead fill, and reflection cards for the metal edges. Props are machined: the account cards of the owner's screens
become thick black anodised slabs carrying the original card artwork on their top face; the only colour is the
app's periwinkle send key. A generic sample cheque (no bank, no real numbers) is the one paper object.
Units: metres."""
import bpy, bmesh, math
from mathutils import Vector
from phone import rr_points, rr_mesh, mat, image_mat, area
from phone2 import _rr_prism, _bevel, _flat_sides, card_light

R = math.radians
ANDROID = dict(w=.0716, h=.1542, d=.0084, r=.0104, sw=.0668, sh=.1484, sr=.0080)   # 20:9, 1080 x 2400 exports

def sweep(name='Sweep', base=(.50, .515, .54, 1), rough=.8, depth=2.4, width=4.0, height=2.2, radius=1.3):
    """Floor that curves up into a back wall (a photo cyclorama), so there is never a horizon line."""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    ys = [-1.2 + (1.2 + .55) * i / 20 for i in range(21)]  # floor from the front edge to the curve
    prof = [(y, 0.0) for y in ys]
    y0 = ys[-1]
    for i in range(1, 49):
        a = R(90) * i / 48; prof.append((y0 + radius * math.sin(a), radius * (1 - math.cos(a))))
    for i in range(1, 9): prof.append((y0 + radius, radius + (height - radius) * i / 8))
    cols = []
    for x in (-width / 2, width / 2): cols.append([bm.verts.new((x, y, z)) for y, z in prof])
    for i in range(len(prof) - 1):
        bm.faces.new((cols[0][i], cols[1][i], cols[1][i + 1], cols[0][i + 1]))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for p in o.data.polygons: p.use_smooth = True
    m = mat(name + 'M', **{'Base Color': base, 'Roughness': rough, 'Specular IOR Level': .35})
    o.data.materials.append(m)
    return o

def build_set(sun_elev=34., sun_azim=-62., energy=1.7, slot=.075, fill=19., cool=(.93, .96, 1.0), back_y=.55, offset=(0, 0, 0), slot_roll=0., wall=28., spread=.35):
    """Returns the slot light: one long crisp bar of cool daylight across the floor (energy is its brightness in the
    bar); outside the bar the set is lit only by the soft overhead and wall fills."""
    s = bpy.context.scene
    wt = s.world.node_tree; bg = wt.nodes['Background']; bg.inputs['Color'].default_value = (.62, .64, .68, 1)
    bg.inputs['Strength'].default_value = .22
    sw = sweep(); sw.location = (0, back_y - .55, 0)
    s.render.use_persistent_data = getattr(s.render, 'use_persistent_data', False)
    TS = Vector((math.cos(R(sun_elev)) * math.sin(R(sun_azim)), math.cos(R(sun_elev)) * math.cos(R(sun_azim)), math.sin(R(sun_elev))))
    # the slot light: one long, very narrow area light with almost no spread, i.e. a collimated strip of daylight.
    # (A sun shaped by a huge gobo plane left a hard false edge across the sweep in Cycles at full size.)
    l = bpy.data.lights.new('Slot', 'AREA'); l.shape = 'RECTANGLE'; l.size = 6.0; l.size_y = slot
    l.spread = R(spread); l.color = cool; l.energy = energy * 6.0 * slot * 1.5
    sun = bpy.data.objects.new('Slot', l); bpy.context.collection.objects.link(sun)
    sun.rotation_mode = 'QUATERNION'
    sun.rotation_quaternion = (-TS).to_track_quat('-Z', 'Y') @ __import__('mathutils').Quaternion((0, 0, 1), R(90 + slot_roll))
    sun.location = TS * 2.6 + Vector(offset)
    sun['dir'] = tuple(TS)
    # soft overhead fill (the general light of the room), a faint cool bounce from camera-left
    area('Overhead', (0, -.15, 1.25), (0, 0, 0), 1.6, fill, (1, 1, 1)).visible_glossy = False
    area('Bounce', (-1.0, -.8, .35), (0, 0, .05), 1.0, 5, (.9, .94, 1.0)).visible_glossy = False
    # a broad front fill aimed at the curve and wall: evens the floor-to-wall falloff so the sweep reads as one
    # seamless surface, never a horizon
    area('WallFill', (0, -1.3, .45), (0, back_y + .3, .45), 2.2, wall, (1, 1, 1)).visible_glossy = False
    # reflection cards: long clean highlights on the black metal and glass
    card_light('TopCard', (0, -.08, .9), (0, 0, 0), 1.1, .22, 1.3)
    card_light('EdgeL', (-.45, -.25, .22), (0, 0, .03), .05, .9, 9)
    card_light('EdgeR', (.45, -.18, .25), (0, 0, .03), .05, .9, 7)
    return sun

def anodised(name='Anodised', c=(.018, .018, .020, 1), rough=.34):
    return mat(name, **{'Base Color': c, 'Metallic': 1.0, 'Roughness': rough, 'Anisotropic': .35})

def slab(name, path, width, thickness=.0032, radius_px=40, face_rough=.18):
    """A machined account card: black anodised body with a fine chamfer; the original card artwork (cut out of the
    owner's screen) is the top face, emitted at its own colours under a thin clear coat."""
    img = bpy.data.images.load(path); w_px, h_px = img.size
    h = width * h_px / w_px; r = width * radius_px / w_px
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    body = _rr_prism(name + 'Body', width, h, r, -thickness, -.00004, n=24)
    _bevel(body, min(.00045, thickness * .2), 4, 40); _flat_sides(body)
    body.data.materials.append(anodised(name + 'Metal'))
    face = rr_mesh(name + 'Face', width - .0002, h - .0002, max(.0002, r - .0001), 0.0)
    m = image_mat(name + 'Img', path, spec=.2, rough=face_rough, alpha=True); m.node_tree.nodes['Image Texture'].image = img
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = .25; b.inputs['Coat Roughness'].default_value = .06
    face.data.materials.append(m); bpy.context.collection.objects.link(face)
    for o in (body, face): o.parent = root
    root['h'] = h; root['w'] = width
    return root

def cheque(name, path, width=.152, thickness=.00025):
    """Paper cheque: printed face on a thin sheet with a slight paper sheen."""
    img = bpy.data.images.load(path); w_px, h_px = img.size; h = width * h_px / w_px
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    face = rr_mesh(name + 'Face', width, h, .0006, thickness)
    m = bpy.data.materials.new(name + 'Paper'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Cubic'
    nt.links.new(tx.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .55; b.inputs['Specular IOR Level'].default_value = .3
    b.inputs['Sheen Weight'].default_value = .2
    face.data.materials.append(m); bpy.context.collection.objects.link(face)
    edge = _rr_prism(name + 'Edge', width - .0001, h - .0001, .0005, 0, thickness - .00004, n=8)  # just under the face: coplanar faces shadow each other
    edge.data.materials.append(mat(name + 'EdgeM', **{'Base Color': (.82, .86, .82, 1), 'Roughness': .7}))
    for o in (face, edge): o.parent = root
    root['h'] = h
    return root
