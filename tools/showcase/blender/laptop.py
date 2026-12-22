"""Laptop for the showcase device library: 16:9 display (the screen texture is a browser-height screen plus a
neutral browser bar, see common/laptop_screen.py), aluminium unibody, black glass bezel, keyboard and trackpad.
Units: metres. Body 322 x 222 mm; display 296 x 166.5 mm.
Root sits on the table at the centre of the base's footprint, front edge towards -Y (camera side).
The lid is a child empty pivoting at the hinge: root['lid'] names it; rotation_euler.x = 70 deg is 110 deg open."""
import bpy, math
from phone import rr_mesh, mat, image_mat
from phone2 import _rr_prism, _bevel, _flat_sides

L = dict(w=.322, d=.222, t=.0135, r=.011, lid_t=.0052, sw=.296, sh=.1665, top=.0095, bot=.0165)

def build_laptop(name='Laptop', screen=None, sequence=None, open_deg=110, metal=(.78, .79, .81, 1), rough=.33,
                 keys=(.025, .026, .028, 1)):
    w, d, t = L['w'], L['d'], L['t']
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    alu = mat(name + 'Alu', **{'Base Color': metal, 'Metallic': 1.0, 'Roughness': rough, 'Anisotropic': .3})
    # base: slab with softened edges and a soft-touch underside
    base = _rr_prism(name + 'Base', w, d, L['r'], 0, t); _bevel(base, .0016, 5); _flat_sides(base)
    base.data.materials.append(alu); base.parent = root
    # keyboard well: a shallow dark tray with keys; trackpad in front of it
    well = rr_mesh(name + 'Well', .276, .108, .004, t + .00003)
    bpy.context.collection.objects.link(well); well.location.y = .034; well.parent = root
    well.data.materials.append(mat(name + 'WellM', **{'Base Color': (.16, .16, .17, 1), 'Roughness': .55}))
    km = mat(name + 'Key', **{'Base Color': keys, 'Roughness': .62, 'Specular IOR Level': .3})
    kw, kg = .0158, .0036
    for row in range(6):
        y = .034 + .108 / 2 - .009 - row * (.0158 + kg) - (.002 if row else 0)
        h = .0085 if row == 0 else kw
        cols = 14 if row < 5 else 9
        for c in range(cols):
            if row == 5:   # bottom row: space bar in the middle
                widths = [kw] * 4 + [.081] + [kw] * 4
                x0 = -sum(widths) / 2 - kg * (len(widths) - 1) / 2
                x = x0 + sum(widths[:c]) + kg * c + widths[c] / 2; ww = widths[c]
            else:
                x = -(cols * kw + (cols - 1) * kg) / 2 + c * (kw + kg) + kw / 2; ww = kw
            bpy.ops.mesh.primitive_cube_add(size=1); k = bpy.context.active_object; k.name = name + 'K'
            k.scale = (ww, h, .0012); k.location = (x, y, t + .0007); k.parent = root
            b = k.modifiers.new('bev', 'BEVEL'); b.width = .0009; b.segments = 3
            k.data.materials.append(km)
    pad = rr_mesh(name + 'Pad', .118, .072, .006, t + .00004); bpy.context.collection.objects.link(pad)
    pad.location.y = -.062; pad.parent = root
    pad.data.materials.append(mat(name + 'PadM', **{'Base Color': metal, 'Metallic': 1.0, 'Roughness': .22}))
    # lid: pivots at the hinge on the base's back edge
    hinge = bpy.data.objects.new(name + 'Hinge', None); bpy.context.collection.objects.link(hinge)
    hinge.parent = root; hinge.location = (0, d / 2 - .004, t + .0006); hinge.rotation_mode = 'XYZ'
    hinge.rotation_euler.x = math.radians(180 - open_deg)
    lh = L['bot'] + L['sh'] + L['top']; lt = L['lid_t']
    lid = _rr_prism(name + 'Lid', w, lh, L['r'], -lt, 0); _bevel(lid, .0012, 4); _flat_sides(lid)
    lid.location = (0, lh / 2, 0); lid.parent = hinge; lid.data.materials.append(alu)
    # front: black glass over the whole inner face (the bezel), display on top of it
    glass = rr_mesh(name + 'Glass', w - .004, lh - .004, L['r'] - .002, .00012); bpy.context.collection.objects.link(glass)
    glass.location = (0, lh / 2, 0); glass.parent = hinge
    glass.data.materials.append(mat(name + 'GlassM', **{'Base Color': (.004, .004, .005, 1), 'Roughness': .03,
                                                        'Coat Weight': 1.0, 'Coat Roughness': .02}))
    disp = rr_mesh(name + 'Screen', L['sw'], L['sh'], .0015, .00026); bpy.context.collection.objects.link(disp)
    disp.location = (0, L['bot'] + L['sh'] / 2, 0); disp.parent = hinge
    if screen:
        dm = image_mat(name + 'Display', screen, sequence=sequence, spec=.0, rough=.03)
        b = dm.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = .12; b.inputs['Coat Roughness'].default_value = .02
    else:
        dm = mat(name + 'Off', **{'Base Color': (0, 0, 0, 1), 'Roughness': .4})
    disp.data.materials.append(dm)
    # rubber hinge cylinder
    bpy.ops.mesh.primitive_cylinder_add(radius=.0042, depth=w - .07, rotation=(0, math.radians(90), 0))
    cyl = bpy.context.active_object; cyl.name = name + 'HingeBar'; cyl.parent = hinge
    cyl.data.materials.append(mat(name + 'HingeM', **{'Base Color': (.05, .05, .055, 1), 'Roughness': .5}))
    for p in cyl.data.polygons: p.use_smooth = True
    root['lid'] = hinge.name; root['screen'] = disp.name
    return root
