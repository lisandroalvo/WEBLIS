"""Riddara set: "in every colour". A showroom after hours: a low plinth of honed dark concrete on a polished concrete
floor, a graphite back wall, and on the wall the slanted blade of the owner's RD6 section (skewX(-25deg), the left
two thirds) built as a wall of light whose colour follows the paint chosen on the screen. A cool softbox from the
upper left and a thin rim from the right; the coloured wall is the only colour in the room and spills onto the
floor, the plinth and the display's aluminium. On the plinth, a fan of seven painted metal chips in the site's
seven colours (generic paint chips, no brand) and a black aluminium phone stand. Units: metres; the plinth top is
z = 0, the camera side is -Y."""
import bpy, math
from mathutils import Vector
from phone import mat, area, rr_mesh
from phone2 import card_light, _rr_prism, _bevel, _flat_sides

R = math.radians
WALL_Y = .95
BLADE = dict(x0=-4.2, x1=-.55, z0=-.46, z1=2.6, skew=25.)          # bottom edge x0..x1, top edge shifted right
CHIPS = [(1, 1, 1), (0, 0, 0), (0, .4, .8), (.29, .38, .235), (.5, .5, .5), (.75, .75, .75), (1, .84, 0)]

def concrete(name, base=(.034, .035, .036), rough=(.22, .42), scale=4.0, bump=.04):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale
    n.inputs['Detail'].default_value = 10; n.inputs['Roughness'].default_value = .6
    nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position = .3; e[0].color = (*[c * .8 for c in base], 1); e[1].position = .75; e[1].color = (*[c * 1.25 for c in base], 1)
    nt.links.new(n.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    rn = nt.nodes.new('ShaderNodeMapRange'); rn.inputs['To Min'].default_value = rough[0]; rn.inputs['To Max'].default_value = rough[1]
    nt.links.new(n.outputs['Fac'], rn.inputs['Value']); nt.links.new(rn.outputs['Result'], b.inputs['Roughness'])
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = bump; f2 = nt.nodes.new('ShaderNodeTexNoise')
    f2.inputs['Scale'].default_value = 300; nt.links.new(f2.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Specular IOR Level'].default_value = .5
    return m

def blade():
    """The slanted wall of light. Its emission colour is keyed per frame by the film (set_blade_colour)."""
    B = BLADE; dx = (B['z1'] - B['z0']) * math.tan(R(B['skew']))
    me = bpy.data.meshes.new('BladeM')
    me.from_pydata([(B['x0'], 0, B['z0']), (B['x1'], 0, B['z0']), (B['x1'] + dx, 0, B['z1']), (B['x0'] + dx, 0, B['z1'])], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('Blade', me); bpy.context.collection.objects.link(o); o.location = (0, WALL_Y - .004, 0)
    m = bpy.data.materials.new('BladeLight'); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); em.name = 'Em'
    em.inputs['Strength'].default_value = .55
    # soften towards the floor: the wall of light fades out near its foot so the plinth reads against it
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = B['z0']; mr.inputs['From Max'].default_value = B['z0'] + 1.1
    mr.inputs['To Min'].default_value = .25; mr.inputs['To Max'].default_value = 1.0
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = .55; mul.name = 'K'
    nt.links.new(tc.outputs['Object'], sep.inputs['Vector']); nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], mul.inputs[0]); nt.links.new(mul.outputs['Value'], em.inputs['Strength'])
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    o.data.materials.append(m)
    # a coloured area light on the blade so the colour reaches the floor and the plinth in both engines
    l = area('BladeSpill', (-.9, WALL_Y - .06, 1.0), (-.2, -1.0, -.2), 2.4, 60, (1, 1, 1), size_y=2.6)
    l.data.shape = 'RECTANGLE'; l.visible_glossy = False
    return o, em, l

def set_blade_colour(em, light, cols, emk=.24, lk=34):
    """cols: list of (r, g, b) 0-255 per frame from 1. Keys only where the colour changes."""
    def lin(c): c = c / 255; return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    prev = None
    for f, c in enumerate(cols, 1):
        if c == prev and f not in (1, len(cols)):
            continue
        lc = tuple(lin(v) for v in c); y = .2126 * lc[0] + .7152 * lc[1] + .0722 * lc[2]
        k = 1 / (.35 + 2.2 * y)                     # bright paints (white, yellow, silver) glow less, so the room stays a showroom
        em.inputs['Color'].default_value = (*lc, 1); em.inputs['Color'].keyframe_insert('default_value', frame=f)
        em.inputs['Strength'].default_value = emk * k; em.inputs['Strength'].keyframe_insert('default_value', frame=f)
        light.data.color = tuple(.15 + .85 * v / max(1e-3, max(lc)) for v in lc) if max(lc) > .02 else (1, 1, 1)
        light.data.energy = lk * min(1.6, k) * (.25 if max(lc) < .02 else 1)
        light.data.keyframe_insert('color', frame=f); light.data.keyframe_insert('energy', frame=f)
        prev = c

