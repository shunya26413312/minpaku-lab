"""Shared Blender helpers for real-product modelling (units: millimetres in, metres in Blender)."""
import bpy, bmesh, math, os, json, base64, shutil, random, tempfile
from mathutils import Vector, Matrix

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex')
MM = 0.001


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()


# ---------------- materials ----------------
MATS = {}

def _img(nt, file, color):
    img = bpy.data.images.get(file) or bpy.data.images.load(os.path.join(TEX, file + '.png'))
    img.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img
    return n

def material(key, albedo=None, normal=None, rough_map=None, color=(.8, .8, .8), roughness=.5,
             metallic=0., normal_strength=1., sheen=0., clearcoat=0., clearcoat_rough=.3):
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new(key); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    if albedo: nt.links.new(_img(nt, albedo, True).outputs['Color'], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*color, 1)
    if rough_map: nt.links.new(_img(nt, rough_map, False).outputs['Color'], b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value = roughness
    if normal:
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal_strength
        nt.links.new(_img(nt, normal, False).outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Metallic'].default_value = metallic
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .5
    if clearcoat:
        b.inputs['Coat Weight'].default_value = clearcoat; b.inputs['Coat Roughness'].default_value = clearcoat_rough
    MATS[key] = m
    return m

# tile sizes (m) must match gen_textures.py
TILE = {'pine': 1.0, 'beech': .6, 'beige': .08, 'mattress': .06, 'foilwhite': .3,
        'bamboo': .6, 'green_fabric': .08, 'oak_medium': .8, 'oak_print': 1.0,
        'whitewash': .8, 'marble_print': .85}

def M(kind):
    if kind in MATS: return MATS[kind]
    if kind == 'pine': return material('pine', 'pine_albedo', 'pine_normal', 'pine_rough', normal_strength=.5)
    if kind == 'beech': return material('beech', 'beech_albedo', 'beech_normal', 'beech_rough', normal_strength=.4, clearcoat=.25)
    if kind == 'bamboo': return material('bamboo', 'bamboo_albedo', 'bamboo_normal', 'bamboo_rough', normal_strength=.35, clearcoat=.2)
    if kind == 'oak_medium': return material('oak_medium', 'oak_medium_albedo', 'oak_medium_normal', 'oak_medium_rough', normal_strength=.29, clearcoat=.23)
    if kind == 'oak_print': return material('oak_print', 'oak_print_albedo', 'oak_print_normal', 'oak_print_rough', normal_strength=.13)
    if kind == 'whitewash': return material('whitewash', 'whitewash_albedo', roughness=.53)
    if kind == 'marble_print': return material('marble_print', 'marble_print_albedo', roughness=.22, clearcoat=.5)
    if kind == 'green_fabric': return material('green_fabric', 'green_fabric_albedo', 'green_fabric_normal', roughness=.88, sheen=.4)
    if kind == 'foilwhite': return material('foilwhite', 'foilwhite_albedo', 'foilwhite_normal', roughness=.38)
    if kind == 'beige': return material('beige', 'beige_albedo', 'beige_normal', roughness=.92, sheen=.45, normal_strength=.8)
    if kind == 'mattress': return material('mattress', 'mattress_albedo', 'mattress_normal', roughness=.9, sheen=.3, normal_strength=.7)
    if kind == 'powderblack': return material('powderblack', color=(.028, .028, .03), roughness=.42)
    if kind == 'plasticblack': return material('plasticblack', color=(.02, .02, .02), roughness=.65)
    raise KeyError(kind)


# ---------------- UVs at real scale ----------------
AX = {'x': 0, 'y': 1, 'z': 2}

def uv_grain(obj, grain, tile, rnd=True):
    """Box-project UVs in metres/tile; wood grain runs along `grain` on every long face."""
    me = obj.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    g = AX[grain] if grain else None
    ou, ov = (random.random() * tile, random.random() * tile) if rnd else (0, 0)
    for p in me.polygons:
        d = max(range(3), key=lambda k: abs(p.normal[k]))
        if g is None or d == g:
            a, b = [k for k in range(3) if k != d]
        else:
            a, b = g, [k for k in range(3) if k not in (d, g)][0]
        for li in p.loop_indices:
            co = obj.matrix_world @ me.vertices[me.loops[li].vertex_index].co
            uv[li].uv = ((co[a] + ou) / tile, (co[b] + ov) / tile)


# ---------------- primitives (sizes and positions in mm) ----------------
def _obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return o

def box(name, sx, sy, sz, cx, cy, z0, kind, bevel=1.5, segs=2, grain=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx * MM, sy * MM, sz * MM), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(cx * MM, cy * MM, (z0 + sz / 2) * MM), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel * MM, segments=segs, profile=.5, affect='EDGES', clamp_overlap=True)
    o = _obj(name, bm)
    o.data.materials.append(M(kind)); uv_grain(o, grain, TILE.get(kind, 1))
    return o

def soft_box(name, sx, sy, sz, cx, cy, z0, kind, radius, segs=5):
    """Upholstered block: generous rounded edges + subdivision-like smoothing."""
    o = box(name, sx, sy, sz, cx, cy, z0, kind, bevel=radius, segs=segs)
    for p in o.data.polygons: p.use_smooth = True
    return o

def tube(name, pts_mm, radius_mm, kind, closed=False, res=4):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = radius_mm * MM; cu.bevel_resolution = res; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts_mm) - 1)
    for p, c in zip(sp.points, pts_mm): p.co = (c[0] * MM, c[1] * MM, c[2] * MM, 1)
    sp.use_cyclic_u = closed
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o)
    _to_mesh(o)
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(M(kind)); uv_grain(o, None, TILE.get(kind, 1))
    return o

