"""Dek Noi Dashboard set: "after hours at the minimart". A charcoal speckled-laminate shop counter under one long
fluorescent tube (cool white, its stripe running down the phone glass), a wall of shelves far behind, stocked with
plain unlabelled packs in muted colours and thrown out of focus, a low red glow from behind-right in the dashboard's
own red, and two or three plain cardboard cartons on the counter. Lifted parts of the owner's screens become
dark slabs set on thin red ledges, like stock placed on a shelf edge. No product, brand or label anywhere.
Units: metres; the counter top is z = 0."""
import bpy, math, random
from mathutils import Vector
from phone import mat, area, rr_mesh
from phone2 import card_light, _rr_prism, _bevel
from bankset import slab

R = math.radians
RED = (.80, .045, .03, 1)          # the dashboard's red (#C2261E-ish) in linear light

def laminate():
    m = bpy.data.materials.new('Laminate'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 900; n.inputs['Detail'].default_value = 2
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .55; cr.color_ramp.elements[1].position = .62
    cr.color_ramp.elements[0].color = (.010, .010, .011, 1); cr.color_ramp.elements[1].color = (.022, .022, .024, 1)
    nt.links.new(n.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .55; b.inputs['Coat Weight'].default_value = .10; b.inputs['Coat Roughness'].default_value = .35
    return m

def kraft(name='Kraft'):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 140; n.inputs['Detail'].default_value = 6
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (.30, .17, .075, 1); cr.color_ramp.elements[1].color = (.40, .24, .11, 1)
    nt.links.new(n.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .85
    return m

def carton(name, size, loc, rz=0.):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = size; o.location = (loc[0], loc[1], loc[2] + size[2] / 2); o.rotation_euler = (0, 0, R(rz))
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)   # keep the origin at the carton's centre
    bv = o.modifiers.new('bev', 'BEVEL'); bv.width = .0025; bv.segments = 3
    o.data.materials.append(kraft(name + 'M'))
    # the flaps' seam and a band of clear tape across the top
    bpy.ops.mesh.primitive_cube_add(size=1); t = bpy.context.active_object; t.name = name + 'Tape'
    t.scale = (size[0] * 1.002, .05, .0006); t.location = (0, 0, size[2] / 2 + .0002); t.parent = o
    t.data.materials.append(mat(name + 'TapeM', **{'Base Color': (.45, .30, .16, 1), 'Roughness': .15, 'Coat Weight': .6}))
    return o

def shelves(y=1.15, width=3.2, seed=7):
    """A wall of shop shelving far behind the counter: steel uprights and shelf lips, plain packs in muted colours."""
    random.seed(seed)
    steel = mat('Steel', **{'Base Color': (.55, .57, .60, 1), 'Metallic': .8, 'Roughness': .35})
    back = mat('ShelfBack', **{'Base Color': (.03, .032, .036, 1), 'Roughness': .8})
    bpy.ops.mesh.primitive_plane_add(size=1); bk = bpy.context.active_object; bk.name = 'ShelfBack'
    bk.scale = (width, 1.8, 1); bk.location = (0, y + .25, .8); bk.rotation_euler = (R(90), 0, 0); bk.data.materials.append(back)
    cols = [(.22, .05, .04), (.26, .19, .05), (.06, .12, .07), (.05, .08, .15), (.22, .21, .19), (.14, .06, .09), (.28, .10, .04), (.09, .14, .16)]
    mats = [mat('Pack%d' % i, **{'Base Color': (*c, 1), 'Roughness': .45, 'Coat Weight': .2}) for i, c in enumerate(cols)]
    for z in (.10, .42, .74, 1.06, 1.38):
        bpy.ops.mesh.primitive_cube_add(size=1); s = bpy.context.active_object; s.name = 'Shelf'
        s.scale = (width, .32, .018); s.location = (0, y + .08, z); s.data.materials.append(steel)
        x = -width / 2 + .02
        while x < width / 2 - .1:
            w = random.uniform(.05, .13); h = random.uniform(.09, .25)
            if random.random() < .08: x += w; continue
            bpy.ops.mesh.primitive_cube_add(size=1); p = bpy.context.active_object; p.name = 'Pack'
            p.scale = (w * .92, random.uniform(.10, .20), h); p.location = (x + w / 2, y + .05, z + .009 + h / 2)
            p.data.materials.append(random.choice(mats)); x += w
    for xu in [-width / 2 + i * .8 for i in range(5)]:
        bpy.ops.mesh.primitive_cube_add(size=1); u = bpy.context.active_object; u.name = 'Upright'
        u.scale = (.03, .03, 1.6); u.location = (xu, y - .07, .8); u.data.materials.append(steel)

def build_set(tube=16., red=12., fill=2.5):
    s = bpy.context.scene
    bg = s.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.012, .013, .016, 1); bg.inputs['Strength'].default_value = .25
    bpy.ops.mesh.primitive_cube_add(size=1); c = bpy.context.active_object; c.name = 'Counter'
    c.scale = (3.0, 1.5, .04); c.location = (0, .30, -.02); bpy.ops.object.transform_apply(location=True, scale=True)
    bv = c.modifiers.new('bev', 'BEVEL'); bv.width = .004; bv.segments = 4; c.data.materials.append(laminate())
    shelves()
    # the fluorescent tube: a long, thin, cool area light over the counter, plus the tube itself seen in the glass
    t = area('Tube', (.05, .10, .62), (.05, .10, 0), 1.3, tube, (.86, .93, 1.0), size_y=.035); t.visible_glossy = False; t.visible_camera = False
    card_light('TubeCard', (.05, .02, .55), (0, 0, 0), 1.2, .05, .7, (.90, .96, 1.0))   # the tube's stripe in the glass, soft enough to read the screen through
    # a second tube over the shelves (lights the packs, reads as a bokeh line high in frame)
    sh = area('ShelfTube', (0, .95, 1.55), (0, 1.25, .7), 2.4, 160, (.85, .93, 1.0), size_y=.05); sh.visible_glossy = False; sh.visible_camera = False
    # red glow from behind-right: the dashboard's red, grazing the phone edges and the cartons
    r = area('RedRim', (.85, .95, .16), (0, .05, .03), .35, red, (1.0, .10, .06)); r.visible_glossy = True   # small and low behind: a rim on the edges, not a pool on the counter
    area('Fill', (-.6, -.8, .35), (0, 0, .02), 1.0, fill, (1.0, .86, .72)).visible_glossy = False
    card_light('EdgeL', (-.42, -.22, .20), (0, 0, .03), .05, .8, 3.5)
    return t

def stock_slab(name, path, width, ledge=True):
    """A lifted part of the screen: a dark slab (bankset.slab) on a thin red ledge along its lower edge."""
    o = slab(name, path, width, thickness=.0028, radius_px=27, face_rough=.2)
    if ledge:
        h = o['h']; bpy.ops.mesh.primitive_cube_add(size=1); l = bpy.context.active_object; l.name = name + 'Ledge'
        l.scale = (width * .98, .0022, .0042); l.location = (0, -h / 2 - .0006, -.0012); l.parent = o
        bv = l.modifiers.new('bev', 'BEVEL'); bv.width = .0006; bv.segments = 3
        l.data.materials.append(mat(name + 'LedgeM', **{'Base Color': RED, 'Roughness': .35, 'Coat Weight': .5, 'Emission Color': RED, 'Emission Strength': .15}))
    return o
