"""IKEA LYCKSELE LÖVÅS 2-seat sofa-bed, Ransta natural — built from published dimensions.

Source dimensions (IKEA product page):
  width 1420, depth 1000, height 870, seat depth 600, seat height 390 (mm)
  mattress 1400 x 1880 x 100 folded into seat + double-layer back.
Shape read from the product photos: armless L-shaped body, vertical rear face, back block
with rounded top corners, loose slipcover reaching almost to the floor with a turned hem,
welted seams along the side panels, steel frame with casters hidden underneath.

Blender axes: X = width, -Y = front, Z = up  (glTF export turns this into +Z front, Y up).
"""
import bpy, bmesh, math, sys
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'lycksele.glb'

W, D, H = 1.420, 1.000, 0.870
SEAT_H, SEAT_D = 0.390, 0.600
HEM_GAP = 0.012              # slipcover clears the floor by ~12 mm
SIDE_BEVEL = 0.034           # roundness where side panels meet the wrap
TILE = 0.200                 # fabric texture tile (m)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- side profile (y, z) with filleted corners ----------
yF, yB = -D / 2, D / 2
yBackFront = yF + SEAT_D           # back cushion face at seat level
prof = [
    ((yF, HEM_GAP), 0.0),
    ((yF, SEAT_H), 0.065),                       # soft front edge of the seat
    ((yBackFront, SEAT_H - 0.018), 0.055),       # seat dips slightly toward the back; crease
    ((yBackFront + 0.095, H), 0.115),            # reclined back, rounded top front
    ((yB, H), 0.105),                            # rounded top rear
    ((yB, HEM_GAP), 0.0),
]

def fillet(points, seg=14):
    out = []
    n = len(points)
    for i, (p, r) in enumerate(points):
        p = Vector(p)
        if r <= 0:
            out.append(p); continue
        a = Vector(points[i - 1][0]); b = Vector(points[(i + 1) % n][0])
        d1 = (a - p).normalized(); d2 = (b - p).normalized()
        ang = d1.angle(d2)
        t = r / math.tan(ang / 2)
        p1, p2 = p + d1 * t, p + d2 * t
        bis = (d1 + d2).normalized()
        c = p + bis * (r / math.sin(ang / 2))
        a1 = math.atan2(p1.y - c.y, p1.x - c.x); a2 = math.atan2(p2.y - c.y, p2.x - c.x)
        da = a2 - a1
        while da > math.pi: da -= 2 * math.pi
        while da < -math.pi: da += 2 * math.pi
        for k in range(seg + 1):
            aa = a1 + da * k / seg
            out.append(Vector((c.x + r * math.cos(aa), c.y + r * math.sin(aa))))
    return out

outline = fillet(prof)

# ---------- body: extrude profile across the width ----------
bm = bmesh.new()
verts = [bm.verts.new((-W / 2, p.x, p.y)) for p in outline]
face = bm.faces.new(verts)
ext = bmesh.ops.extrude_face_region(bm, geom=[face])
nv = [g for g in ext['geom'] if isinstance(g, bmesh.types.BMVert)]
bmesh.ops.translate(bm, verts=nv, vec=(W, 0, 0))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
# bevel the perimeter of both side panels (but not along the floor)
side_edges = [e for e in bm.edges if all(abs(abs(v.co.x) - W / 2) < 1e-6 for v in e.verts)
              and not all(v.co.z < HEM_GAP + 1e-6 for v in e.verts)]
bmesh.ops.bevel(bm, geom=side_edges, offset=SIDE_BEVEL, segments=7, profile=0.5, affect='EDGES', clamp_overlap=True)
# vertical corners of the box (front and rear, both sides)
corner_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > .05
                and abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-6 and abs(abs(e.verts[0].co.y) - D / 2) < 1e-6]
me = bpy.data.meshes.new('body'); bm.to_mesh(me); bm.free()
body = bpy.data.objects.new('LYCKSELE_cover', me); scene.collection.objects.link(body)

def apply_all(obj):
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.view_layer.objects: o.select_set(o == obj)
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)

