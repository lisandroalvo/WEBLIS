"""Dimensional Travelers graphics, built from shapes the app itself uses (no generated art):
- pin_icon: the map pin of App 14 (orange teardrop with a round hole), extruded like a 3D icon.
- app_globe: the app icon of the 'Intro 2' screen (blue globe with meridians and the orange arrow swoosh)."""
import bpy, math
from mathutils import Vector
from phone import mat

ORANGE = (.62, .12, .005, 1)      # the app's pin orange in linear RGB, kept deep so lit faces stay orange, not yellow

def _curve_obj(name, splines, extrude, bevel, res=24):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = extrude; cu.bevel_depth = bevel; cu.bevel_resolution = 6; cu.resolution_u = res
    for pts in splines:
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
        for p, (x, y) in zip(sp.points, pts): p.co = (x, y, 0, 1)
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); return o

def pin_icon(name, size=.02, color=ORANGE):
    """size = total height. The pin stands in the XZ plane facing -Y (towards a camera on -Y)."""
    R = size * .36; cy = size - R; n = 96
    k = math.acos(R / cy)                        # tangent points: angle at the centre between "down" and the point
    a1, a2 = -math.pi / 2 + k, 3 * math.pi / 2 - k
    outer = [(R * math.cos(a1 + (a2 - a1) * i / n), cy + R * math.sin(a1 + (a2 - a1) * i / n)) for i in range(n + 1)]
    outer.append((0.0, 0.0))                     # the tip; the arc runs counter-clockwise over the top
    hole = [(R * .44 * math.cos(2 * math.pi * i / 64), cy + R * .44 * math.sin(2 * math.pi * i / 64)) for i in range(64)][::-1]
    o = _curve_obj(name, [outer, hole], size * .11, size * .035)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.data.materials.append(mat(name + 'M', **{'Base Color': color, 'Roughness': .38, 'Coat Weight': .6, 'Coat Roughness': .08,
                                                'Subsurface Weight': .05}))
    return o

def app_globe(name, r=.02):
    """Globe + white meridians + orange arrow swoosh, after the Travelers app icon."""
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=r); g = bpy.context.active_object
    bpy.ops.object.shade_smooth(); g.parent = root; g.name = name + 'Ball'
    g.data.materials.append(mat(name + 'Blue', **{'Base Color': (.03, .33, .55, 1), 'Roughness': .3, 'Coat Weight': .9, 'Coat Roughness': .06}))
    white = mat(name + 'Line', **{'Base Color': (.92, .95, .97, 1), 'Roughness': .35})
    for k, rot in enumerate(((0, 0, 0), (math.pi / 2, 0, 0), (math.pi / 2, 0, math.pi / 3), (math.pi / 2, 0, -math.pi / 3))):
        bpy.ops.mesh.primitive_torus_add(major_radius=r * 1.004, minor_radius=r * .045, major_segments=96, minor_segments=12)
        t = bpy.context.active_object; t.rotation_euler = rot; t.parent = root; bpy.ops.object.shade_smooth(); t.data.materials.append(white)
    for z in (.5, -.5):
        rr = r * math.sqrt(1 - z * z)
        bpy.ops.mesh.primitive_torus_add(major_radius=rr * 1.006, minor_radius=r * .04, major_segments=96, minor_segments=12)
        t = bpy.context.active_object; t.location = (0, 0, z * r); t.parent = root; bpy.ops.object.shade_smooth(); t.data.materials.append(white)
    # orange arrow swoosh around the globe: a bevelled curve with a cone head
    cu = bpy.data.curves.new(name + 'Arc', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * .085; cu.bevel_resolution = 6
    sp = cu.splines.new('POLY'); N = 60; sp.points.add(N - 1)
    pts = []
    for i in range(N):
        t = i / (N - 1); a = math.radians(-150 + 190 * t)
        rad = r * (1.32 + .08 * math.sin(math.pi * t)); pts.append(Vector((rad * math.cos(a), -r * .15, rad * math.sin(a) * .42 - r * .35 + r * .9 * t)))
        sp.points[i].co = (*pts[-1], 1); sp.points[i].radius = .35 + .9 * math.sin(math.pi * min(1, t * 1.15)) ** .7
    arc = bpy.data.objects.new(name + 'Arc', cu); bpy.context.collection.objects.link(arc); arc.parent = root
    orange = mat(name + 'Orange', **{'Base Color': ORANGE, 'Roughness': .3, 'Coat Weight': .8, 'Coat Roughness': .08})
    cu.materials.append(orange)
    d = (pts[-1] - pts[-3]).normalized()
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=r * .2, radius2=0, depth=r * .38)
    h = bpy.context.active_object; h.location = pts[-1] + d * r * .15; h.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    h.parent = root; bpy.ops.object.shade_smooth(); h.data.materials.append(orange)
    return root
