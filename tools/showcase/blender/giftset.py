"""Gifts for Good tabletop: linen cloth in late-afternoon window light, with the kind of hand-made goods the platform
sells (a glazed mug, a woven bowl) and a kraft gift box tied with cotton ribbon whose lid pivots open.
All procedural (no third-party models). Units: metres, table top at z = 0.
  build_set(sun_elev=20, sun_azim=-50)          linen, window sun with a 3x2 pane gobo, warm fill, cool bounce
  build_box(name, w, d, h) -> root               root['lid'] names the lid pivot (rotate X, negative opens to the back)
  build_mug(name), build_bowl(name), build_tag(name)"""
import bpy, bmesh, math
from mathutils import Vector
from phone import mat, area
from phone2 import card_light

R = math.radians

def _noise_bump(m, scale, strength, distance=.0015, detail=8):
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = distance
    nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal']); return n, bp

def linen(name='Linen', base=(.73, .66, .56, 1)):
    """Plain-weave linen: two crossing wave bands make the weave, slub noise breaks it up, a faint warm variation."""
    m = mat(name, **{'Base Color': base, 'Roughness': .88, 'Sheen Weight': .35, 'Sheen Tint': (1, .95, .88, 1)})
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord')
    waves = []
    for axis in ('X', 'Y'):
        w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = axis
        w.inputs['Scale'].default_value = 900; w.inputs['Distortion'].default_value = 1.6; w.inputs['Detail'].default_value = 1
        nt.links.new(tc.outputs['Object'], w.inputs['Vector']); waves.append(w)
    mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY'
    nt.links.new(waves[0].outputs['Fac'], mx.inputs[0]); nt.links.new(waves[1].outputs['Fac'], mx.inputs[1])
    slub = nt.nodes.new('ShaderNodeTexNoise'); slub.inputs['Scale'].default_value = 60; slub.inputs['Detail'].default_value = 6
    nt.links.new(tc.outputs['Object'], slub.inputs['Vector'])
    add = nt.nodes.new('ShaderNodeMath'); add.operation = 'ADD'; nt.links.new(mx.outputs[0], add.inputs[0])
    sl = nt.nodes.new('ShaderNodeMath'); sl.operation = 'MULTIPLY'; sl.inputs[1].default_value = .35
    nt.links.new(slub.outputs['Fac'], sl.inputs[0]); nt.links.new(sl.outputs[0], add.inputs[1])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .32; bp.inputs['Distance'].default_value = .0006
    nt.links.new(add.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    var = nt.nodes.new('ShaderNodeTexNoise'); var.inputs['Scale'].default_value = 3.0; nt.links.new(tc.outputs['Object'], var.inputs['Vector'])
    mc = nt.nodes.new('ShaderNodeMix'); mc.data_type = 'RGBA'; mc.inputs['A'].default_value = base
    mc.inputs['B'].default_value = tuple(c * .9 for c in base[:3]) + (1,)
    nt.links.new(var.outputs['Fac'], mc.inputs['Factor']); nt.links.new(mc.outputs['Result'], b.inputs['Base Color'])
    return m

def kraft(name='Kraft', base=(.50, .35, .21, 1)):
    m = mat(name, **{'Base Color': base, 'Roughness': .9}); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n, _ = _noise_bump(m, 900, .12, .0004, 3)
    fib = nt.nodes.new('ShaderNodeTexNoise'); fib.inputs['Scale'].default_value = 160; fib.inputs['Detail'].default_value = 10
    mc = nt.nodes.new('ShaderNodeMix'); mc.data_type = 'RGBA'; mc.inputs['A'].default_value = base
    mc.inputs['B'].default_value = tuple(min(1, c * 1.18) for c in base[:3]) + (1,)
    nt.links.new(fib.outputs['Fac'], mc.inputs['Factor']); nt.links.new(mc.outputs['Result'], b.inputs['Base Color'])
    return m

def _rbox(name, w, d, h, z0, bev, m, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = (w, d, h); o.location = (0, 0, z0 + h / 2); bpy.ops.object.transform_apply(location=True, scale=True)
    b = o.modifiers.new('bev', 'BEVEL'); b.width = bev; b.segments = 3
    o.data.materials.append(m)
    if parent: o.parent = parent
    return o

def build_box(name='Gift', w=.17, d=.13, h=.085, lid_h=.026, ribbon=(.90, .86, .78, 1)):
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    km = kraft(name + 'Kraft'); rib = mat(name + 'Rib', **{'Base Color': ribbon, 'Roughness': .72, 'Sheen Weight': .6})
    inner = mat(name + 'In', **{'Base Color': (.86, .83, .78, 1), 'Roughness': .85})
    body = _rbox(name + 'Body', w, d, h - .004, 0, .0012, km, root)
    # an open top: a thin cream liner inset into the body (visible when the lid lifts)
    liner = _rbox(name + 'Liner', w - .008, d - .008, .002, h - .0055, .0006, inner, root)
    # tissue: a crumpled cream sheet poking up inside
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=24, y_subdivisions=18, size=1); t = bpy.context.active_object; t.name = name + 'Tissue'
    t.scale = (w - .012, d - .012, 1); bpy.ops.object.transform_apply(scale=True)
    for v in t.data.vertices:
        r = (abs(v.co.x) / (w / 2)) ** 2 + (abs(v.co.y) / (d / 2)) ** 2
        v.co.z = h - .014 + .0105 * max(0, 1 - r) + .0028 * math.sin(v.co.x * 260) * math.cos(v.co.y * 210)
    t.modifiers.new('sub', 'SUBSURF').levels = 1
    t.data.materials.append(mat(name + 'TissueM', **{'Base Color': (.93, .90, .85, 1), 'Roughness': .6, 'Transmission Weight': .15}))
    t.parent = root
    for p in t.data.polygons: p.use_smooth = True
    # lid on a hinge empty at the back top edge
    hinge = bpy.data.objects.new(name + 'Hinge', None); bpy.context.collection.objects.link(hinge)
    hinge.parent = root; hinge.location = (0, d / 2 + .002, h - .004); hinge.rotation_mode = 'XYZ'
    lid = _rbox(name + 'Lid', w + .006, d + .006, lid_h, 0, .0014, km, hinge)
    lid.location = (0, -(d + .006) / 2, -(lid_h - .006))
    # cotton ribbon crossing the lid and running down the sides, a flat bow on top
    for i, (sw, sd) in enumerate(((w + .0075, .014), (.014, d + .0075))):
        r = _rbox(name + 'Rib%d' % i, sw, sd, lid_h + .0006, 0, .0003, rib, hinge)
        r.location = (0, -(d + .006) / 2, -(lid_h - .006) - .0003)
    # a flat knot where the ribbons cross, and two tails lying on the lid
    k = _rbox(name + 'Knot', .022, .016, .006, 0, .0018, rib, hinge); k.location = (0, -(d + .006) / 2, .0055)
    for s_ in (-1, 1):
        t_ = _rbox(name + 'Tail', .052, .013, .0012, 0, .0004, rib, hinge)
        t_.location = (s_ * .024, -(d + .006) / 2 - s_ * .012, .0058); t_.rotation_euler = (0, 0, R(-32 * s_))
    root['lid'] = hinge.name
    return root

def build_tag(name='Tag', w=.07, h=.045):
    """A cream story card, plain (no invented copy), with a punched hole."""
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = name
    o.scale = (w, h, .0006); bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new('bev', 'BEVEL'); b.width = .0003; b.segments = 2
    m = mat(name + 'M', **{'Base Color': (.95, .92, .86, 1), 'Roughness': .8}); _noise_bump(m, 1400, .05, .0002, 3)
    o.data.materials.append(m); return o

def build_mug(name='Mug', glaze=(.36, .48, .44, 1)):
    """A thrown mug: slightly irregular profile, glossy glaze with a raw clay foot."""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    prof = [(.0, .0), (.034, .0), (.036, .004), (.037, .03), (.039, .07), (.0405, .088), (.0385, .089), (.0365, .087),
            (.035, .07), (.033, .03), (.031, .008), (.0, .008)]
    rings = []
    for i in range(64):
        a = 2 * math.pi * i / 64; wob = 1 + .012 * math.sin(a * 3 + .7)
        rings.append([bm.verts.new((r * wob * math.cos(a), r * wob * math.sin(a), z)) for r, z in prof])
    for i in range(64):
        a_, b_ = rings[i], rings[(i + 1) % 64]
        for j in range(len(prof) - 1): bm.faces.new((a_[j], b_[j], b_[j + 1], a_[j + 1]))
    bm.to_mesh(me); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for p in o.data.polygons: p.use_smooth = True
    o.modifiers.new('sub', 'SUBSURF').levels = 1
    g = mat(name + 'Glaze', **{'Base Color': glaze, 'Roughness': .14, 'Coat Weight': .6, 'Coat Roughness': .08})
    _noise_bump(g, 40, .08, .001, 4); o.data.materials.append(g)
    bpy.ops.mesh.primitive_torus_add(major_radius=.022, minor_radius=.0055, major_segments=40, minor_segments=12)
    h = bpy.context.active_object; h.name = name + 'Handle'; h.rotation_euler = (R(90), 0, 0); h.scale = (.75, 1, 1)
    h.location = (.044, 0, .048); h.parent = o; h.data.materials.append(g)
    for p in h.data.polygons: p.use_smooth = True
    return o

def build_bowl(name='Bowl', straw=(.62, .46, .27, 1)):
    """A shallow coiled-straw bowl: lathe profile with coil ridges and a woven bump."""
    me = bpy.data.meshes.new(name); bm = bmesh.new(); prof = []
    for k in range(15):
        t = k / 14; prof.append((.03 + .085 * math.sin(t * math.pi / 2), .045 * (1 - math.cos(t * math.pi / 2)) + .003))
    inner = [(r - .006, z + .002) for r, z in reversed(prof)]
    prof = [(0, 0)] + prof + inner + [(0, .006)]
    rings = []
    for i in range(72):
        a = 2 * math.pi * i / 72
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in prof])
    for i in range(72):
        a_, b_ = rings[i], rings[(i + 1) % 72]
        for j in range(len(prof) - 1): bm.faces.new((a_[j], b_[j], b_[j + 1], a_[j + 1]))
    bm.to_mesh(me); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for p in o.data.polygons: p.use_smooth = True
    m = mat(name + 'Straw', **{'Base Color': straw, 'Roughness': .78, 'Sheen Weight': .3})
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord')
    w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'RINGS'; w.rings_direction = 'Z'; w.inputs['Scale'].default_value = 60
    w.inputs['Distortion'].default_value = 2.2; nt.links.new(tc.outputs['Object'], w.inputs['Vector'])
    st = nt.nodes.new('ShaderNodeTexWave'); st.wave_type = 'BANDS'; st.bands_direction = 'Z'; st.inputs['Scale'].default_value = 140
    nt.links.new(tc.outputs['Object'], st.inputs['Vector'])
    mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY'
    nt.links.new(w.outputs['Fac'], mx.inputs[0]); nt.links.new(st.outputs['Fac'], mx.inputs[1])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .0015
    nt.links.new(mx.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    mc = nt.nodes.new('ShaderNodeMix'); mc.data_type = 'RGBA'; mc.inputs['A'].default_value = straw
    mc.inputs['B'].default_value = tuple(c * .72 for c in straw[:3]) + (1,)
    nt.links.new(w.outputs['Fac'], mc.inputs['Factor']); nt.links.new(mc.outputs['Result'], b.inputs['Base Color'])
    o.data.materials.append(m); return o

def build_set(sun_elev=20., sun_azim=-50., energy=7.5, world=(.92, .84, .74), world_strength=.30):
    """Linen-covered table, a low warm sun through a six-pane window (gobo), warm room fill, cool bounce from the
    window side. Returns the sun object."""
    s = bpy.context.scene
    wt = s.world.node_tree; bg = wt.nodes['Background']; bg.inputs['Color'].default_value = (*world, 1)
    bg.inputs['Strength'].default_value = world_strength
    bpy.ops.mesh.primitive_plane_add(size=8); t = bpy.context.active_object; t.name = 'Table'
    t.data.materials.append(linen())
    # a warm plaster wall behind the table, so the background is a soft room, not a horizon; it casts no shadow
    # (the sun comes through the window from behind it)
    bpy.ops.mesh.primitive_plane_add(size=1); w = bpy.context.active_object; w.name = 'Wall'
    w.scale = (9, 3.2, 1); w.rotation_euler = (R(90), 0, 0); w.location = (0, 1.35, 1.5)
    w.visible_shadow = False
    w.data.materials.append(mat('Plaster', **{'Base Color': (.70, .62, .53, 1), 'Roughness': .92}))
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); bpy.context.collection.objects.link(sun)
    sun.data.energy = energy; sun.data.angle = R(1.4); sun.data.color = (1, .80, .60)
    TS = Vector((math.cos(R(sun_elev)) * math.sin(R(sun_azim)), math.cos(R(sun_elev)) * math.cos(R(sun_azim)), math.sin(R(sun_elev))))
    LD = -TS                                   # toward the sun (azimuth from +Y towards +X) / direction light travels
    sun.rotation_euler = LD.to_track_quat('-Z', 'Y').to_euler()
    # window gobo: a frame with 3 x 2 panes, mullions .04 m, placed up-sun; invisible to the camera
    bm = bmesh.new()
    def rect(x0, y0, x1, y1): bm.faces.new([bm.verts.new((x, y, 0)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))])
    S, ww, hh, mu = 6, .62, .46, .028
    rect(-S, -S, S, -hh / 2); rect(-S, hh / 2, S, S); rect(-S, -hh / 2, -ww / 2, hh / 2); rect(ww / 2, -hh / 2, S, hh / 2)
    for k in (-1, 1): rect(k * ww / 6 - mu / 2, -hh / 2, k * ww / 6 + mu / 2, hh / 2)
    rect(-ww / 2, -mu / 2, ww / 2, mu / 2)
    me = bpy.data.meshes.new('Win'); bm.to_mesh(me); win = bpy.data.objects.new('Win', me); bpy.context.collection.objects.link(win)
    win.visible_camera = win.visible_glossy = False; win.rotation_mode = 'QUATERNION'
    win.rotation_quaternion = LD.to_track_quat('Z', 'Y'); win.location = Vector((0, .05, 0)) + TS * 1.4
    area('RoomFill', (.8, -1.2, 1.1), (0, 0, .05), 2.0, 11, (1, .86, .70)).visible_glossy = False
    area('Bounce', (-1.2, .6, .5), (0, 0, .05), 1.2, 10, (.80, .86, 1.0)).visible_glossy = False
    card_light('TopCard', (0, -.1, .95), (0, 0, 0), 1.0, .35, 1.2, (1, .94, .86))
    card_light('SideCard', (-.7, -.45, .4), (0, 0, .05), .6, .45, 1.4, (1, .92, .82))
    return sun