# uniform mesh so the slipcover can sag and wrinkle
rm = body.modifiers.new('remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.010
rm.use_smooth_shade = True
apply_all(body)

# cushion puff: the cover is pulled tight at the side seams, so the fabric droops toward the
# side panels on the seat, the back face and the top roll (centre stays at full size)
def smooth01(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
for v in body.data.vertices:
    x, y, z = v.co
    e = (abs(x) / (W / 2)) ** 5
    if y < yBackFront - 0.02:                                   # seat: droops toward the side seams
        v.co.z -= 0.014 * e * smooth01((z - (SEAT_H - 0.10)) / 0.10)
    v.co.z -= 0.010 * e * smooth01((z - (H - 0.16)) / 0.16)    # top roll
body.data.update()

# loose-cover wrinkles: displacement inward only (midlevel 1) so outer dimensions stay true
def noise_tex(name, kind, size, depth=2):
    t = bpy.data.textures.new(name, kind); t.noise_scale = size
    if hasattr(t, 'noise_depth'): t.noise_depth = depth
    return t
d1 = body.modifiers.new('sag', 'DISPLACE'); d1.texture = noise_tex('sag', 'CLOUDS', 0.22)
d1.strength = 0.010; d1.mid_level = 0.6; d1.texture_coords = 'GLOBAL'
fold_space = bpy.data.objects.new('fold_space', None); scene.collection.objects.link(fold_space)
fold_space.scale = (5.0, 1.0, 0.8)                        # stretch noise along X -> horizontal folds
df = body.modifiers.new('folds', 'DISPLACE'); df.texture = noise_tex('folds', 'CLOUDS', 0.09, 2)
df.strength = 0.012; df.mid_level = 0.6; df.texture_coords = 'OBJECT'; df.texture_coords_object = fold_space
d2 = body.modifiers.new('crinkle', 'DISPLACE'); d2.texture = noise_tex('crinkle', 'CLOUDS', 0.045, 1)
d2.strength = 0.0025; d2.mid_level = 0.5; d2.texture_coords = 'GLOBAL'
sm = body.modifiers.new('smooth', 'CORRECTIVE_SMOOTH'); sm.iterations = 3; sm.factor = .5
apply_all(body)

# ---------- welts along both side panels and the turned hem ----------
def tube(name, pts, radius, closed=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = radius; cu.bevel_resolution = 3; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts): p.co = (*co, 1)
    sp.use_cyclic_u = closed
    ob = bpy.data.objects.new(name, cu); scene.collection.objects.link(ob)
    return ob

welt_in = 0.006
seam_pts = []
for p in outline:
    if p.y <= HEM_GAP + 1e-6: continue
    seam_pts.append(p)
def inside(pt, poly):
    c = False
    for i in range(len(poly)):
        a, b = poly[i - 1], poly[i]
        if (a.y > pt.y) != (b.y > pt.y) and pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x: c = not c
    return c
def inset(pts, d):
    res = []
    for i, p in enumerate(pts):
        a = pts[max(i - 1, 0)]; b = pts[min(i + 1, len(pts) - 1)]
        t = (b - a).normalized(); n = Vector((t.y, -t.x))
        q = p + n * d
        res.append(q if inside(q, outline) else p - n * d)
    return res
ins = inset(seam_pts, welt_in)
from mathutils.bvhtree import BVHTree
bvh = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
def onto_surface(pts, lift):
    out = []
    for p in pts:
        loc, nrm, _, _ = bvh.find_nearest(Vector(p))
        out.append(tuple(loc + nrm * lift))
    return out
welts = []
for sx in (-1, 1):
    x = sx * (W / 2 - welt_in * .9)
    welts.append(tube(f'welt_{sx}', onto_surface([(x, p.x, p.y) for p in ins], 0.0008), 0.0028))

# hem: a stitched fold ~35 mm above the bottom edge, following the rounded plan outline
hz, r = HEM_GAP + 0.034, SIDE_BEVEL * .7
hx, hy = W / 2 - 0.0035, D / 2 - 0.0035
hem = []
for cx, cy, a0 in ((hx - r, -hy + r, -90), (hx - r, hy - r, 0), (-hx + r, hy - r, 90), (-hx + r, -hy + r, 180)):
    for k in range(7):
        a = math.radians(a0 + 90 * k / 6)
        hem.append((cx + r * math.cos(a), cy + r * math.sin(a), hz))
welts.append(tube('hem', onto_surface(hem, 0.0006), 0.0022, closed=True))

for w in welts:
    bpy.context.view_layer.objects.active = w
    for o in bpy.context.view_layer.objects: o.select_set(o == w)
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.shade_smooth()

# ---------- steel frame feet + rear casters (mostly hidden by the skirt) ----------
steel = bpy.data.materials.new('steel_black')
steel.use_nodes = True
bs = steel.node_tree.nodes['Principled BSDF']
bs.inputs['Base Color'].default_value = (0.02, 0.02, 0.022, 1); bs.inputs['Metallic'].default_value = .7
bs.inputs['Roughness'].default_value = .38
feet = []
for (x, y, caster) in ((-0.60, -0.40, False), (0.60, -0.40, False), (-0.60, 0.40, True), (0.60, 0.40, True)):
    if caster:
        bpy.ops.mesh.primitive_cylinder_add(radius=0.022, depth=0.018, location=(x, y, 0.022), rotation=(0, math.pi / 2, 0), vertices=20)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, 0.010)); bpy.context.object.scale = (0.03, 0.05, 0.02)
    o = bpy.context.object; o.data.materials.append(steel); feet.append(o)
    bpy.ops.object.transform_apply(scale=True, rotation=True)

