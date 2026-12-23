"""Wheelie cart (96-gallon style) built from primitives: tapered body, overhanging lid hinged at the back, handle bar,
two rear wheels on an axle. Units: the cart is H tall (default 0.12 m: an object at product-shot scale next to a phone).
build_cart(name, color, H) -> root empty (origin on the ground, centre of the footprint; front faces -Y).
root['lid'] is the lid pivot empty (rotate X to open), root['body'] the body mesh."""
import bpy, bmesh, math
from mathutils import Vector

def _plastic(name, color, rough=.42):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color; b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = .18; b.inputs['Coat Roughness'].default_value = .3
    b.inputs['Specular IOR Level'].default_value = .45
    return m

def _box(name, x0, x1, y0, y1, z0, z1, top_inset=(0, 0), bevel=0.0, segs=3):
    """box with an optional inset top (tapered body); bevel in metres"""
    bm = bmesh.new(); ix, iy = top_inset
    vb = [bm.verts.new(v) for v in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0))]
    vt = [bm.verts.new(v) for v in ((x0 - ix, y0 - iy, z1), (x1 + ix, y0 - iy, z1), (x1 + ix, y1 + iy, z1), (x0 - ix, y1 + iy, z1))]
    bm.faces.new(vb[::-1]); bm.faces.new(vt)
    for i in range(4): bm.faces.new((vb[i], vb[(i + 1) % 4], vt[(i + 1) % 4], vt[i]))
    if bevel > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segs, profile=.5, affect='EDGES')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    return o

def _cyl(name, r, depth, loc, rot, verts=40):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name
    bpy.ops.object.shade_smooth()
    m = o.modifiers.new('Bev', 'BEVEL'); m.width = r * .18; m.segments = 3; m.limit_method = 'ANGLE'
    return o

def build_cart(name, color, H=.12):
    s = H / 1.17                                     # real cart: 1.17 m tall, 0.67 wide, 0.86 deep
    W, D = .56 * s, .68 * s; HB = 1.0 * s           # body footprint at the bottom, body height
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    pm = _plastic(name + 'Plastic', color)
    dark = _plastic(name + 'Rubber', (.02, .02, .022, 1), .7)
    body = _box(name + 'Body', -W / 2, W / 2, -D / 2, D / 2, .03 * s, HB, top_inset=(.055 * s, .085 * s), bevel=.045 * s, segs=4)
    body.data.materials.append(pm); body.parent = root
    # front recess panel and side ribs: slightly darker inset slabs
    pan = _box(name + 'Panel', -W * .32, W * .32, -D / 2 - .03 * s - .002 * s, -D / 2 - .028 * s, .25 * s, .82 * s, bevel=.01 * s, segs=2)
    pm2 = _plastic(name + 'Panel', tuple(c * .82 for c in color[:3]) + (1,)); pan.data.materials.append(pm2); pan.parent = root
    pan.rotation_euler.x = -math.atan(.07 / 1.0) * .9
    # lid hinged at the back top edge
    piv = bpy.data.objects.new(name + 'LidPivot', None); bpy.context.collection.objects.link(piv)
    piv.parent = root; piv.location = (0, D / 2 + .09 * s, HB + .01 * s)
    lid = _box(name + 'Lid', -W / 2 - .06 * s, W / 2 + .06 * s, -(D + .32 * s), 0, 0, .045 * s, bevel=.018 * s)
    lid.data.materials.append(pm); lid.parent = piv
    lip = _box(name + 'Lip', -W / 2 - .06 * s, W / 2 + .06 * s, -(D + .32 * s), -(D + .30 * s), -.05 * s, .02 * s, bevel=.01 * s, segs=2)
    lip.data.materials.append(pm); lip.parent = piv
    # handle bar at the back
    hb = _cyl(name + 'Handle', .028 * s, W * .92, (0, D / 2 + .14 * s, HB - .02 * s), (0, math.pi / 2, 0))
    hb.data.materials.append(pm); hb.parent = root
    for sx in (-1, 1):
        arm = _box(name + 'Arm%d' % sx, sx * W * .42 - .025 * s, sx * W * .42 + .025 * s, D / 2 - .02 * s, D / 2 + .15 * s, HB - .07 * s, HB + .01 * s, bevel=.01 * s, segs=2)
        arm.data.materials.append(pm); arm.parent = root
    # wheels + axle at the back bottom
    wr = .125 * s
    for sx in (-1, 1):
        wh = _cyl(name + 'Wheel%d' % sx, wr, .07 * s, (sx * (W / 2 + .02 * s), D / 2 + .02 * s, wr), (0, math.pi / 2, 0))
        wh.data.materials.append(dark); wh.parent = root
        hub = _cyl(name + 'Hub%d' % sx, wr * .45, .075 * s, (sx * (W / 2 + .024 * s), D / 2 + .02 * s, wr), (0, math.pi / 2, 0), verts=24)
        hub.data.materials.append(pm2); hub.parent = root
    ax = _cyl(name + 'Axle', .018 * s, W + .1 * s, (0, D / 2 + .02 * s, wr), (0, math.pi / 2, 0), verts=16)
    ax.data.materials.append(dark); ax.parent = root
    # front feet
    for sx in (-1, 1):
        ft = _box(name + 'Foot%d' % sx, sx * W * .3 - .05 * s, sx * W * .3 + .05 * s, -D / 2 + .02 * s, -D / 2 + .12 * s, 0, .04 * s, bevel=.01 * s, segs=2)
        ft.data.materials.append(dark); ft.parent = root
    root['lid'] = piv.name; root['body'] = body.name; root['H'] = H
    return root

# colours sampled from the owner's cart images (waste-28): trash blue, recycling green, yard-waste brown
CART_COLORS = {'trash': (.075, .16, .42, 1), 'recy': (.045, .26, .075, 1), 'yard': (.30, .13, .06, 1)}
