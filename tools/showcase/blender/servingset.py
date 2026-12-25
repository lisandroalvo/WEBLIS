"""Second Servings set: "a second helping". A seamless sweep in the app's own page aqua, a low coral serving
pedestal (the app's coral bar and round add button) that the phone is served on, and soft late-morning sun with a
warm key and aqua bounce. Props are the owner's own illustrations and cards, cut out of the screens (layers_s.py)
as thin die-cut pieces that follow their silhouettes; the check disc of "Food listed!" becomes a coin.
Units: metres."""
import bpy, bmesh, math
from mathutils import Vector
from phone import rr_mesh, mat, area
from phone2 import _rr_prism, _bevel, card_light
from bankset import sweep

R = math.radians
AQUA = (.50, .90, .93, 1)          # (205, 253, 255) in linear light, a touch deeper so the sweep reads as colour
CORAL = (.78, .22, .10, 1)         # (214, 109, 70)

def pedestal(r=.098, h=.014, name='Pedestal'):
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=r, depth=h, location=(0, 0, h / 2))
    o = bpy.context.active_object; o.name = name
    m = o.modifiers.new('bev', 'BEVEL'); m.width = .0035; m.segments = 6; m.limit_method = 'ANGLE'
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(mat(name + 'M', **{'Base Color': CORAL, 'Roughness': .55, 'Specular IOR Level': .4, 'Coat Weight': .15, 'Coat Roughness': .3}))
    o['top'] = h
    return o

EDGE = float(__import__('os').environ.get('EDGE', 7))

def build_set(sun_elev=50., sun_azim=-38., energy=2.6, angle=7., fill=9., back_y=.42, ped=True):
    s = bpy.context.scene
    wt = s.world.node_tree; bg = wt.nodes['Background']; bg.inputs['Color'].default_value = (.70, .93, .96, 1)
    bg.inputs['Strength'].default_value = .24
    sw = sweep(base=AQUA, rough=.85); sw.location = (0, back_y - .55, 0)
    sw.modifiers.new('Smooth', 'SUBSURF').levels = 2; sw.modifiers['Smooth'].render_levels = 2   # no stepped sun terminator on the curve
    sw.shadow_terminator_geometry_offset = .3; sw.visible_shadow = False   # the sweep casts no shadow on itself: no hard band across the floor
    TS = Vector((math.cos(R(sun_elev)) * math.sin(R(sun_azim)), math.cos(R(sun_elev)) * math.cos(R(sun_azim)), math.sin(R(sun_elev))))
    l = bpy.data.lights.new('Sun', 'SUN'); l.energy = energy; l.angle = R(angle); l.color = (1, .94, .84)
    sun = bpy.data.objects.new('Sun', l); bpy.context.collection.objects.link(sun)
    if __import__('os').environ.get('SUNSPEC', '1') == '0': sun.visible_glossy = False   # films: the sun's glint on the glass blooms into a white blob in low close-ups
    sun.rotation_euler = (-TS).to_track_quat('-Z', 'Y').to_euler(); sun['dir'] = tuple(TS)
    area('Overhead', (0, -.2, 1.2), (0, 0, 0), 1.8, fill, (.96, 1, 1)).visible_glossy = False
    area('Bounce', (.9, -.7, .25), (0, 0, .05), 1.2, 5, (.75, .98, 1.0)).visible_glossy = False
    area('WallFill', (0, -1.3, .45), (0, back_y + .3, .45), 2.2, 13, (1, 1, 1)).visible_glossy = False
    card_light('TopCard', (0, -.1, .9), (0, 0, 0), 1.0, .25, 1.2)
    card_light('EdgeL', (-.45, -.25, .22), (0, 0, .03), .05, .9, EDGE)   # EDGE: the films use 2.2 (env); a full-strength card
    card_light('EdgeR', (.45, -.18, .25), (0, 0, .03), .05, .9, EDGE * .86)   # reads as a white smudge on the glass in low close-ups
    return pedestal() if ped else None

def diecut(name, path, width, thickness=.0011, layers=5, edge=(.92, .95, .95, 1)):
    """A part of the screen as a thin die-cut piece: the artwork on top (emitted at its own colours under a soft
    coat), and a pale edge built from stacked copies of the same silhouette, so the edge follows the outline."""
    img = bpy.data.images.load(path); w_px, h_px = img.size; h = width * h_px / w_px
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    def plane(nm, z, m):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, z)); o = bpy.context.active_object; o.name = nm
        o.scale = (width, h, 1); bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m); o.parent = root; return o
    def tex_mat(nm, emit):
        m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
        tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Cubic'; tx.extension = 'CLIP'
        if emit:
            b.inputs['Base Color'].default_value = (0, 0, 0, 1); nt.links.new(tx.outputs['Color'], b.inputs['Emission Color'])
            b.inputs['Emission Strength'].default_value = 1.0; b.inputs['Roughness'].default_value = .25
            b.inputs['Coat Weight'].default_value = .2; b.inputs['Coat Roughness'].default_value = .1
        else:
            b.inputs['Base Color'].default_value = edge; b.inputs['Roughness'].default_value = .6
        nt.links.new(tx.outputs['Alpha'], b.inputs['Alpha'])
        try: m.surface_render_method = 'DITHERED'
        except Exception: pass
        return m
    top = tex_mat(name + 'Top', True); side = tex_mat(name + 'Edge', False)
    plane(name + 'Face', 0.0, top)
    for i in range(1, layers + 1): plane(name + 'E%d' % i, -thickness * i / layers, side)
    root['h'] = h; root['w'] = width
    return root

def coin(name, path, diameter, thickness=.004, side=(.05, .22, .62, 1)):
    """The 'Food listed!' check disc as a coin: the original disc artwork on the face, a blue rim."""
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=diameter / 2, depth=thickness, location=(0, 0, -thickness / 2))
    body = bpy.context.active_object; body.name = name + 'Body'
    m = body.modifiers.new('bev', 'BEVEL'); m.width = .0008; m.segments = 5; m.limit_method = 'ANGLE'
    for p in body.data.polygons: p.use_smooth = True
    body.data.materials.append(mat(name + 'Rim', **{'Base Color': side, 'Roughness': .3, 'Coat Weight': .6, 'Coat Roughness': .08}))
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=diameter / 2 - .0004, fill_type='NGON', location=(0, 0, .00004))
    face = bpy.context.active_object; face.name = name + 'Face'
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.cube_project(cube_size=1.0); bpy.ops.object.mode_set(mode='OBJECT')
    # planar UVs from the vertex positions (the circle's bounds map to the square disc image)
    me = face.data; uv = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co; uv[li].uv = (v.x / diameter + .5, v.y / diameter + .5)
    fm = bpy.data.materials.new(name + 'FaceM'); fm.use_nodes = True; nt = fm.node_tree; b = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(path); tx.interpolation = 'Cubic'
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); nt.links.new(tx.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1.0; b.inputs['Coat Weight'].default_value = .5; b.inputs['Coat Roughness'].default_value = .05
    face.data.materials.append(fm)
    for o in (body, face): o.parent = root
    return root