# ---------- fabric material (Ransta natural) ----------
fab = bpy.data.materials.new('Ransta_natural'); fab.use_nodes = True
nt = fab.node_tree; bsdf = nt.nodes['Principled BSDF']
def img(path, color=True):
    i = bpy.data.images.load(path); i.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = i; return n
tc = img('ransta_basecolor.png'); tn = img('ransta_normal.png', False); tr = img('ransta_roughness.png', False)
nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.8
nt.links.new(tc.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(tr.outputs['Color'], bsdf.inputs['Roughness'])
nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
bsdf.inputs['Sheen Weight'].default_value = 0.35
bsdf.inputs['Sheen Roughness'].default_value = 0.5
bsdf.inputs['Sheen Tint'].default_value = (1, 0.98, 0.94, 1)

# real-scale UVs: box projection in metres / tile size
def metre_uv(obj):
    me = obj.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    for poly in me.polygons:
        n = poly.normal
        ax = max(range(3), key=lambda k: abs(n[k]))
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u, v = ((co.y, co.z), (co.x, co.z), (co.x, co.y))[ax]
            if ax == 0 and n.x < 0: u = -u
            if ax == 1 and n.y > 0: u = -u
            uv[li].uv = (u / TILE, v / TILE)

for o in [body] + welts:
    o.data.materials.clear(); o.data.materials.append(fab); metre_uv(o)

# join everything into one object
bpy.ops.object.select_all(action='DESELECT')
for o in [body] + welts + feet: o.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body.name = 'IKEA_LYCKSELE_LOVAS_2seat_Ransta_natural'

# ---------- fit outer dimensions to the published spec ----------
def bbox(o):
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return (Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb))),
            Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb))))
mn, mx = bbox(body); sz = mx - mn
fit = Vector((W / sz.x, D / sz.y, H / sz.z))
print(f'raw size mm {sz.x*1000:.1f} x {sz.y*1000:.1f} x {sz.z*1000:.1f}; fit factors {fit.x:.4f} {fit.y:.4f} {fit.z:.4f}')
assert all(abs(f - 1) < 0.01 for f in fit), 'model deviates >1% from spec; fix geometry instead of scaling'
for v in body.data.vertices:
    v.co = Vector(((v.co.x - (mn.x + mx.x) / 2) * fit.x, (v.co.y - (mn.y + mx.y) / 2) * fit.y, (v.co.z - mn.z) * fit.z))

body.data.update(); bpy.context.view_layer.update()

# ---------- verification ----------
bb = [body.matrix_world @ Vector(c) for c in body.bound_box]
mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
size = mx - mn
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
print(f'SIZE mm  W={size.x*1000:.1f}  D={size.y*1000:.1f}  H={size.z*1000:.1f}   (spec 1420 x 1000 x 870)')
print(f'Z range {mn.z*1000:.1f}..{mx.z*1000:.1f} mm, tris={tris}')

bpy.ops.wm.save_as_mainfile(filepath='lycksele.blend')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_yup=True,
                          export_image_format='JPEG', export_jpeg_quality=90, export_apply=True)
print('exported', OUT)
