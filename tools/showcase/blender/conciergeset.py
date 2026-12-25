"""Volindo set: "evening concierge". A dark walnut desk at night in a hotel's back office, one warm brass desk lamp
as the key (a small, low, amber pool of light), a deep teal rim from behind (the sidebar gradient of the owner's
screens), charcoal everywhere else. The only metal is brushed brass, matching the app's gold buttons: a reception
bell and a key on an oval tag; a dark leather travel wallet (no text, no brand). All procedural, no third-party models.
Units: metres, desk top at z = 0.
  build_set(lamp=(-.42, .30, .34))       desk, back wall, lamp key, teal rim, soft top fill, reflection cards
  build_bell(name) -> root               build_wallet(name) -> obj          build_key(name) -> root
  brass(name, rough)                     the shared brushed brass material"""
import bpy, bmesh, math
from mathutils import Vector
from phone import mat, area
from phone2 import card_light

R = math.radians


def walnut(name='Walnut'):
    """Dark oiled walnut: long wavy grain along X, pores, a soft satin coat."""
    m = mat(name, **{'Base Color': (.075, .043, .026, 1), 'Roughness': .42, 'Coat Weight': .35, 'Coat Roughness': .22})
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.0, 9.0, 1.0)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Y'
    wv.inputs['Scale'].default_value = 7.0; wv.inputs['Distortion'].default_value = 9.0
    wv.inputs['Detail'].default_value = 4; wv.inputs['Detail Scale'].default_value = 1.6
    nt.links.new(mp.outputs['Vector'], wv.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); e = ramp.color_ramp.elements
    e[0].position, e[0].color = .25, (.040, .022, .013, 1); e[1].position, e[1].color = .85, (.115, .068, .040, 1)
    nt.links.new(wv.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    pore = nt.nodes.new('ShaderNodeTexNoise'); pore.inputs['Scale'].default_value = 900; pore.inputs['Detail'].default_value = 2
    nt.links.new(mp.outputs['Vector'], pore.inputs['Vector'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .0003
    nt.links.new(pore.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def brass(name='Brass', rough=.24):
    """Brushed brass, the colour of the app's gold buttons, with fine anisotropic brushing."""
    m = mat(name, **{'Base Color': (.86, .64, .30, 1), 'Metallic': 1.0, 'Roughness': rough, 'Anisotropic': .55})
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 60; n.inputs['Detail'].default_value = 6
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 40)
    tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = rough * .8; mr.inputs['To Max'].default_value = rough * 1.25
    nt.links.new(n.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], b.inputs['Roughness'])
    return m


def _plane(name, w, h, loc, rot, m):
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = (w, h, 1); o.location = loc; o.rotation_euler = rot; o.data.materials.append(m); return o


def build_set(lamp=(-.42, .30, .34), lamp_energy=26., rim=(.20, .62, .58), rim_energy=60., fill=5.):
    s = bpy.context.scene
    wt = s.world.node_tree; bg = wt.nodes['Background']; bg.inputs['Color'].default_value = (.020, .022, .024, 1)
    bg.inputs['Strength'].default_value = .5
    # the desk: a large walnut top with a softened front edge
    bpy.ops.mesh.primitive_cube_add(size=1); d = bpy.context.active_object; d.name = 'Desk'
    d.scale = (3.0, 1.6, .04); d.location = (0, .25, -.02); bpy.ops.object.transform_apply(location=True, scale=True)
    bv = d.modifiers.new('bev', 'BEVEL'); bv.width = .006; bv.segments = 4
    d.data.materials.append(walnut())
    # back wall far behind, charcoal plaster, catches the teal rim as a soft glow
    wall = mat('Wall', **{'Base Color': (.055, .058, .060, 1), 'Roughness': .9})
    _plane('Wall', 6, 3, (0, 1.35, 1.0), (R(90), 0, 0), wall)
    # key: the desk lamp, small and warm, low over the desk from camera-left (its shade is off frame)
    k = area('Lamp', lamp, (.0, .08, .0), .16, lamp_energy, (1.0, .74, .44), shape='DISK')
    k.data.spread = R(110)
    # teal rim from behind-right, grazing the laptop lid and the brass
    rl = area('Rim', (.55, 1.0, .42), (0, .1, .06), .9, rim_energy, rim); rl.visible_glossy = False
    # soft cool top fill so the charcoal UI and the shadow side never go flat black
    area('Top', (0, -.1, 1.3), (0, .1, 0), 1.4, fill, (.86, .90, 1.0)).visible_glossy = False
    # a warm pool on the wall behind the lamp side (the lamp's own spill)
    area('Spill', (-.9, .9, .5), (-.6, 1.35, .7), .8, 30, (1.0, .66, .36)).visible_glossy = False
    # reflection cards: long warm highlight along the lid and brass, a faint cool card overhead
    card_light('LampCard', (-.40, .22, .30), (0, .06, .05), .14, .14, 9, (1.0, .80, .55))
    card_light('TopCard', (.05, -.10, .85), (0, .05, 0), .9, .18, 1.0, (.85, .9, 1.0))
    card_light('EdgeR', (.48, -.20, .22), (0, .05, .05), .05, .7, 5, (.75, .95, .92))
    # warm cards low and wide around the front of the desk: something for polished brass to mirror (a dark room
    # alone turns a brass dome black)
    card_light('BrassL', (-.55, -.45, .16), (-.25, -.10, .03), .35, .12, 3.5, (1.0, .78, .5))
    card_light('BrassR', (.50, -.50, .18), (.25, -.10, .03), .35, .12, 2.5, (1.0, .86, .66))
    return k


def _lathe(name, prof, segs=72):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); rings = []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in prof])
    for i in range(segs):
        a_, b_ = rings[i], rings[(i + 1) % segs]
        for j in range(len(prof) - 1): bm.faces.new((a_[j], b_[j], b_[j + 1], a_[j + 1]))
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for p in o.data.polygons: p.use_smooth = True
    return o


