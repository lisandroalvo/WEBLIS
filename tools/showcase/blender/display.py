"""Desktop display for the showcase device library: a 27-inch-class 16:9 display, a thin slab with an even black
glass border and a satin aluminium back, on a single bent aluminium arm and a flat foot. Units: metres.
Body 614 x 358 x 11 mm; display 582 x 327.4 mm (16:9). Root sits on the table at the foot's centre; the display faces
-Y (camera side), tilted back TILT degrees. root['panel'] names the panel empty (display plane local: +X right,
+Y up, +Z out of the glass, centre at the display centre); root['screen'] names the display object."""
import bpy, math
from mathutils import Vector
from phone import rr_mesh, mat, image_mat
from phone2 import _rr_prism, _bevel, _flat_sides

D = dict(w=.614, h=.358, d=.011, r=.012, sw=.582, sh=.3274, sr=.004, cz=.300, tilt=5.0)

def build_display(name='Display', screen=None, sequence=None, metal=(.66, .66, .67, 1), rough=.34):
    R = math.radians
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    panel = bpy.data.objects.new(name + 'Panel', None); bpy.context.collection.objects.link(panel)
    panel.parent = root; panel.location = (0, 0, D['cz']); panel.rotation_euler = (R(90 - D['tilt']), 0, 0)
    alu = mat(name + 'Alu', **{'Base Color': metal, 'Metallic': 1.0, 'Roughness': rough, 'Anisotropic': .2})
    zt = D['d'] / 2
    body = _rr_prism(name + 'Body', D['w'], D['h'], D['r'], -zt, zt - .0007); _bevel(body, .0012, 5); _flat_sides(body)
    body.data.materials.append(alu)
    glass = _rr_prism(name + 'Glass', D['w'] - .0008, D['h'] - .0008, D['r'] - .0004, zt - .0009, zt)
    _bevel(glass, .0006, 5, 30); _flat_sides(glass)
    glass.data.materials.append(mat(name + 'FrontGlass', **{'Base Color': (.003, .003, .0035, 1), 'Roughness': .02,
                                                             'Specular IOR Level': .5, 'Coat Weight': 1.0, 'Coat Roughness': .01}))
    disp = rr_mesh(name + 'Screen', D['sw'], D['sh'], D['sr'], zt + .00002)
    if screen:
        dm = image_mat(name + 'DisplayM', screen, sequence=sequence, spec=.0, rough=.02)
        b = dm.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = .1; b.inputs['Coat Roughness'].default_value = .01
    else:
        dm = mat(name + 'DisplayOff', **{'Base Color': (0, 0, 0, 1), 'Roughness': .5, 'Coat Weight': .1})
    disp.data.materials.append(dm); bpy.context.collection.objects.link(disp)
    for o in (body, glass, disp): o.parent = panel
    # stand: a flat foot and one bent arm from the foot's back to the middle of the panel's back
    foot = _rr_prism(name + 'Foot', .20, .17, .012, 0, .006); _bevel(foot, .0015, 4); _flat_sides(foot)
    foot.location = (0, .045, 0); foot.data.materials.append(alu); foot.parent = root
    bpy.context.view_layer.update()
    top = Vector((0, zt + .004, D['cz'] - .02))                    # the arm meets the panel's back a little below centre
    top = Vector((0, math.sin(R(D['tilt'])) * .0 + zt + .004, D['cz'] - .02))
    bot = Vector((0, .118, .006))
    mid = (top + bot) / 2; ln = (top - bot).length
    bpy.ops.mesh.primitive_cube_add(size=1); arm = bpy.context.active_object; arm.name = name + 'Arm'
    arm.scale = (.15, .010, ln); arm.location = mid
    arm.rotation_euler = (math.atan2(-(top.y - bot.y), top.z - bot.z) * -1, 0, 0)
    arm.rotation_euler = ((top - bot).to_track_quat('Z', 'Y').to_euler())
    md = arm.modifiers.new('bev', 'BEVEL'); md.width = .003; md.segments = 5
    for p in arm.data.polygons: p.use_smooth = True
    arm.data.materials.append(alu); arm.parent = root
    root['panel'] = panel.name; root['screen'] = disp.name
    return root

def display_point(root, px, py, tw, th, z=0.):
    """Display texture px (y down) -> world point; z is metres out of the glass."""
    panel = bpy.data.objects[root['panel']]
    return panel.matrix_world @ Vector(((px / tw - .5) * D['sw'], (.5 - py / th) * D['sh'], D['d'] / 2 + .0002 + z))
