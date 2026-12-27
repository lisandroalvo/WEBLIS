"""Kitchen Tune-Up set: "under the pendants". A white quartz kitchen island with soft grey veining, lit by three warm
dome pendants hanging over it and a cool daylight window from the left; behind, out of focus, a run of warm-grey
shaker cabinet doors with brass bar pulls over a pale wall. On the island, the kind of things a kitchen design visit
leaves behind: two small shaker door samples, a brass bar pull and three countertop chips. No product, brand or label
anywhere. Parts of the owner's screens become small cabinet-door cards that swing out of the glass on a hinge.
Units: metres; the island top is z = 0, the camera side is -Y."""
import bpy, math, random
from mathutils import Vector
from phone import mat, area, rr_mesh, image_mat
from phone2 import card_light, _rr_prism, _bevel, _flat_sides

R = math.radians
GREY = (.20, .17, .15, 1)          # the brand's warm grey (#7B6F68-ish) in linear light
OAK = (.42, .27, .14, 1)
BRASS = (.80, .58, .30, 1)

def quartz():
    m = bpy.data.materials.new('Quartz'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.4, 3.2, 1)
    mp.inputs['Rotation'].default_value = (0, 0, R(28))
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.2; n.inputs['Detail'].default_value = 9
    n.inputs['Distortion'].default_value = 3.2
    w = nt.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 1.6; w.inputs['Distortion'].default_value = 9
    w.inputs['Detail'].default_value = 6; w.inputs['Detail Scale'].default_value = 1.6
    cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position = .0; e[0].color = (.50, .50, .50, 1); e[1].position = .07; e[1].color = (.78, .77, .76, 1)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
    nt.links.new(n.outputs['Color'], w.inputs['Vector']); nt.links.new(w.outputs['Fac'], cr.inputs['Fac'])
    fine = nt.nodes.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 900
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['Factor'].default_value = .04
    nt.links.new(cr.outputs['Color'], mix.inputs['A']); nt.links.new(fine.outputs['Color'], mix.inputs['B'])
    nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .16; b.inputs['Coat Weight'].default_value = .35; b.inputs['Coat Roughness'].default_value = .08
    return m

def shaker(name, loc, w, h, t, col, rot=(0, 0, 0), pull=True, rail=None):
    """A shaker door: a flat recessed panel inside a frame of two stiles and two rails, with a brass bar pull."""
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root); root.location = loc; root.rotation_euler = rot
    rail = rail or min(w, h) * .16; m = mat(name + 'M', **{'Base Color': col, 'Roughness': .45, 'Coat Weight': .15})
    def box(n, x, y, z, sx, sy, sz, mm=m, bev=.0012):
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = name + n
        o.scale = (sx, sy, sz); o.location = (x, y, z); o.parent = root; o.data.materials.append(mm)
        if bev: md = o.modifiers.new('bev', 'BEVEL'); md.width = min(bev, min(sx, sy, sz) * .3); md.segments = 3
        return o
    box('Panel', 0, 0, t * .35, w - rail, h - rail, t * .3)
    for s in (-1, 1):
        box('Stile', s * (w - rail) / 2, 0, t / 2, rail, h, t)
        box('Rail', 0, s * (h - rail) / 2, t / 2, w - 2 * rail + .0005, rail, t)
    if pull:
        br = mat(name + 'Brass', **{'Base Color': BRASS, 'Metallic': 1, 'Roughness': .25})
        px = (w - rail) / 2 * .0 + (w / 2 - rail / 2) * (1 if w < h else 0)
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=max(.0018, w * .012), depth=h * .32); b = bpy.context.active_object
        b.name = name + 'Pull'; b.rotation_euler = (R(90), 0, 0); b.location = (px - (rail * .0), 0, t + w * .03); b.parent = root; b.data.materials.append(br)
        for s in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=max(.0012, w * .008), depth=w * .03); p = bpy.context.active_object
            p.name = name + 'Post'; p.location = (px, s * h * .13, t + w * .015); p.parent = root; p.data.materials.append(br)
    return root

