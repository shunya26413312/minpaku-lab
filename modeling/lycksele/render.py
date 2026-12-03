import bpy, math, sys
from mathutils import Vector

bpy.ops.wm.open_mainfile(filepath='lycksele.blend')
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = int(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else 96
sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1000, 750
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Base Contrast'

def mat(name, rgb, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    return m
bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0)); bpy.context.object.data.materials.append(mat('floor', (.55, .47, .38), .5))
bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 1.0, 3), rotation=(math.pi / 2, 0, 0)); wall = bpy.context.object; wall.data.materials.append(mat('wall', (.86, .86, .85), .9))

w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (.9, .92, .95, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = .4
def area(loc, rot, size, power):
    bpy.ops.object.light_add(type='AREA', location=loc, rotation=rot); l = bpy.context.object
    l.data.size = size; l.data.energy = power
area((-2.2, -2.6, 2.6), (math.radians(55), 0, math.radians(-40)), 2.5, 300)
area((2.8, -1.5, 1.8), (math.radians(65), 0, math.radians(60)), 2.0, 45)
area((0, -1, 3.2), (0, 0, 0), 3, 60)

cam_data = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_data); sc.collection.objects.link(cam); sc.camera = cam
def shoot(loc, target, lens, out):
    cam.location = loc; cam_data.lens = lens
    d = Vector(target) - Vector(loc); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = out; bpy.ops.render.render(write_still=True)

shoot((-1.55, -3.1, 1.25), (0.05, 0, 0.42), 50, '//render_front.png')      # like the product's main photo
wall.hide_render = True
shoot((2.6, 2.2, 1.35), (0.1, 0.05, 0.45), 45, '//render_rear.png')         # rear three-quarter
wall.hide_render = False
shoot((-0.05, -0.75, 1.05), (-0.62, 0.30, 0.80), 60, '//render_detail.png')   # fabric close-up at the back corner
