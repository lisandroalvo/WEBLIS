"""Captain set: "the morning mirror". A black honed-slate vanity top against a dark limewash wall, a large round mirror
in a thin black frame hung behind the display so the display covers part of it (the half-moon of Captain's 'C'), one
hard window light from the left that throws a crisp pool across the wall and leaves the right side in shadow, a cool
rim from behind and almost no fill. On the slate: the kind of things a morning routine leaves out, all unbranded: a
matte black pump bottle, a matte black jar, a white tube lying down, a folded white towel and a small stone dish. No
product, brand or label anywhere. Parts of the owner's page become thin lacquered tiles that lift off the glass and
turn to the light. Units: metres; the vanity top is z = 0, the camera side is -Y."""
import bpy, math
from mathutils import Vector
from phone import mat, area, rr_mesh, image_mat
from phone2 import card_light, _rr_prism, _bevel, _flat_sides

R = math.radians
MIRROR = dict(x=.20, y=.395, z=.50, r=.40)

def slate():
    m = bpy.data.materials.new('Slate'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (6.0, 14.0, 1)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3.0; n.inputs['Detail'].default_value = 12
    n.inputs['Roughness'].default_value = .62
    cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position = .35; e[0].color = (.009, .009, .010, 1); e[1].position = .75; e[1].color = (.022, .022, .023, 1)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
    nt.links.new(n.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    rn = nt.nodes.new('ShaderNodeMapRange'); rn.inputs['To Min'].default_value = .34; rn.inputs['To Max'].default_value = .52
    nt.links.new(n.outputs['Fac'], rn.inputs['Value']); nt.links.new(rn.outputs['Result'], b.inputs['Roughness'])
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = .05; fine = nt.nodes.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value = 600; nt.links.new(fine.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Specular IOR Level'].default_value = .45
    return m

def plaster():
    m = bpy.data.materials.new('Plaster'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.4; n.inputs['Detail'].default_value = 6
    cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position = .3; e[0].color = (.020, .018, .017, 1); e[1].position = .75; e[1].color = (.036, .033, .030, 1)
    nt.links.new(n.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = .12; f2 = nt.nodes.new('ShaderNodeTexNoise')
    f2.inputs['Scale'].default_value = 40; f2.inputs['Detail'].default_value = 8
    nt.links.new(f2.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .93
    return m

def cyl(name, r, h, loc, m, verts=48, bev=.0015, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h); o = bpy.context.active_object; o.name = name
    o.location = loc; o.rotation_euler = rot; o.data.materials.append(m)
    if bev: md = o.modifiers.new('bev', 'BEVEL'); md.width = bev; md.segments = 4; md.limit_method = 'ANGLE'
    for p in o.data.polygons: p.use_smooth = True
    return o

def props():
    blk = mat('MatteBlack', **{'Base Color': (.012, .012, .013, 1), 'Roughness': .55, 'Coat Weight': .25, 'Coat Roughness': .3})
    wht = mat('MatteWhite', **{'Base Color': (.78, .77, .75, 1), 'Roughness': .5, 'Coat Weight': .2})
    chrome = mat('Pump', **{'Base Color': (.02, .02, .02, 1), 'Roughness': .3, 'Coat Weight': .6})
    # pump bottle and jar to the left of the display, towel and tube to the right, dish in front
    x, y = -.50, .06
    cyl('Bottle', .028, .15, (x, y, .075), blk); cyl('BottleNeck', .009, .02, (x, y, .16), chrome, 24, .0008)
    cyl('PumpHead', .012, .012, (x, y, .176), chrome, 24, .001)
    bpy.ops.mesh.primitive_cube_add(size=1); n = bpy.context.active_object; n.name = 'PumpNozzle'
    n.scale = (.034, .008, .006); n.location = (x + .018, y, .179); n.data.materials.append(chrome)
    cyl('Jar', .036, .045, (-.40, -.06, .0225), blk); cyl('JarLid', .037, .014, (-.40, -.06, .052), blk)
    cyl('Tube', .016, .12, (.52, -.12, .016), wht, 32, .002, rot=(0, R(90), R(-28)))
    cyl('TubeCap', .0105, .022, (.52 - .068 * math.cos(R(28)), -.12 + .068 * math.sin(R(28)), .016), blk, 24, .001, rot=(0, R(90), R(-28)))
    tw = mat('Towel', **{'Base Color': (.74, .73, .71, 1), 'Roughness': .95, 'Sheen Weight': .3})
    nt = tw.node_tree; b = nt.nodes['Principled BSDF']; bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = .35
    tx = nt.nodes.new('ShaderNodeTexNoise'); tx.inputs['Scale'].default_value = 900; tx.inputs['Detail'].default_value = 3
    nt.links.new(tx.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
    for i, (z, sx) in enumerate(((.012, .24), (.036, .235))):
        bpy.ops.mesh.primitive_cube_add(size=1); t = bpy.context.active_object; t.name = 'Towel%d' % i
        t.scale = (sx, .15, .024); t.location = (.60, .10, z); t.rotation_euler = (0, 0, R(-6))
        md = t.modifiers.new('bev', 'BEVEL'); md.width = .011; md.segments = 8
        for p in t.data.polygons: p.use_smooth = True
        t.data.materials.append(tw)
    stone = mat('Stone', **{'Base Color': (.30, .29, .27, 1), 'Roughness': .7})
    d = cyl('Dish', .045, .012, (.30, -.20, .006), stone, 64, .004)

def tile(name, path, width, thickness=None, radius_px=10):
    """A lifted part of the owner's page as a thin lacquered tile: the part is its face; the body is near-black
    lacquer with softened edges, so the turning tile catches a line of light along its edge."""
    img = bpy.data.images.load(path); w_px, h_px = img.size
    h = width * h_px / w_px; r = width * radius_px / w_px; thickness = thickness or max(.0018, width * .02)
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    body = _rr_prism(name + 'Body', width, h, r, -thickness, -.00004, n=24)
    _bevel(body, min(.0006, thickness * .3), 4, 40); _flat_sides(body)
    body.data.materials.append(mat(name + 'BodyM', **{'Base Color': (.015, .015, .016, 1), 'Roughness': .18, 'Coat Weight': 1.0,
                                                       'Coat Roughness': .03}))
    face = rr_mesh(name + 'Face', width - .0002, h - .0002, max(.0002, r - .0001), 0.0)
    m = image_mat(name + 'Img', path, spec=.06, rough=.22, alpha=True); m.node_tree.nodes['Image Texture'].image = img
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = .08; b.inputs['Coat Roughness'].default_value = .08
    face.data.materials.append(m); bpy.context.collection.objects.link(face)
    for o in (body, face): o.parent = root
    root['h'] = h; root['w'] = width
    return root

def build_set():
    s = bpy.context.scene
    bg = s.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.30, .32, .36, 1); bg.inputs['Strength'].default_value = .012
    bpy.ops.mesh.primitive_cube_add(size=1); top = bpy.context.active_object; top.name = 'Vanity'
    top.scale = (3.2, .95, .05); top.location = (0, -.02, -.025); bpy.ops.object.transform_apply(location=True, scale=True)
    bv = top.modifiers.new('bev', 'BEVEL'); bv.width = .004; bv.segments = 4; top.data.materials.append(slate())
    bpy.ops.mesh.primitive_plane_add(size=1); w = bpy.context.active_object; w.name = 'Wall'
    w.scale = (6, 3, 1); w.location = (0, .45, 1.0); w.rotation_euler = (R(90), 0, 0); w.data.materials.append(plaster())
    # the round mirror: a thin black ring frame round a mirror disc, standing off the wall
    M = MIRROR
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=M['r'], depth=.003); mi = bpy.context.active_object; mi.name = 'Mirror'
    mi.rotation_euler = (R(90), 0, 0); mi.location = (M['x'], M['y'], M['z'])
    mi.data.materials.append(mat('MirrorM', **{'Base Color': (.82, .83, .84, 1), 'Metallic': 1.0, 'Roughness': .015}))
    bpy.ops.mesh.primitive_torus_add(major_radius=M['r'] + .004, minor_radius=.007, major_segments=160, minor_segments=16)
    fr = bpy.context.active_object; fr.name = 'MirrorFrame'; fr.rotation_euler = (R(90), 0, 0); fr.location = (M['x'], M['y'] - .004, M['z'])
    fr.data.materials.append(mat('FrameM', **{'Base Color': (.01, .01, .011, 1), 'Metallic': .6, 'Roughness': .35}))
    for p in fr.data.polygons: p.use_smooth = True
    props()
    # light: one hard window from the left (crisp pool on the wall), a cool rim from behind right, a faint low fill
    sp = bpy.data.lights.new('Window', 'SPOT'); sp.energy = 4200; sp.spot_size = R(20); sp.spot_blend = .05
    sp.color = (1.0, .95, .88); sp.shadow_soft_size = .015
    so = bpy.data.objects.new('Window', sp); bpy.context.collection.objects.link(so); so.location = (-2.2, -1.1, 1.35)
    aim = Vector((-.05, .40, .42)); so.rotation_euler = (aim - so.location).to_track_quat('-Z', 'Y').to_euler()
    # window bars in front of the lamp, unseen by the camera: their shadows draw a window across the wall
    bm = mat('Bars', **{'Base Color': (0, 0, 0, 1), 'Roughness': 1})
    d = (aim - so.location).normalized(); base = so.location + d * ((aim - so.location).length - .75)
    side = d.cross(Vector((0, 0, 1))).normalized(); up = side.cross(d).normalized()
    for nm, sx, sz, off in (('BarV', .022, 1.6, side * .10), ('BarH', 1.6, .022, up * .12)):
        bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.active_object; b.name = nm
        b.scale = (sx, .01, sz); b.location = base + off
        b.rotation_euler = d.to_track_quat('Y', 'Z').to_euler(); b.data.materials.append(bm)
        b.visible_camera = False; b.visible_glossy = False
    # a soft window behind the camera that the mirror and the glass reflect
    bpy.ops.mesh.primitive_plane_add(size=1); g = bpy.context.active_object; g.name = 'WindowGlow'
    g.scale = (1.0, 1.4, 1); g.location = (-1.0, -2.4, 1.0); g.rotation_euler = (R(90), 0, R(-15))
    gm = bpy.data.materials.new('GlowM'); gm.use_nodes = True; gb = gm.node_tree.nodes['Principled BSDF']
    gb.inputs['Base Color'].default_value = (0, 0, 0, 1); gb.inputs['Emission Color'].default_value = (1, .96, .9, 1)
    gb.inputs['Emission Strength'].default_value = 2.5; g.data.materials.append(gm); g.visible_camera = False; g.visible_diffuse = False
    area('WindowSoft', (-1.6, -.7, .9), (0, .1, .25), .6, 40, (1.0, .95, .88)).visible_glossy = True
    area('Rim', (1.3, .30, .80), (0, .1, .30), .5, 28, (.80, .88, 1.0)).visible_glossy = False
    area('Fill', (.6, -1.6, .35), (0, 0, .2), 1.2, 3, (.95, .95, 1.0)).visible_glossy = False
    card_light('Soft', (-.55, -.50, .65), (0, 0, .30), .8, .45, 1.4, (1.0, .97, .93))
    card_light('EdgeL', (-.60, -.15, .30), (0, 0, .30), .05, .8, 3.0)
    return top
