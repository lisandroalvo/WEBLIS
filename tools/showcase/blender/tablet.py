"""Tablet for the showcase device library: an 11-inch-class slate with flat aluminium sides, micro-bevelled edges, a
black glass front with an even bezel and a front camera dot, and top/volume buttons. Units: metres. Portrait body
178.5 x 247.6 x 5.9 mm; display 158.0 x 210.7 mm (3:4, the 768 x 1024 css viewport of the tablet designs).
Root at the body centre; display faces +Z, portrait (+Y up). root['screen'] names the display object."""
import bpy
from phone import rr_mesh, mat, image_mat
from phone2 import _rr_prism, _bevel, _flat_sides

T = dict(w=.1785, h=.2476, d=.0059, r=.0128, sw=.1580, sh=.2107, sr=.0095)

def build_tablet(name='Tablet', screen=None, sequence=None, metal=(.62, .62, .63, 1), rough=.3):
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    d = T['d']; zt = d / 2
    alu = mat(name + 'Alu', **{'Base Color': metal, 'Metallic': 1.0, 'Roughness': rough, 'Anisotropic': .25})
    body = _rr_prism(name + 'Body', T['w'], T['h'], T['r'], -zt, zt - .0006); _bevel(body, .0009, 5); _flat_sides(body)
    body.data.materials.append(alu)
    glass = _rr_prism(name + 'Glass', T['w'] - .0006, T['h'] - .0006, T['r'] - .0003, zt - .0008, zt)
    _bevel(glass, .0005, 5, 30); _flat_sides(glass)
    glass.data.materials.append(mat(name + 'FrontGlass', **{'Base Color': (.003, .003, .0035, 1), 'Roughness': .015,
                                                             'Specular IOR Level': .5, 'Coat Weight': 1.0, 'Coat Roughness': .01}))
    disp = rr_mesh(name + 'Screen', T['sw'], T['sh'], T['sr'], zt + .00002)
    if screen:
        dm = image_mat(name + 'Display', screen, sequence=sequence, spec=.0, rough=.02)
        b = dm.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = .1; b.inputs['Coat Roughness'].default_value = .01
    else:
        dm = mat(name + 'DisplayOff', **{'Base Color': (0, 0, 0, 1), 'Roughness': .5, 'Coat Weight': .1})
    disp.data.materials.append(dm); bpy.context.collection.objects.link(disp)
    # front camera in the top bezel
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.0011, depth=.0002); cm = bpy.context.active_object
    cm.name = name + 'Cam'; cm.location = (0, (T['h'] + T['sh']) / 4, zt + .00005)
    cm.data.materials.append(mat(name + 'CamM', **{'Base Color': (.02, .02, .03, 1), 'Roughness': .1, 'Coat Weight': 1}))
    # top button and volume buttons, slightly proud of the band
    for x, y, sx, sy in ((T['w'] / 2 - .028, T['h'] / 2 + .0003, .016, .0009), (T['w'] / 2 + .0003, T['h'] / 2 - .036, .0009, .013),
                         (T['w'] / 2 + .0003, T['h'] / 2 - .052, .0009, .013)):
        bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.active_object; b.name = name + 'Btn'
        b.scale = (sx, sy, .0022); b.location = (x, y, -.0002)
        md = b.modifiers.new('bev', 'BEVEL'); md.width = .0004; md.segments = 4
        for p in b.data.polygons: p.use_smooth = True
        b.data.materials.append(alu); b.parent = root
    for o in (body, glass, disp, cm): o.parent = root
    root['screen'] = disp.name
    return root