def cyl(name, r, h, cx, cy, z0, kind, axis='z', verts=24):
    rot = {'z': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(radius=r * MM, depth=h * MM, vertices=verts, rotation=rot,
                                        location=(cx * MM, cy * MM, z0 * MM if axis != 'z' else (z0 + h / 2) * MM))
    o = bpy.context.object; o.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for p in o.data.polygons: p.use_smooth = abs(p.normal[AX[axis]]) < .9
    o.data.materials.append(M(kind)); uv_grain(o, axis, TILE.get(kind, 1))
    return o

def _to_mesh(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')

def arc(c, r, a0, a1, n=10):
    """Points on an arc in the plane given by c=(axis1, axis2) centre; returns list of (u, v)."""
    return [(c[0] + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), c[1] + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


# ---------------- finish ----------------
def join(name):
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object; o.name = name
    return o

def check(o, spec_mm, tol_mm=3.0):
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector([min(v[i] for v in bb) for i in range(3)]); mx = Vector([max(v[i] for v in bb) for i in range(3)])
    size = (mx - mn) / MM
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    print(f'SIZE {o.name}: W={size.x:.1f} D={size.y:.1f} H={size.z:.1f} mm (spec {spec_mm[0]} x {spec_mm[1]} x {spec_mm[2]}), '
          f'min z={mn.z / MM:.1f}, centre=({(mn.x + mx.x) / 2 / MM:.1f}, {(mn.y + mx.y) / 2 / MM:.1f}), tris={tris}')
    dev = [abs(size[i] - spec_mm[i]) for i in range(3)]
    assert max(dev) <= tol_mm and abs(mn.z) < .5 * MM, f'dimension check failed: deviation {dev} mm'
    return size

def export(o, slug, out_dir):
    """glTF with geometry embedded as base64 (served as .json) + JPEG textures beside it."""
    staging = tempfile.TemporaryDirectory(prefix=f'gltf_{slug}_')
    tmp = staging.name
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{tmp}/{slug}.gltf', export_format='GLTF_SEPARATE', use_selection=True,
                              export_yup=True, export_image_format='JPEG', export_jpeg_quality=88, export_apply=True)
    j = json.load(open(f'{tmp}/{slug}.gltf'))
    for b in j['buffers']:
        b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(open(f"{tmp}/{b['uri']}", 'rb').read()).decode()
    os.makedirs(out_dir, exist_ok=True)
    for im in j.get('images', []):
        new = f"{slug}-{im['uri']}".replace(' ', '_')
        shutil.copy(f"{tmp}/{im['uri']}", f'{out_dir}/{new}'); im['uri'] = new
    json.dump(j, open(f'{out_dir}/{slug}.gltf.json', 'w'), separators=(',', ':'))
    bpy.ops.wm.save_as_mainfile(filepath=f'{out_dir}/../blend/{slug}.blend') if os.path.isdir(f'{out_dir}/../blend') else None
    print('EXPORTED', slug, sum(os.path.getsize(f'{out_dir}/{f}') for f in os.listdir(out_dir) if f.startswith(slug)) // 1024, 'KB')
    staging.cleanup()
