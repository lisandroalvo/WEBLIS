"""Dek Noi Rewards set: "noon at the corner shop". A warm-white laminate shop counter in hard midday sun that comes
in through a shop-window grille (its square shadow pattern falls across the counter and the phone), a cream wall
behind, a roll of thermal receipt paper unspooling across the counter (blank print rows only: no text, no logo), and
a glass jar of plain wrapped sweets in the programme's red and yellow. Lifted parts of the owner's screens become
white tickets that peel up off the glass. No product, brand or label anywhere. Units: metres; counter top is z = 0."""
import bpy, math, random
from mathutils import Vector
from phone import mat, area, rr_mesh, image_mat
from phone2 import card_light, _rr_prism, _bevel, _flat_sides

R = math.radians
RED = (.62, .03, .02, 1)           # the programme's red (#C8261E-ish) in linear light
YEL = (.95, .70, .05, 1)           # its yellow (#F7D63A-ish)

def laminate():
    m = bpy.data.materials.new('WarmLaminate'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1600; n.inputs['Detail'].default_value = 1
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .50; cr.color_ramp.elements[1].position = .58
    cr.color_ramp.elements[0].color = (.74, .68, .58, 1); cr.color_ramp.elements[1].color = (.69, .63, .53, 1)
    nt.links.new(n.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .42; b.inputs['Coat Weight'].default_value = .15; b.inputs['Coat Roughness'].default_value = .25
    return m

def paper(name, img=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (.86, .85, .82, 1); b.inputs['Roughness'].default_value = .5
    b.inputs['Sheen Weight'].default_value = .25; b.inputs['Subsurface Weight'].default_value = .08
    if img:
        tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(img); tx.interpolation = 'Cubic'
        nt.links.new(tx.outputs['Color'], b.inputs['Base Color'])
    return m

def receipt(name, loc, rz, length=.30, width=.057, print_img=None):
    """A thermal roll lying on its side with its strip running out across the counter in a loose curl."""
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    root.location = loc; root.rotation_euler = (0, 0, R(rz))
    rr = .026
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=rr, depth=width); roll = bpy.context.active_object
    roll.name = name + 'Roll'; roll.rotation_euler = (0, R(90), 0); roll.location = (0, 0, rr); roll.parent = root
    bv = roll.modifiers.new('bev', 'BEVEL'); bv.width = .0015; bv.segments = 3
    roll.data.materials.append(paper(name + 'RollM'))
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=.006, depth=width + .0004); core = bpy.context.active_object
    core.name = name + 'Core'; core.rotation_euler = (0, R(90), 0); core.location = (0, 0, rr); core.parent = root
    core.data.materials.append(mat(name + 'CoreM', **{'Base Color': (.32, .22, .12, 1), 'Roughness': .8}))
    # the strip: leaves the bottom of the roll, lies flat, then lifts into a soft curl at its free end
    n = 120; verts = []; faces = []
    for i in range(n + 1):
        t = i / n; y = -t * length
        z = .0004 + max(0, (t - .78) / .22) ** 2.2 * .014
        y += max(0, (t - .78) / .22) ** 2.6 * .008
        verts += [(-width / 2, y, z), (width / 2, y, z)]
        if i: faces.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    me = bpy.data.meshes.new(name + 'Strip'); me.from_pydata(verts, [], faces); me.update()
    uv = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co; i = round(-v.y / length * n) if v.z < .0005 else None
            uv.data[li].uv = (1 if v.x > 0 else 0, 1 - (me.loops[li].vertex_index // 2) / n)
    st = bpy.data.objects.new(name + 'Strip', me); bpy.context.collection.objects.link(st); st.parent = root
    st.modifiers.new('sol', 'SOLIDIFY').thickness = .00012
    for p in me.polygons: p.use_smooth = True
    st.data.materials.append(paper(name + 'StripM', print_img))
    return root

def sweet(name, loc, rot, col):
    """A plain twist-wrapped sweet: a glossy oval with a pinched fan at each end."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=.0075); o = bpy.context.active_object
    o.name = name; o.scale = (1.45, 1, .9); o.location = loc; o.rotation_euler = rot
    for s in (-1, 1):
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=.0062, radius2=.0012, depth=.0075); c = bpy.context.active_object
        c.name = name + 'Twist'; c.parent = o; c.location = (s * .0118 / 1.45, 0, 0); c.rotation_euler = (0, R(-90 * s), 0)
        c.scale = (1 / 1.45, 1, 1 / .9); c.data.materials.append(col)
    o.data.materials.append(col)
    for p in o.data.polygons: p.use_smooth = True
    return o

def jar(loc, seed=3):
    random.seed(seed)
    glass = bpy.data.materials.new('JarGlass'); glass.use_nodes = True; b = glass.node_tree.nodes['Principled BSDF']
    b.inputs['Transmission Weight'].default_value = 1; b.inputs['Roughness'].default_value = .02; b.inputs['IOR'].default_value = 1.47
    b.inputs['Base Color'].default_value = (.97, .98, .98, 1)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=.048, depth=.11); j = bpy.context.active_object; j.name = 'Jar'
    j.location = (loc[0], loc[1], .055); bm_del = [f for f in j.data.polygons if f.normal.z > .9]
    import bmesh
    bm = bmesh.new(); bm.from_mesh(j.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z > .9], context='FACES'); bm.to_mesh(j.data); bm.free()
    j.modifiers.new('sol', 'SOLIDIFY').thickness = .003
    bv = j.modifiers.new('bev', 'BEVEL'); bv.width = .001; bv.segments = 2
    for p in j.data.polygons: p.use_smooth = True
    j.data.materials.append(glass)
    wraps = [mat('WrapRed', **{'Base Color': RED, 'Roughness': .12, 'Coat Weight': .8}),
             mat('WrapYel', **{'Base Color': YEL, 'Roughness': .12, 'Coat Weight': .8}),
             mat('WrapWht', **{'Base Color': (.85, .84, .80, 1), 'Roughness': .15, 'Coat Weight': .8})]
    k = 0
    for layer in range(5):
        for i in range(9):
            a = i / 9 * 6.283 + layer * .5 + random.uniform(-.2, .2); r = random.uniform(.0, .032)
            sweet('Sweet%d' % k, (loc[0] + r * math.cos(a), loc[1] + r * math.sin(a), .010 + layer * .013 + random.uniform(0, .004)),
                  (random.uniform(-.6, .6), random.uniform(-.6, .6), random.uniform(0, 6.28)), random.choice(wraps)); k += 1
    return j

def grille(sun_dir, z=.5, ow=.62, oh=.46, mull=.016, rz=24.):
    """The shop window between the sun and the counter, invisible to the camera: a wall with one opening split into
    six panes by thin mullions, so the sun lands on the counter as a framed patch of light with the phone in it."""
    # one flat mesh on a shared grid (no overlapping blocks: overlapping coplanar boxes broke Metal's shadow rays)
    m = mat('GrilleM', **{'Base Color': (.1, .1, .1, 1)})
    big = 4.0; h = mull / 2
    xs = [-ow / 2 - big, -ow / 2, -ow / 6 - h, -ow / 6 + h, ow / 6 - h, ow / 6 + h, ow / 2, ow / 2 + big]
    ys = [-oh / 2 - big, -oh / 2, -h, h, oh / 2, oh / 2 + big]
    verts = [(x, y, 0) for y in ys for x in xs]; nx = len(xs); faces = []
    for j in range(len(ys) - 1):
        for i in range(nx - 1):
            inside = 0 < i < nx - 2 and 0 < j < len(ys) - 2
            solid = not inside or i in (2, 4) or j == 2
            if solid: faces.append((j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i))
    me = bpy.data.meshes.new('Grille'); me.from_pydata(verts, [], faces); me.update(); me.materials.append(m)
    root = bpy.data.objects.new('Grille', me); bpy.context.collection.objects.link(root)
    root.visible_camera = False; root.visible_glossy = False
    d = Vector(sun_dir).normalized(); root.location = Vector((.02, .02, 0)) + d * (z / d.z)
    root.rotation_euler = (0, 0, R(rz))
    return root

def build_set(sun=6.0, sky=.85, print_img=None):
    s = bpy.context.scene
    bg = s.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.80, .82, .90, 1); bg.inputs['Strength'].default_value = sky
    bpy.ops.mesh.primitive_cube_add(size=1); c = bpy.context.active_object; c.name = 'Counter'
    c.scale = (3.0, 1.5, .04); c.location = (0, .30, -.02); bpy.ops.object.transform_apply(location=True, scale=True)
    bv = c.modifiers.new('bev', 'BEVEL'); bv.width = .004; bv.segments = 4; c.data.materials.append(laminate())
    bpy.ops.mesh.primitive_plane_add(size=1); w = bpy.context.active_object; w.name = 'Wall'
    w.scale = (4, 2.4, 1); w.location = (0, 1.25, .9); w.rotation_euler = (R(90), 0, 0)
    w.data.materials.append(mat('WallM', **{'Base Color': (.78, .60, .40, 1), 'Roughness': .9}))
    sd = (-.50, -.40, .75)
    sl = bpy.data.lights.new('Sun', 'SUN'); sl.energy = sun; sl.angle = R(2.2); sl.color = (1.0, .84, .62)
    so = bpy.data.objects.new('Sun', sl); bpy.context.collection.objects.link(so)
    so.rotation_euler = (-Vector(sd)).to_track_quat('-Z', 'Y').to_euler()
    grille(sd)
    area('Bounce', (.5, -.9, .55), (0, 0, .02), 1.2, 10, (1.0, .95, .90)).visible_glossy = False
    ww = area('WallWash', (0, .55, .42), (0, 1.25, .30), 1.6, 16, (1.0, .90, .76), size_y=.5)   # under the window wall: warms the back wall
    ww.visible_glossy = False; ww.visible_camera = False
    card_light('Soft', (.30, -.35, .45), (0, 0, .03), .9, .45, 1.2, (1.0, .97, .93))     # a broad soft window in the glass
    card_light('EdgeL', (-.42, -.22, .20), (0, 0, .03), .05, .8, 3.0)
    receipt('Receipt', (-.34, .25, 0), 17, print_img=print_img)
    jar((.30, .22))
    for i, (p, rz) in enumerate((((-.12, -.12, .006), 30), ((.20, -.05, .006), 100), ((-.26, .16, .006), -40))):
        sweet('Loose%d' % i, p, (0, 0, R(rz)), bpy.data.materials[('WrapRed', 'WrapYel', 'WrapWht')[i % 3]])
    return so

def ticket(name, path, width, thickness=.0018, radius_px=27):
    """A lifted part of the owner's screen as a white card: the part is the printed face, the body is white."""
    img = bpy.data.images.load(path); w_px, h_px = img.size
    h = width * h_px / w_px; r = width * radius_px / w_px
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    body = _rr_prism(name + 'Body', width, h, r, -thickness, -.00004, n=24)
    _bevel(body, min(.0004, thickness * .2), 4, 40); _flat_sides(body)
    body.data.materials.append(mat(name + 'BodyM', **{'Base Color': (.86, .86, .85, 1), 'Roughness': .35, 'Coat Weight': .3}))
    face = rr_mesh(name + 'Face', width - .0002, h - .0002, max(.0002, r - .0001), 0.0)
    m = image_mat(name + 'Img', path, spec=.2, rough=.18, alpha=True); m.node_tree.nodes['Image Texture'].image = img
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = .2; b.inputs['Coat Roughness'].default_value = .06
    face.data.materials.append(m); bpy.context.collection.objects.link(face)
    for o in (body, face): o.parent = root
    root['h'] = h; root['w'] = width
    return root
