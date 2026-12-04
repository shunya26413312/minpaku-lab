import bpy, sys, math, os
from mathutils import Vector

names = sys.argv[1:]
HERE = os.path.dirname(os.path.abspath(__file__))
RENDERS = os.path.join(HERE, 'renders')
os.makedirs(RENDERS, exist_ok=True)
PAPER = os.environ.get('PAPER')
for slug in names:
    if slug.endswith('.glb'):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=slug)
        ms = [x for x in bpy.context.scene.objects if x.type == 'MESH']
        bpy.ops.object.select_all(action='DESELECT')
        for m in ms: m.select_set(True)
        bpy.context.view_layer.objects.active = ms[0]
        if len(ms) > 1: bpy.ops.object.join()
        slug = os.path.basename(slug)[:-4]
    else:
        bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, 'blend', f'{slug}.blend'))
    sc = bpy.context.scene
    o = [x for x in sc.objects if x.type == 'MESH'][0]
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector([min(v[i] for v in bb) for i in range(3)]); mx = Vector([max(v[i] for v in bb) for i in range(3)])
    ctr = (mn + mx) / 2; size = (mx - mn).length
    # floor + soft room light
    bpy.ops.mesh.primitive_plane_add(size=20)
    fl = bpy.context.object; m = bpy.data.materials.new('floor'); m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = ((.80, .77, .71, 1) if PAPER else (.62, .6, .57, 1))
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8
    fl.data.materials.append(m)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = ((.86, .82, .75, 1) if PAPER else (.85, .87, .9, 1)); bg.inputs['Strength'].default_value = .35
    bpy.ops.object.light_add(type='AREA', location=(-2.2, -3, 3.4)); L = bpy.context.object
    L.data.energy = 380; L.data.size = 2.5; L.rotation_euler = (math.radians(45), 0, math.radians(-35))
    bpy.ops.object.light_add(type='AREA', location=(3, -1, 2)); L2 = bpy.context.object
    L2.data.energy = 90; L2.data.size = 2; L2.rotation_euler = (math.radians(60), 0, math.radians(70))
    # camera: 3/4 front-left, slightly above
    bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam
    cam.data.lens = 50
    d = size * 1.75
    az, el = math.radians(-32), math.radians(16)
    cam.location = ctr + Vector((math.sin(az) * d * math.cos(el), -math.cos(az) * d * math.cos(el), math.sin(el) * d))
    cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = 700
    sc.view_settings.view_transform = 'AgX'
    sc.render.filepath = os.path.join(RENDERS, f'{"ed-" if PAPER else ""}{slug}.png')
    bpy.ops.render.render(write_still=True)
    print('RENDERED', slug)