def pendant(name, x, y, z):
    sh = mat(name + 'Shade', **{'Base Color': (.025, .025, .027, 1), 'Roughness': .55})
    inner = mat(name + 'Inner', **{'Base Color': BRASS, 'Metallic': 1, 'Roughness': .3})
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=.14); d = bpy.context.active_object; d.name = name
    import bmesh
    bm = bmesh.new(); bm.from_mesh(d.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.002], context='VERTS')
    bm.to_mesh(d.data); bm.free(); d.scale = (1, 1, .62); d.location = (x, y, z)
    d.modifiers.new('sol', 'SOLIDIFY').thickness = .004; d.data.materials.append(sh); d.data.materials.append(inner)
    for p in d.data.polygons: p.use_smooth = True; p.material_index = 0
    d.modifiers['sol'].material_offset = 1
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.0025, depth=2.0); c = bpy.context.active_object
    c.name = name + 'Cord'; c.location = (x, y, z + .085 + 1.0); c.data.materials.append(sh)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=.03); bl = bpy.context.active_object
    bl.name = name + 'Bulb'; bl.location = (x, y, z + .02)
    em = bpy.data.materials.new(name + 'Glow'); em.use_nodes = True; e = em.node_tree.nodes['Principled BSDF']
    e.inputs['Emission Color'].default_value = (1, .78, .52, 1); e.inputs['Emission Strength'].default_value = 30
    bl.data.materials.append(em)
    sp = bpy.data.lights.new(name + 'Spot', 'SPOT'); sp.energy = 130; sp.spot_size = R(95); sp.spot_blend = .8
    sp.color = (1.0, .76, .50); sp.shadow_soft_size = .05
    so = bpy.data.objects.new(name + 'Spot', sp); bpy.context.collection.objects.link(so); so.location = (x, y, z + .01)
    return d

def door_card(name, path, width, thickness=None, radius_px=24):
    """A lifted part of the owner's screen as a small cabinet-door card: the part is its face, the body is a warm
    white painted slab a little thicker than paper, with softened edges."""
    img = bpy.data.images.load(path); w_px, h_px = img.size
    h = width * h_px / w_px; r = width * radius_px / w_px; thickness = thickness or max(.0016, width * .018)
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    body = _rr_prism(name + 'Body', width, h, r, -thickness, -.00004, n=24)
    _bevel(body, min(.0005, thickness * .25), 4, 40); _flat_sides(body)
    body.data.materials.append(mat(name + 'BodyM', **{'Base Color': (.84, .82, .79, 1), 'Roughness': .4, 'Coat Weight': .2}))
    face = rr_mesh(name + 'Face', width - .0002, h - .0002, max(.0002, r - .0001), 0.0)
    m = image_mat(name + 'Img', path, spec=.2, rough=.16, alpha=True); m.node_tree.nodes['Image Texture'].image = img
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = .25; b.inputs['Coat Roughness'].default_value = .05
    face.data.materials.append(m); bpy.context.collection.objects.link(face)
    for o in (body, face): o.parent = root
    root['h'] = h; root['w'] = width
    return root

def stand(name, loc, rz, w, depth=.05, lip=.012, lean=18.):
    """An oak stand: a low block with a groove the device's lower edge sits in, and a sloped back it leans on."""
    oak = mat(name + 'Oak', **{'Base Color': OAK, 'Roughness': .5, 'Coat Weight': .2})
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root); root.location = loc; root.rotation_euler = (0, 0, R(rz))
    for n, (sy, sz, y, z) in {'Base': (depth, lip * .6, .004, lip * .3), 'Lip': (.006, lip, -depth / 2 + .007, lip / 2)}.items():
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = name + n
        o.scale = (w, sy, sz); o.location = (0, y, z); o.parent = root; o.data.materials.append(oak)
        md = o.modifiers.new('bev', 'BEVEL'); md.width = .0015; md.segments = 3
    bpy.ops.mesh.primitive_cube_add(size=1); bk = bpy.context.active_object; bk.name = name + 'Back'
    bk.scale = (w * .7, .008, depth * 1.3); bk.rotation_euler = (R(-lean), 0, 0); bk.location = (0, depth * .25, depth * .55)
    bk.parent = root; bk.data.materials.append(oak); md = bk.modifiers.new('bev', 'BEVEL'); md.width = .0015; md.segments = 3
    return root