def chip_fan(loc=(-.52, -.06, 0), rz=-18):
    """Seven painted metal chips (58 x 118 mm, 1 mm) fanned about a pin at one end, lying on the plinth."""
    root = bpy.data.objects.new('Chips', None); bpy.context.collection.objects.link(root)
    root.location = loc; root.rotation_euler = (0, 0, R(rz))
    for i, c in enumerate(CHIPS):
        o = _rr_prism('Chip%d' % i, .058, .118, .006, 0, .001, n=16); _bevel(o, .0003, 3); _flat_sides(o)
        o.data.transform(__import__('mathutils').Matrix.Translation((0, .049, 0)))
        o.parent = root; o.location = (0, 0, .0012 * i); o.rotation_euler = (0, 0, R(-14 * i))
        lin = tuple(v ** 2.2 for v in c)
        o.data.materials.append(mat('Paint%d' % i, **{'Base Color': (*lin, 1), 'Metallic': .35 if i in (4, 5) else .1,
                                                       'Roughness': .32, 'Coat Weight': 1.0, 'Coat Roughness': .04}))
    pin = bpy.data.objects.new('ChipPin', None); bpy.context.collection.objects.link(pin)
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=.0035, depth=.012); p = bpy.context.active_object; p.name = 'Pin'
    p.parent = root; p.location = (0, 0, .005); p.data.materials.append(mat('PinM', **{'Base Color': (.6, .6, .62, 1), 'Metallic': 1, 'Roughness': .25}))
    return root

def phone_stand(loc, rz=0., lean=12.):
    """A black anodised stand: a flat base with a lip and a sloped back the phone leans on."""
    al = mat('StandAl', **{'Base Color': (.018, .018, .02, 1), 'Metallic': .8, 'Roughness': .38})
    root = bpy.data.objects.new('Stand', None); bpy.context.collection.objects.link(root); root.location = loc; root.rotation_euler = (0, 0, R(rz))
    for n, (sx, sy, sz, y, z) in {'Base': (.07, .06, .004, .005, .002), 'Lip': (.07, .004, .010, -.022, .005)}.items():
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = 'Stand' + n
        o.scale = (sx, sy, sz); o.location = (0, y, z); o.parent = root; o.data.materials.append(al)
        md = o.modifiers.new('bev', 'BEVEL'); md.width = .0012; md.segments = 3
    bpy.ops.mesh.primitive_cube_add(size=1); bk = bpy.context.active_object; bk.name = 'StandBack'
    bk.scale = (.05, .004, .085); bk.rotation_euler = (R(-lean), 0, 0); bk.location = (0, .006, .042)
    bk.parent = root; bk.data.materials.append(al); md = bk.modifiers.new('bev', 'BEVEL'); md.width = .0012; md.segments = 3
    return root

def build_set():
    s = bpy.context.scene
    bg = s.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.32, .34, .36, 1); bg.inputs['Strength'].default_value = .010
    # plinth on the floor
    bpy.ops.mesh.primitive_cube_add(size=1); top = bpy.context.active_object; top.name = 'Plinth'
    top.scale = (2.6, .78, .46); top.location = (0, .05, -.23); bpy.ops.object.transform_apply(location=True, scale=True)
    bv = top.modifiers.new('bev', 'BEVEL'); bv.width = .006; bv.segments = 4
    top.data.materials.append(concrete('Honed', (.040, .041, .042), (.30, .48), 5.0, .03))
    bpy.ops.mesh.primitive_plane_add(size=1); fl = bpy.context.active_object; fl.name = 'Floor'
    fl.scale = (12, 8, 1); fl.location = (0, 1.0, -.46); fl.data.materials.append(concrete('Polished', (.030, .031, .032), (.10, .26), 1.6, .015))
    bpy.ops.mesh.primitive_plane_add(size=1); w = bpy.context.active_object; w.name = 'Wall'
    w.scale = (12, 4, 1); w.location = (0, WALL_Y, 1.2); w.rotation_euler = (R(90), 0, 0)
    w.data.materials.append(concrete('Graphite', (.020, .021, .022), (.6, .8), 2.0, .02))
    o, em, l = blade()
    chip_fan()
    # light: a cool softbox from the upper left, a thin rim from the right, a low fill; cards for the glass
    area('Softbox', (-1.3, -1.0, 1.1), (0, .1, .25), 1.2, 85, (.92, .96, 1.0), size_y=.8).visible_glossy = True
    area('Rim', (1.4, .45, .75), (0, .1, .28), .5, 30, (.90, .95, 1.0)).visible_glossy = False
    area('Fill', (.7, -1.8, .35), (0, 0, .2), 1.4, 4, (1.0, 1.0, 1.0)).visible_glossy = False
    card_light('Soft', (-.6, -.55, .70), (0, 0, .30), .9, .5, 1.1, (.96, .98, 1.0))
    card_light('EdgeL', (-.62, -.12, .32), (0, 0, .30), .05, .8, 2.6)
    return top, em, l