def build_bell(name='Bell', s=1.0):
    """A reception bell: dark lacquered base disc, polished brass dome, a small plunger on top."""
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    base = _lathe(name + 'Base', [(0, 0), (.040 * s, 0), (.043 * s, .003 * s), (.043 * s, .010 * s), (.040 * s, .013 * s),
                                  (.032 * s, .0135 * s), (0, .0135 * s)])
    base.data.materials.append(mat(name + 'Lacq', **{'Base Color': (.012, .010, .009, 1), 'Roughness': .18, 'Coat Weight': .8}))
    dome = []
    for i in range(25):
        a = R(90) * i / 24; dome.append((.034 * s * math.cos(a), .014 * s + .026 * s * math.sin(a)))
    dome = [(.035 * s, .0135 * s)] + dome + [(0, .0402 * s)]
    d = _lathe(name + 'Dome', dome); d.data.materials.append(brass(name + 'Brass', .12))
    pl = _lathe(name + 'Plunger', [(0, .040 * s), (.003 * s, .040 * s), (.003 * s, .047 * s), (.0055 * s, .048 * s),
                                    (.0055 * s, .0505 * s), (0, .051 * s)])
    pl.data.materials.append(brass(name + 'Brass2', .18))
    for o in (base, d, pl):
        o.parent = root; o.modifiers.new('sub', 'SUBSURF').levels = 1
    return root


def build_wallet(name='Wallet', w=.105, h=.145, t=.011):
    """A closed leather travel wallet lying flat: dark tan pebbled leather, a stitched edge, no text."""
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = (w, h, t); o.location = (0, 0, t / 2); bpy.ops.object.transform_apply(location=True, scale=True)
    bv = o.modifiers.new('bev', 'BEVEL'); bv.width = .0035; bv.segments = 6
    m = mat(name + 'Leather', **{'Base Color': (.16, .085, .045, 1), 'Roughness': .55, 'Sheen Weight': .25, 'Coat Weight': .15})
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    v = nt.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 700
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25; bp.inputs['Distance'].default_value = .0004
    nt.links.new(v.outputs['Distance'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    o.data.materials.append(m)
    # stitching: a thin raised line inset from the edge on the top face
    st = mat(name + 'Stitch', **{'Base Color': (.55, .42, .26, 1), 'Roughness': .7})
    for (sx, sy, lx, ly) in ((w - .012, .0012, 0, h / 2 - .006), (w - .012, .0012, 0, -h / 2 + .006),
                             (.0012, h - .012, w / 2 - .006, 0), (.0012, h - .012, -w / 2 + .006, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1); c = bpy.context.active_object; c.name = name + 'St'
        c.scale = (sx, sy, .0004); c.location = (lx, ly, t + .0001); c.data.materials.append(st); c.parent = o
    return o


def build_key(name='Key'):
    """A brass room key on an oval brass tag (plain, no hotel name or number)."""
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    br = brass(name + 'Brass', .2)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1, depth=.003); tag = bpy.context.active_object; tag.name = name + 'Tag'
    tag.scale = (.034, .021, 1); tag.location = (0, 0, .0015); bpy.ops.object.transform_apply(scale=True)
    tb = tag.modifiers.new('bev', 'BEVEL'); tb.width = .0008; tb.segments = 3
    tag.data.materials.append(br); tag.parent = root
    bpy.ops.mesh.primitive_torus_add(major_radius=.008, minor_radius=.0012); ring = bpy.context.active_object
    ring.name = name + 'Ring'; ring.location = (.040, 0, .0012); ring.data.materials.append(br); ring.parent = root
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=.0026, depth=.050); sh = bpy.context.active_object
    sh.name = name + 'Shaft'; sh.rotation_euler = (0, R(90), 0); sh.location = (.075, 0, .0026)
    sh.data.materials.append(br); sh.parent = root
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.0075, depth=.0028); bow = bpy.context.active_object
    bow.name = name + 'Bow'; bow.location = (.050, 0, .0014); bow.data.materials.append(br); bow.parent = root
    for i, (x, hgt) in enumerate(((.090, .005), (.095, .0035), (.099, .006))):
        bpy.ops.mesh.primitive_cube_add(size=1); bit = bpy.context.active_object; bit.name = name + 'Bit'
        bit.scale = (.003, hgt, .0026); bit.location = (x, -.003 - hgt / 2, .0026); bit.data.materials.append(br); bit.parent = root
    return root