def build_set():
    s = bpy.context.scene
    bg = s.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.62, .52, .42, 1); bg.inputs['Strength'].default_value = .20
    bpy.ops.mesh.primitive_cube_add(size=1); top = bpy.context.active_object; top.name = 'Island'
    top.scale = (3.0, 1.5, .04); top.location = (0, .30, -.02); bpy.ops.object.transform_apply(location=True, scale=True)
    bv = top.modifiers.new('bev', 'BEVEL'); bv.width = .004; bv.segments = 4; top.data.materials.append(quartz())
    # the room behind: pale wall, a run of warm-grey shaker uppers with brass pulls, a strip of under-cabinet glow
    bpy.ops.mesh.primitive_plane_add(size=1); w = bpy.context.active_object; w.name = 'Wall'
    w.scale = (5, 3, 1); w.location = (0, 1.45, 1.0); w.rotation_euler = (R(90), 0, 0)
    w.data.materials.append(mat('WallM', **{'Base Color': (.70, .62, .52, 1), 'Roughness': .9}))
    for i in range(-4, 5):
        shaker('Upper%d' % i, (i * .42, 1.40, .62), .40, .64, .022, GREY, rot=(R(90), 0, 0))
        shaker('Lower%d' % i, (i * .42, 1.40, -.42), .40, .62, .022, GREY, rot=(R(90), 0, 0))
    bpy.ops.mesh.primitive_cube_add(size=1); ctr = bpy.context.active_object; ctr.name = 'BackCounter'
    ctr.scale = (4.0, .62, .035); ctr.location = (0, 1.12, -.08); ctr.data.materials.append(bpy.data.materials['Quartz'])
    for x in (-.42, 0, .42): pendant('Pendant%d' % round(x * 10), x, .32, .58)
    area('Window', (-1.5, -.30, .80), (0, .10, .05), 1.6, 30, (1.0, .97, .93)).visible_glossy = True
    area('Fill', (.9, -1.1, .55), (0, 0, .05), 1.4, 7, (1.0, .95, .90)).visible_glossy = False
    card_light('Soft', (.35, -.45, .50), (0, 0, .06), .9, .45, 1.0, (1.0, .96, .92))
    card_light('EdgeL', (-.48, -.20, .22), (0, 0, .06), .05, .8, 2.5)
    # what a design visit leaves on the island
    shaker('SampleWhite', (-.58, -.06, .0), .12, .18, .018, (.80, .79, .76, 1), rot=(0, 0, R(24)))
    shaker('SampleGrey', (-.47, -.20, .0), .12, .18, .018, GREY, rot=(0, 0, R(-8)))
    br = mat('LoosePull', **{'Base Color': BRASS, 'Metallic': 1, 'Roughness': .22})
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.0042, depth=.16); p = bpy.context.active_object; p.name = 'Pull'
    p.rotation_euler = (0, R(90), R(-20)); p.location = (.04, -.22, .0042); p.data.materials.append(br)
    random.seed(4)
    for i, (x, y, rz, c) in enumerate(((.55, -.12, 12, (.85, .84, .82, 1)), (.62, -.02, -20, (.42, .41, .40, 1)), (.50, .02, 35, (.06, .06, .065, 1)))):
        o = _rr_prism('Chip%d' % i, .06, .06, .006, 0, .012); o.location = (x, y, 0); o.rotation_euler = (0, 0, R(rz))
        _bevel(o, .0012, 3); o.data.materials.append(mat('ChipM%d' % i, **{'Base Color': c, 'Roughness': .18, 'Coat Weight': .4}))
    return top
