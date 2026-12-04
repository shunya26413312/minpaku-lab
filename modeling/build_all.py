"""Build the product models. Blender axes: X = width, -Y = front, Z = up (mm in the helpers).

Run: python3 build_all.py [name ...]
Dimensions marked SPEC come from the retailer's product page; PHOTO marks a part size
estimated from product photos (the retailer does not publish it).
"""
import sys, os, math, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'dist', 'models')
BLEND = os.path.join(HERE, 'blend')
os.makedirs(BLEND, exist_ok=True)


def finish(name, spec, slug, tol=3.0):
    o = join(name)
    check(o, spec, tol)
    bpy.ops.wm.save_as_mainfile(filepath=f'{BLEND}/{slug}.blend')
    export(o, slug, OUT)


# ------------------------------------------------------------------ IKEA MYDAL
def mydal():
    reset()
    L, Wd, H = 2060, 970, 1570                     # SPEC 206 x 97 x 157 cm
    PX, PY = 30, 68                                # PHOTO post section (x along length)
    RT = 30                                        # PHOTO rail thickness
    x0 = L / 2 - PX / 2; y0 = Wd / 2 - PY / 2
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(f'post{sx}{sy}', PX, PY, H, sx * x0, sy * y0, 0, 'pine', bevel=3, grain='z')
    inner_x = L - 2 * PX                           # 2000 = mattress length (SPEC 90x200)
    yr = Wd / 2 - RT / 2
    UNDER = 210                                    # SPEC floor to underside of bed: 21 cm
    RAIL = 125                                     # PHOTO rail board height
    GAP = 910                                      # SPEC space between beds: 91 cm
    for name, zb in (('low', UNDER), ('up', UNDER + 85 + GAP - 10)):   # SPEC gap: lower base top to upper base underside
        for sy in (-1, 1):                          # long side rails
            box(f'rail_{name}{sy}', inner_x, RT, RAIL, 0, sy * yr, zb, 'pine', bevel=2.5, grain='x')
        for sx in (-1, 1):                          # end rails
            box(f'end_{name}{sx}', PX - 8, Wd - 2 * PY, RAIL, sx * x0, 0, zb, 'pine', bevel=2.5, grain='y')
        # ledgers + slatted base (SPEC slatted bed base)
        zl = zb + 35
        for sy in (-1, 1):
            box(f'ledger_{name}{sy}', inner_x, 22, 34, 0, sy * (Wd / 2 - RT - 11), zl, 'pine', bevel=1.5, grain='x')
        n = 17; pitch = inner_x / n
        for i in range(n):
            box(f'slat_{name}{i}', 70, Wd - 2 * RT - 6, 16, -inner_x / 2 + pitch * (i + .5), 0, zl + 34, 'pine', bevel=2, grain='y')
        top_slat = zl + 50
        soft_box(f'mattress_{name}', 1990, 900, 150, 0, 0, top_slat, 'mattress', radius=28)  # display only
        if name == 'up': up_top = top_slat
    # upper guard: two boards on all sides, front left open for the ladder (PHOTO)
    LAD_X = L / 2 - PX - 520                       # ladder opening at the foot end, front side
    for k, zg in enumerate((H - 250, H - 125)):
        box(f'guard_back{k}', inner_x, 22, 105, 0, Wd / 2 - 11, zg, 'pine', bevel=2, grain='x')
        box(f'guard_front{k}', inner_x - 520, 22, 105, -260, -Wd / 2 + 11, zg, 'pine', bevel=2, grain='x')
        for sx in (-1, 1):
            box(f'guard_end{k}{sx}', PX - 8, Wd - 2 * PY, 105, sx * x0, 0, zg, 'pine', bevel=2, grain='y')
    # ladder: one stile with two rungs into the corner post (PHOTO), front face
    yl = -Wd / 2 + 11    # stile sits just proud of the rail face
    sx_st = LAD_X - 20
    box('ladder_stile', 56, 28, H - 140, sx_st, yl, 0, 'pine', bevel=3, grain='z')
    for k, zr in enumerate((520, 870)):           # SPEC: two rungs
        box(f'rung{k}', (L / 2 - PX) - sx_st - 28, 26, 30, (sx_st + 28 + L / 2 - PX) / 2, yl, zr, 'pine', bevel=4, grain='x')
    finish('IKEA_MYDAL', (L, Wd, H), 'ikea-mydal-bunk-pine')


# ------------------------------------------------------------------ IKEA KALLAX 2x4
def kallax():
    reset()
    W, D, H = 765, 390, 1465                       # SPEC 76.5 x 39 x 146.5 cm (77x147 nominal)
    T, t = 39, 16                                  # outer frame 39 mm, inner dividers 16 mm (IKEA spec sheet)
    box('side_l', T, D, H, -W / 2 + T / 2, 0, 0, 'foilwhite', bevel=1.2, grain='z')
    box('side_r', T, D, H, W / 2 - T / 2, 0, 0, 'foilwhite', bevel=1.2, grain='z')
    box('top', W - 2 * T, D, T, 0, 0, H - T, 'foilwhite', bevel=1.2, grain='x')
    box('bottom', W - 2 * T, D, T, 0, 0, 0, 'foilwhite', bevel=1.2, grain='x')
    cell = (H - 2 * T - 3 * t) / 4
    box('mid_v', t, D - 2, H - 2 * T, 0, 0, T, 'foilwhite', bevel=.8, grain='z')
    for i in range(1, 4):
        z = T + i * cell + (i - 1) * t
        for sx in (-1, 1):
            box(f'shelf{i}{sx}', (W - 2 * T - t) / 2, D - 2, t, sx * ((W - 2 * T - t) / 4 + t / 2), 0, z, 'foilwhite', bevel=.8, grain='x')
    finish('IKEA_KALLAX', (W, D, H), 'ikea-kallax-2x4-white')


# ------------------------------------------------------------------ IKEA LACK coffee table
def lack():
    reset()
    W, D, H = 900, 550, 450                        # SPEC 90 x 55 x 45 cm
    TOP, LEG = 50, 50                              # PHOTO top and leg thickness (honeycomb top)
    box('top', W, D, TOP, 0, 0, H - TOP, 'foilwhite', bevel=2, grain='x')
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(f'leg{sx}{sy}', LEG, LEG, H - TOP, sx * (W / 2 - LEG / 2), sy * (D / 2 - LEG / 2), 0, 'foilwhite', bevel=1.5, grain='z')
    box('shelf', W - 2 * LEG, D - 2 * LEG + 30, 16, 0, 0, 105, 'foilwhite', bevel=1, grain='x')
    finish('IKEA_LACK', (W, D, H), 'ikea-lack-coffee-white')


# ------------------------------------------------------------------ IKEA MULIG clothes rack
def mulig():
    reset()
    W, D, H = 990, 460, 1520                       # SPEC 99 x 46 x 152 cm
    R = 10                                         # PHOTO tube Ø20 mm
    xc = W / 2 - R; zt = H - R; rc = 70            # rounded top corners
    pts = [(-xc, 0, 118)]
    pts += [(-xc + rc - rc * math.cos(math.radians(a)), 0, zt - rc + rc * math.sin(math.radians(a))) for a in range(0, 91, 10)]
    pts += [(xc - rc + rc * math.cos(math.radians(a)), 0, zt - rc + rc * math.sin(math.radians(a))) for a in range(90, -1, -10)]
    pts += [(xc, 0, 118)]
    tube('frame', pts, R, 'powderblack', res=4)
    tube('crossbar', [(-xc, 0, 190), (xc, 0, 190)], R * .8, 'powderblack')
    yf = D / 2 - 32
    for sx in (-1, 1):                             # arched foot under each upright
        arch = [(sx * xc, yf * math.cos(math.radians(a)), R + 4 + 104 * math.sin(math.radians(a)) ** .8) for a in range(0, 181, 10)]
        tube(f'foot{sx}', arch, R, 'powderblack')
        for sy in (-1, 1):                          # PP feet / end caps
            cyl(f'cap{sx}{sy}', 11, 34, sx * xc, sy * (D / 2 - 17), 11, 'plasticblack', axis='y')
    finish('IKEA_MULIG', (W, D, H), 'ikea-mulig-rack-black', tol=4)


# ------------------------------------------------------------------ Nitori dining chair C-57
def chair():
    reset()
    W, D, H, SH = 469, 532, 802, 457               # SPEC W46.9 D53.2 H80.2, seat height 45.7 cm
    LG = 34                                        # PHOTO leg section
    xl = W / 2 - LG / 2 - 6
    yfront = -D / 2 + 22 + LG / 2                  # cushion overhangs the front legs slightly
    yback = D / 2 - LG / 2
    for sx in (-1, 1):
        box(f'fleg{sx}', LG, LG, SH - 60, sx * xl, yfront, 0, 'beech', bevel=3, grain='z')
        # rear leg/upright: straight below the seat, raked back above it (PHOTO)
        box(f'rleg{sx}', LG, LG, SH - 60, sx * xl, yback - 22, 0, 'beech', bevel=3, grain='z')
        up = box(f'rup{sx}', LG, LG, H - (SH - 60), 0, 0, 0, 'beech', bevel=3, grain='z')
        up.location = (sx * xl * MM, (yback - 22) * MM, (SH - 60) * MM)
        up.data.transform(Matrix.Rotation(math.radians(-3.0), 4, 'X'))
        up.rotation_euler = (0, 0, 0)
        bpy.context.view_layer.update()
        box(f'stretch{sx}', 20, yback - 22 - yfront, 26, sx * xl, (yback - 22 + yfront) / 2, 150, 'beech', bevel=2, grain='y')
        box(f'apron_side{sx}', 20, yback - 22 - yfront, 70, sx * (xl - 7), (yback - 22 + yfront) / 2, SH - 60 - 70, 'beech', bevel=2, grain='y')
    for sy, yy in (('f', yfront), ('b', yback - 22)):
        box(f'apron_{sy}', 2 * xl - LG, 20, 70, 0, yy, SH - 60 - 70, 'beech', bevel=2, grain='x')
    soft_box('seat', W, D - 70, 62, 0, -D / 2 + (D - 70) / 2, SH - 62, 'beige', radius=22)
    # back cushion: gently curved panel between the uprights (PHOTO)
    bk = soft_box('back', 2 * xl - LG + 8, 46, 210, 0, 0, 0, 'beige', radius=16, segs=4)
    for v in bk.data.vertices:
        v.co.y += (v.co.x / ((2 * xl) * MM / 2)) ** 2 * .012
    bk.location = (0, (yback - 45) * MM, (H - 232) * MM)
    bk.rotation_euler = (math.radians(-8), 0, 0)
    bpy.context.view_layer.update()
    finish('NITORI_C57', (W, D, H), 'nitori-c57-chair-beech-beige', tol=4)


def tarva():
    reset()
    W, D, H, foot, clearance = 1480, 2090, 920, 320, 200  # SPEC
    opening_w, opening_d = 1400, 2000  # SPEC mattress size
    post_w, post_d, rail_t = 40, 45, 25  # PHOTO
    material('galvanized', color=(.45, .46, .47), roughness=.45, metallic=.75)
    for end, height in ((-1, foot), (1, H)):
        y = end * (opening_d / 2 + post_d / 2)
        for side in (-1, 1):
            box(f'post_{end}_{side}', post_w, post_d, height,
                side * (opening_w + post_w) / 2, y, 0, 'pine', grain='z')
        box(f'end_rail_{end}', opening_w, rail_t, foot - clearance,
            0, y, clearance, 'pine', grain='x')
        if end == 1:
            # PHOTO four horizontal slats on a central upright.
            box('head_centre', 40, 24, 360, 0, y + 3, 555, 'pine', grain='z')
            for i in range(4):
                box(f'head_slat_{i}', opening_w, 20, 47, 0, y - 15,
                    H - 51 - 96 * i, 'pine', grain='x')
    for side in (-1, 1):
        box(f'side_{side}', rail_t, opening_d, foot - clearance,
            side * (W - rail_t) / 2, 0, clearance, 'pine', grain='y')
        box(f'ledge_{side}', 27, opening_d, 22,
            side * (W / 2 - rail_t - 13.5), 0, 245, 'pine', grain='y')
        # PHOTO two banks of bowed veneer slats with retaining tapes.
        for i in range(17):
            slat = box(f'slat_{side}_{i}', opening_w / 2, 54, 8,
                       side * opening_w / 4, (i - 8) * 117, 267, 'beech', bevel=0, grain='x')
            bpy.ops.object.select_all(action='DESELECT')
            slat.select_set(True)
            bpy.context.view_layer.objects.active = slat
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.subdivide(number_cuts=4)
            bpy.ops.object.mode_set(mode='OBJECT')
            for vertex in slat.data.vertices:
                u = (vertex.co.x / MM - side * opening_w / 4) / (opening_w / 4)
                vertex.co.z += 12 * max(0, 1 - u * u) * MM
        for x in (170, 530):
            box(f'tape_{side}_{x}', 18, 1926, 1.5, side * x, 0, 283, 'beige', bevel=0)
    box('midbeam', 58, opening_d, 43, 0, 0, 224, 'galvanized', bevel=2)
    finish('IKEA_TARVA', (W, D, H), 'ikea-tarva-bed-pine')


def vevelstad():
    reset()
    W, D, H, clearance = 960, 2070, 270, 200  # SPEC
    mattress_w, mattress_d = 900, 2000  # SPEC
    # PHOTO square powder-coated rails, exposed bolts, and slat spacing.
    material('powderwhite', color=(.83, .82, .79), roughness=.42)
    for end in (-1, 1):
        y = end * (D - 35) / 2
        box(f'end_{end}', W, 35, 35, 0, y, H - 35, 'powderwhite', bevel=2)
        for side in (-1, 1):
            x = side * (W - 32) / 2
            box(f'foot_{end}_{side}', 32, 31, H - 35, x, y, 0, 'powderwhite', bevel=2)
            cyl(f'bolt_{end}_{side}', 4, 1, x, end * (D / 2 - 1), H - 17, 'powderblack', axis='y')
    for side in (-1, 1):
        box(f'side_{side}', 30, mattress_d, H - clearance,
            side * (W - 30) / 2, 0, clearance, 'powderwhite', bevel=2)
        box(f'ledge_{side}', 16, mattress_d, 15, side * 442, 0, 229, 'powderwhite', bevel=2)
    for i in range(17):
        box(f'slat_{i}', mattress_w, 54, 10, 0, (i - 8) * 118, 244, 'beech', grain='x')
    finish('IKEA_VEVELSTAD', (W, D, H), 'ikea-vevelstad-bed-white')


def lisabo():
    reset()
    W, D, H = 1050, 1050, 740  # SPEC round tabletop
    # PHOTO thin softened top and four outward-raked tapered legs.
    top_t = 25
    top = cyl('tabletop', W / 2, top_t, 0, 0, H - top_t, 'powderblack', verts=128)
    bevel = top.modifiers.new('Soft edge', 'BEVEL')
    bevel.width = 2 * MM
    bevel.segments = 3
    bpy.context.view_layer.objects.active = top
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    for i in range(4):
        angle = math.radians(45 + 90 * i)
        dx, dy = math.cos(angle), math.sin(angle)
        vertices = []
        for radius, width, z in ((408, 27, 0), (332, 47, H - top_t + 1)):
            for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                vertices.append(((dx * radius + (dx * x - dy * y) * width / 2) * MM,
                                 (dy * radius + (dy * x + dx * y) * width / 2) * MM, z * MM))
        mesh = bpy.data.meshes.new('tapered_leg')
        mesh.from_pydata(vertices, [], [(3, 2, 1, 0), (4, 5, 6, 7),
                                        (0, 1, 5, 4), (1, 2, 6, 5),
                                        (2, 3, 7, 6), (3, 0, 4, 7)])
        leg = bpy.data.objects.new(f'leg_{i}', mesh)
        bpy.context.scene.collection.objects.link(leg)
        mesh.materials.append(M('powderblack'))
    finish('IKEA_LISABO', (W, D, H), 'ikea-lisabo-round-black')


def gunde():
    reset()
    W, D, H, SW, SD, SH = 410, 450, 780, 370, 340, 450  # SPEC
    # PHOTO open-frame pose, plastic plugs, profiled seat and backrest grip.
    radius, foot_h = 9, 21
    material('galvanized', color=(.44, .45, .46), roughness=.38, metallic=.76)
    for side in (-1, 1):
        x = side * (W / 2 - radius)
        tube(f'outer_{side}', [(x, -D / 2 + radius, foot_h),
                               (x, 61, SH - 26), (x, 118, 687)], radius, 'galvanized')
        inner_x = x - side * 21
        tube(f'inner_{side}', [(inner_x, D / 2 - radius, foot_h),
                               (inner_x, 52, 355), (inner_x, -120, SH - 20)],
             radius, 'galvanized')
        for name, xx, yy in (('front', x, -D / 2 + radius),
                             ('rear', inner_x, D / 2 - radius)):
            cyl(f'{name}_plug_{side}', radius, foot_h + 3, xx, yy, 0, 'plasticblack')
        cyl(f'pivot_{side}', 5, 5, x, 64, 412, 'plasticblack', axis='x')
    box('seat', SW, SD, 24, 0, -31, SH - 24, 'plasticblack', bevel=11, segs=5)
    back = box('backrest', 397, 25, 128, 0, 124, H - 128, 'plasticblack', bevel=12, segs=5)
    grip = box('grip_cutout', 110, 40, 27, 0, 124, 728, 'plasticblack', bevel=7, segs=5)
    hole = back.modifiers.new('Carry grip', 'BOOLEAN')
    hole.operation = 'DIFFERENCE'
    hole.object = grip
    bpy.context.view_layer.objects.active = back
    bpy.ops.object.modifier_apply(modifier=hole.name)
    bpy.data.objects.remove(grip, do_unlink=True)
    tube('front_crossbar', [(-196, -216, 21), (-175, -206, 10),
                            (175, -206, 10), (196, -216, 21)], radius, 'galvanized')
    tube('rear_crossbar', [(-175, 216, 21), (-156, 206, 12),
                           (156, 206, 12), (175, 216, 21)], radius, 'galvanized')
    finish('IKEA_GUNDE', (W, D, H), 'ikea-gunde-folding-black')


def muji_microwave():
    reset()
    W, D, H = 470, 350, 285  # SPEC MJ-SER18A instructions
    # PHOTO white painted case, dark window, push buttons and rectangular release.
    material('painted_white', color=(.85, .84, .80), roughness=.34)
    material('dark_window', color=(.026, .027, .028), roughness=.22, clearcoat=.6)
    box('steel_case', W, D - 30, H - 12, 0, 15, 12, 'painted_white', bevel=5, segs=4)
    box('door', 337, 26, H - 17, -64, -D / 2 + 13, 14, 'painted_white', bevel=4, segs=4)
    box('window', 298, 2, 195, -64, -D / 2 + 1, 55, 'dark_window', bevel=.7)
    box('control_panel', 124, 25, H - 17, 172, -D / 2 + 12.5, 14, 'painted_white', bevel=4)
    box('display', 76, 1, 25, 172, -D / 2 + .5, 227, 'dark_window', bevel=.4)
    for row in range(4):
        for side in (-1, 1):
            box(f'button_{row}_{side}', 37, 2, 14, 172 + side * 22,
                -D / 2 + 1, 194 - 28 * row, 'foilwhite', bevel=.6)
    box('door_release', 82, 2, 23, 172, -D / 2 + 1, 31, 'foilwhite', bevel=.7)
    for x in (-186, 186):
        for y in (-118, 121):
            cyl(f'foot_{x}_{y}', 16, 13, x, y, 0, 'plasticblack')
    finish('MUJI_MJ_SER18A', (W, D, H), 'muji-mj-ser18a-microwave-white')


def lack_tv():
    reset()
    W, D, H = 900, 360, 450  # SPEC IKEA 106.255.25
    # PHOTO square legs, lightweight hollow top and inset lower shelf.
    top, leg, shelf = 48, 50, 17
    box('top', W, D, top, 0, 0, H - top, 'foilwhite', bevel=2)
    for x in (-1, 1):
        for y in (-1, 1):
            box(f'leg_{x}_{y}', leg, leg, H - top,
                x * (W - leg) / 2, y * (D - leg) / 2, 0, 'foilwhite', bevel=1.5)
    box('shelf', W - 2 * leg, D - 8, shelf, 0, 0, 132, 'foilwhite', bevel=1.2)
    finish('IKEA_LACK_TV', (W, D, H), 'ikea-lack-tv-bench-white')


def nesna():
    reset()
    W, D, H = 360, 350, 450  # SPEC
    # PHOTO square legs, exposed shelf slats and inset tempered glass.
    post, rim = 24, 30
    glass = material('clear_glass', color=(.92, .97, .96), roughness=.14)
    glass.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = .95
    for side in (-1, 1):
        x = side * (W - post) / 2
        y = side * (D - post) / 2
        for end in (-1, 1):
            box(f'leg_{side}_{end}', post, post, H, x, end * (D - post) / 2,
                0, 'bamboo', bevel=1.4, grain='z')
        box(f'top_side_{side}', post, D - 2 * post, rim, x, 0, H - rim, 'bamboo', grain='y')
        box(f'top_end_{side}', W - 2 * post, post, rim, 0, y, H - rim, 'bamboo', grain='x')
        box(f'shelf_rail_{side}', 23, D - 2 * post, 28, x, 0, 138, 'bamboo', grain='y')
    for i in range(7):
        box(f'shelf_slat_{i}', W - post, 22, 13, 0, (i - 3) * 43, 166, 'bamboo', grain='x')
    box('glass_top', W - 2 * post, D - 2 * post, 5, 0, 0, H - 8, 'clear_glass', bevel=.5)
    finish('IKEA_NESNA', (W, D, H), 'ikea-nesna-bedside-bamboo')


def karmsund():
    reset()
    W, D, H = 400, 450, 1670  # SPEC
    # PHOTO three-sided frame support, mirror glass inset and ornamental scrolls.
    material('mirror', color=(.83, .91, .94), roughness=.13, metallic=.91)
    rail, frame_depth, frame_bottom, frame_top = 13, 20, 53, 1604
    frame_y = -D / 2 + frame_depth / 2
    for side in (-1, 1):
        x = side * (W - rail) / 2
        box(f'frame_{side}', rail, frame_depth, frame_top, x, frame_y, 0, 'powderblack', bevel=1)
        tube(f'easel_{side}', [(x, frame_y + 16, 1005), (x, D / 2 - 7, 8)],
             7, 'powderblack')
        cyl(f'easel_foot_{side}', 7, 10, x, D / 2 - 7, 0, 'plasticblack')
        tube(f'stay_{side}', [(x, frame_y + 10, 550), (x, 107, 550)], 4, 'powderblack')
    box('frame_bottom', W - 2 * rail, frame_depth, rail, 0, frame_y, frame_bottom, 'powderblack')
    box('frame_top', W - 2 * rail, frame_depth, rail, 0, frame_y, frame_top - rail, 'powderblack')
    box('glass', W - 2 * rail, 4, frame_top - frame_bottom - 2 * rail,
        0, frame_y - 4, frame_bottom + rail, 'mirror', bevel=.5)
    for side in (-1, 1):
        for index, cx in enumerate((39, 109, 162)):
            points = []
            for step in range(35):
                angle = math.radians(200 + 330 * step / 34)
                radius = (44 - 8 * index) * (1 - .78 * step / 34)
                points.append((side * (cx + radius * math.cos(angle)), frame_y,
                               1624 + radius * .67 * math.sin(angle)))
            tube(f'scroll_{side}_{index}', points, 2.6, 'powderblack')
    crown = [(x, frame_y, H - 3 - 42 * (x / 105) ** 2) for x in range(-105, 106, 7)]
    tube('crown', crown, 3, 'powderblack')
    finish('IKEA_KARMSUND', (W, D, H), 'ikea-karmsund-mirror-black')


def hisense_tv():
    reset()
    W, D, H = 725, 183, 472  # SPEC 32A4R including stand
    body_h, body_d = 429, 78  # SPEC without stand
    # PHOTO screen bezel, faceted rear cover and two angled stand feet.
    material('screen', color=(.016, .020, .025), roughness=.25, clearcoat=.5)
    z = H - body_h
    box('bezel', W, 24, body_h, 0, -34, z, 'powderblack', bevel=2)
    box('lcd', W - 12, 1, body_h - 19, 0, -46, z + 13, 'screen', bevel=.5)
    box('rear_cover', W - 92, body_d - 22, 278,
        0, -22 + (body_d - 22) / 2, z + 22, 'plasticblack', bevel=11, segs=5)
    for side in (-1, 1):
        x = side * 270
        box(f'foot_{side}', 23, D, 8, x, 0, 0, 'plasticblack', bevel=3)
        tube(f'stand_front_{side}', [(x, -75, 7), (x - side * 16, -27, z + 5)], 7, 'powderblack')
        tube(f'stand_rear_{side}', [(x, 73, 7), (x - side * 16, -27, z + 5)], 7, 'powderblack')
    finish('HISENSE_32A4R', (W, D, H), 'hisense-32a4r-tv-black')


def iris_fridge():
    reset()
    W, D, H = 478, 508, 850  # SPEC PRC-C092D-W
    # PHOTO door proportions, recessed grips, cabinet seams and hinge caps.
    material('fridge_white', color=(.86, .85, .81), roughness=.28, clearcoat=.25)
    material('fridge_trim', color=(.49, .51, .51), roughness=.52)
    door_d, divider = 46, 565
    box('cabinet', W, D - door_d, H - 18, 0, door_d / 2, 18, 'fridge_white', bevel=11, segs=5)
    for name, low, high in (('refrigerator', 20, divider - 2), ('freezer', divider + 2, H - 2)):
        box(name, W - 3, door_d - 1, high - low, 0, -D / 2 + door_d / 2 - .5,
            low, 'fridge_white', bevel=8, segs=5)
    for name, z in (('lower_grip', divider - 22), ('upper_grip', divider + 6)):
        box(name, 157, 2, 16, -118, -D / 2 + 1, z, 'fridge_trim', bevel=.9)
    for x in (-181, 181):
        for y in (-183, 184):
            cyl(f'foot_{x}_{y}', 19, 20, x, y, 0, 'plasticblack')
    finish('IRIS_PRC_C092D_W', (W, D, H), 'iris-prc-c092d-fridge-white')


def iris_washer():
    reset()
    W, D, H = 500, 535, 845  # SPEC body excluding hoses
    foot_height = 20  # SPEC manual outline drawing
    # PHOTO top-loading lid, front control strip, panel divisions and body radii.
    material('washer_white', color=(.85, .84, .82), roughness=.33)
    material('washer_panel', color=(.94, .93, .90), roughness=.39)
    box('body', W - 6, D - 6, H - foot_height - 45, 0, 0, foot_height,
        'washer_white', bevel=19, segs=6)
    box('top_rim', W, D, 43, 0, 0, H - 47, 'washer_panel', bevel=16, segs=5)
    box('lid_gap', 442, 391, 3, 0, 27, H - 5, 'powderblack', bevel=1.4)
    box('lid', 438, 387, 4, 0, 27, H - 4, 'washer_white', bevel=1.4)
    box('lid_pull', 107, 17, 1, 0, -147, H - .5, 'powderblack', bevel=.4)
    box('display', 82, 19, 1, 11, -209, H - 1, 'plasticblack', bevel=.45)
    for x in (-181, -138, -93, 106, 155, 194):
        cyl(f'control_{x}', 8.5, 3, x, -208, H - 4, 'washer_white')
    for x in (-206, 206):
        for y in (-213, 213):
            cyl(f'foot_{x}_{y}', 24, foot_height + 1, x, y, 0, 'plasticblack')
    finish('IRIS_ITW_50B01_W', (W, D, H), 'iris-itw-50b01-washer-white')


def nitori_sofa():
    reset()
    W, D, H, seat_h, leg_h = 1320, 780, 780, 380, 120  # SPEC
    # PHOTO rounded slim arms, deep back cushion and tapered legs.
    for side in (-1, 1):
        for end in (-1, 1):
            cyl(f'leg_{side}_{end}', 24, leg_h + 4, side * 551, end * 284, 0,
                'beech', verts=32)
        soft_box(f'arm_{side}', 125, D, 292, side * (W - 125) / 2, 0, leg_h + 16,
                 'green_fabric', radius=35)
    soft_box('base', W - 190, D - 21, 124, 0, 0, leg_h, 'green_fabric', radius=25)
    soft_box('seat', W - 234, 555, 150, 0, -99, seat_h - 150, 'green_fabric', radius=44)
    soft_box('back_structure', W - 186, 177, 545, 0, 301.5, leg_h + 4,
             'green_fabric', radius=47)
    back = soft_box('back_cushion', W - 214, 231, 424, 0, 246, H - 424,
                    'green_fabric', radius=50, segs=8)
    # PHOTO gentle rake of the cushion and four fabric-covered buttons.
    slope = .19
    for vertex in back.data.vertices:
        vertex.co.y += (vertex.co.z - H * MM) * slope
    uv_grain(back, None, TILE['green_fabric'], rnd=False)
    tuft_z = 636
    front_y = 246 - 231 / 2 + (tuft_z - H) * slope
    for i in range(4):
        cyl(f'tuft_{i}', 8.5, 4, (i - 1.5) * 220, front_y, tuft_z, 'green_fabric', axis='y')
    finish('NITORI_N_PACK4', (W, D, H), 'nitori-n-pack4-sofa-green')


def nitori_nnv001():
    reset()
    W, D, H = 450, 330, 520  # SPEC NNV001 45 MBR
    # PHOTO softly asymmetric top, tapered underside, and offset pedestal.
    count = 96
    vertices = []
    for z, inset in ((H - 21, .90), (H - 11, .99), (H - 2, 1), (H, .987)):
        for i in range(count):
            angle = 2 * math.pi * i / count
            depth = math.sin(angle)
            width = math.cos(angle) * (1 + .22 * depth ** 3)
            vertices.append((W / 2 * width * inset * MM, D / 2 * depth * inset * MM, z * MM))
    faces = [tuple(reversed(range(count)))]
    for row in range(3):
        lower, upper = row * count, (row + 1) * count
        for i in range(count):
            following = (i + 1) % count
            faces.append((lower + i, lower + following, upper + following, upper + i))
    faces.append(tuple(range(3 * count, 4 * count)))
    mesh = bpy.data.meshes.new('oak_veneer_top')
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    top = bpy.data.objects.new('oak_veneer_top', mesh)
    bpy.context.scene.collection.objects.link(top)
    mesh.materials.append(M('oak_medium'))
    uv_grain(top, 'x', TILE['oak_medium'], rnd=False)
    for face in mesh.polygons:
        face.use_smooth = len(face.vertices) == 4
    base = cyl('steel_base', 135, 7, 0, 8, 0, 'powderblack', verts=96)
    bevel = base.modifiers.new('Rounded steel edge', 'BEVEL')
    bevel.width, bevel.segments = 1.1 * MM, 3
    bpy.context.view_layer.objects.active = base
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    cyl('offset_steel_post', 18, H - 25, -35, -83, 6, 'powderblack', verts=48)
    cyl('mounting_plate', 32, 4, -35, -83, H - 24, 'powderblack', verts=48)
    finish('NITORI_NNV001', (W, D, H), 'nitori-nnv001-side-table-medium-brown')


def lowya_suratobi():
    reset()
    W, D, H = 1200, 2180, 788  # SPEC single frame only
    mattress_w, mattress_d = 970, 1950  # SPEC compatible mattress maximum
    # PHOTO six deck boards, recessed base, and shallow headboard cabinet.
    wood, head_depth, panel = 'oak_print', 210, 20
    foot_y, back_y = -D / 2, D / 2
    head_front = back_y - head_depth
    deck_bottom, deck_t, gap = 147, 23, 15
    deck = head_front - foot_y
    board = (deck - 5 * gap) / 6
    for i in range(6):
        y = foot_y + board / 2 + i * (board + gap)
        box(f'deck_board_{i}', W, board, deck_t, 0, y, deck_bottom, wood, grain='x')
    for x in (-mattress_w / 2 + 45, 0, mattress_w / 2 - 45):
        box(f'deck_support_{x}', 27, mattress_d - 20, deck_bottom + 1,
            x, head_front - mattress_d / 2, 0, wood, grain='y')
    box('foot_lip', W, 11, 13, 0, foot_y + 5.5, deck_bottom + deck_t - 1, wood,
        bevel=1, grain='x')
    shelf_z, door_height = 548, 203
    for side in (-1, 1):
        box(f'head_side_{side}', panel, head_depth, H, side * (W - panel) / 2,
            back_y - head_depth / 2, 0, wood, grain='z')
    box('head_cap', W - 2 * panel, head_depth, panel,
        0, back_y - head_depth / 2, H - panel, wood, grain='x')
    box('head_front', W - 2 * panel, panel, shelf_z,
        0, head_front + panel / 2, 0, wood, grain='x')
    box('head_rear', W - 2 * panel, 15, H - shelf_z - panel,
        0, back_y - 7.5, shelf_z, wood, grain='x')
    box('shelf_floor', W - 2 * panel, head_depth - 10, 18,
        0, back_y - head_depth / 2 - 4, shelf_z, wood, grain='x')
    # PHOTO two sliding display panels resting on offset tracks.
    for index, x in enumerate((-397, 398)):
        y = head_front + 18 + index * 14
        box(f'display_panel_{index}', 343, 12, door_height, x, y, shelf_z + 19, wood, grain='x')
        box(f'display_ledge_{index}', 343, 22, 31, x, y - 10, shelf_z + 20, wood, grain='x')
    box('outlet_plate', 101, 31, 2, 204, head_front + 96,
        shelf_z + 18, 'plasticblack', bevel=1)
    finish('LOWYA_SURATOBI', (W, D, H), 'lowya-suratobi-single-shabby-natural')


def nitori_shine():
    reset()
    W, D, H = 750, 500, 315  # SPEC white 7550
    # PHOTO rounded glossy top, tapered steel legs and folding mounts.
    material('shine_white', color=(.87, .87, .85), roughness=.27, clearcoat=.32)
    box('rounded_top', W, D, 19, 0, 0, H - 19, 'shine_white', bevel=8.5, segs=8)
    for x in (-1, 1):
        for y in (-1, 1):
            width, depth = 38, 17
            foot_x, foot_y = x * 301, y * 194
            top_x, top_y = x * 285, y * 177
            bounds = [(foot_x, foot_y, 19, 13, 0), (top_x, top_y, width, depth, H - 19)]
            vertices = [(MM * (cx + sx * w / 2), MM * (cy + sy * d / 2), MM * z)
                        for cx, cy, w, d, z in bounds for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            mesh = bpy.data.meshes.new('tapered_steel_leg')
            mesh.from_pydata(vertices, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4),
                                             (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
            mesh.update()
            leg = bpy.data.objects.new(f'leg_{x}_{y}', mesh)
            bpy.context.scene.collection.objects.link(leg)
            mesh.materials.append(M('shine_white'))
            box(f'hinge_{x}_{y}', 49, 37, 6, top_x, top_y, H - 24, 'shine_white', bevel=1.5)
    finish('NITORI_SHINE', (W, D, H), 'nitori-shine-7550-folding-table-white')


def nitori_ryuku():
    reset()
    W, D, H = 440, 440, 450  # SPEC dark brown
    # PHOTO bent laminated-plywood side frames and upholstered seat profile.
    material('ryuku_fabric', normal='beige_normal', color=(.16, .09, .073),
             roughness=.9, sheen=.32)
    material('ryuku_wood', normal='oak_medium_normal', rough_map='oak_medium_rough',
             color=(.125, .061, .037), normal_strength=.29, clearcoat=.2)
    TILE['ryuku_fabric'] = TILE['beige']
    TILE['ryuku_wood'] = TILE['oak_medium']
    outer = [(-220, 0), (-172, 378), (-163, 416), (-142, 440), (-112, 450),
             (112, 450), (142, 440), (163, 416), (172, 378), (220, 0)]
    inner = [(199, 0), (151, 378), (145, 407), (126, 426), (109, 429),
             (-109, 429), (-126, 426), (-145, 407), (-151, 378), (-199, 0)]
    for side in (-1, 1):
        profile = outer + inner
        count = len(profile)
        vertices = [(MM * (side * (W / 2 - 15 - 26 * z / H) + across), MM * y, MM * z)
                    for across in (-15, 15) for y, z in profile]
        faces = [tuple(reversed(range(count))), tuple(range(count, 2 * count))]
        for i in range(count):
            nxt = (i + 1) % count
            faces.append((i, nxt, nxt + count, i + count))
        mesh = bpy.data.meshes.new('bent_plywood_profile')
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        sculpt = bmesh.new()
        sculpt.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(sculpt, faces=list(sculpt.faces))
        sculpt.to_mesh(mesh)
        sculpt.free()
        support = bpy.data.objects.new(f'bent_frame_{side}', mesh)
        bpy.context.scene.collection.objects.link(support)
        mesh.materials.append(M('ryuku_wood'))
        uv_grain(support, 'z', TILE['ryuku_wood'], rnd=False)
    for y in (-1, 1):
        box(f'apron_{y}', 338, 17, 38, 0, y * 119, 380, 'ryuku_wood', grain='x')
    soft_box('upholstered_seat', 350, 296, 42, 0, 0, H - 42, 'ryuku_fabric', radius=19)
    finish('NITORI_RYUKU', (W, D, H), 'nitori-ryuku-stool-dark-brown')


def nitori_calabo():
    reset()
    W, D, H = 419, 298, 878  # SPEC 3-tier regular LC01
    inner_w, inner_d, inner_h = 390, 280, 850  # SPEC clear interior before shelves
    side = (W - inner_w) / 2
    shelf = (H - inner_h) / 2
    # PHOTO recessed back and evenly spaced shelf positions.
    for sign in (-1, 1):
        x = sign * (W - side) / 2
        box(f'side_{sign}', side, D, H, x, 0, 0, 'whitewash', bevel=.7, grain='z')
    for i, height in enumerate((0, 290, 574, H - shelf)):
        box(f'shelf_{i}', inner_w, inner_d, shelf, 0, -D / 2 + inner_d / 2,
            height, 'whitewash', bevel=.7, grain='x')
    box('back', inner_w, 3, inner_h, 0, -D / 2 + inner_d + 1.5,
        shelf, 'whitewash', bevel=.4, grain='z')
    finish('NITORI_CALABO', (W, D, H), 'nitori-ncalabo-lc01-whitewash')


def nitori_stain_rack():
    reset()
    W, D, H = 796, 500, 1800  # SPEC 1880 BR
    # PHOTO square steel frame, tie rails, three wood-effect shelves and hanging pole.
    rail = 22
    for side in (-1, 1):
        x = side * (W - rail) / 2
        for end in (-1, 1):
            y = end * (D - rail) / 2
            box(f'upright_{side}_{end}', rail, rail, H, x, y, 0, 'powderblack', bevel=1)
        for i, z in enumerate((45, 361, 675, 985, 1295, 1605, H - rail)):
            box(f'tie_{side}_{i}', 15, D - rail, 12, x, 0, z, 'powderblack', bevel=.6)
    for i, z in enumerate((74, 443, H - 28)):
        box(f'shelf_{i}', W - 2 * rail, D - 12, 24, 0, 0, z, 'oak_medium', grain='x')
        for end in (-1, 1):
            box(f'crossbar_{i}_{end}', W - rail, 15, 17, 0, end * (D - rail) / 2,
                z - 13, 'powderblack', bevel=.8)
    box('lower_shelf_backrail', W - 2 * rail, 15, 120, 0, D / 2 - 24, 465,
        'oak_medium', grain='x')
    cyl('hanging_pole', 13, W - 35, 0, 0, H - 101, 'powderblack', axis='x')
    finish('NITORI_STAIN', (W, D, H), 'nitori-n-stain-1880-hanger-brown')


def nitori_nnv_desk():
    reset()
    W, D, H = 1000, 450, 720  # SPEC NNV001 100 MBR
    # PHOTO softened wood top and black steel frame with rear and side ties.
    top, rail = 26, 23
    box('oak_veneered_top', W, D, top, 0, 0, H - top, 'oak_medium',
        bevel=7, segs=6, grain='x')
    for side in (-1, 1):
        x = side * (W / 2 - 38)
        for end in (-1, 1):
            y = end * (D / 2 - 28)
            box(f'leg_{side}_{end}', rail, rail, H - top, x, y, 0, 'powderblack', bevel=1)
        box(f'lower_tie_{side}', rail, D - 56, rail, x, 0, 94, 'powderblack', bevel=1)
        box(f'upper_tie_{side}', rail, D - 56, rail, x, 0, H - top - rail,
            'powderblack', bevel=1)
    box('rear_tie', W - 76, rail, rail, 0, D / 2 - 28, 94, 'powderblack', bevel=1)
    finish('NITORI_NNV_DESK', (W, D, H), 'nitori-nnv001-desk-medium-brown')


def lowya_ameli():
    reset()
    W, D, H = 850, 450, 770  # SPEC marble white/white
    # PHOTO glass top, white frame, centered keyboard shelf and right drawer.
    material('ameli_steel', color=(.90, .90, .89), roughness=.38)
    leg, top = 21, 8
    box('marbled_glass_top', W, D, top, 0, 0, H - top, 'marble_print', bevel=2, segs=5)
    for x in (-1, 1):
        for y in (-1, 1):
            box(f'leg_{x}_{y}', leg, leg, H - top, x * (W / 2 - 17),
                y * (D / 2 - 17), 0, 'ameli_steel', bevel=1)
        box(f'side_apron_{x}', 19, D - 26, 100, x * (W / 2 - 18), 0,
            H - top - 100, 'foilwhite', bevel=1)
    box('rear_apron', W - 48, 17, 91, 0, D / 2 - 18, H - top - 91, 'foilwhite')
    box('keyboard_tray', 532, 355, 16, -119, -19, 681, 'foilwhite', bevel=2)
    box('keyboard_front', 530, 17, 40, -119, -193, 666, 'foilwhite', bevel=2)
    box('drawer_front', 218, 17, 87, 275, -199, 665, 'foilwhite', bevel=1.2)
    box('drawer_bottom', 218, 360, 14, 275, -11, 665, 'foilwhite', bevel=1)
    cyl('drawer_knob', 11, 14, 275, -212, 712, 'ameli_steel', axis='y')
    box('lower_rear_brace', W - 47, 15, 18, 0, D / 2 - 17, 185,
        'ameli_steel', bevel=1)
    finish('LOWYA_AMELI', (W, D, H), 'lowya-ameli-desk-marble-white')


def lowya_beglaita():
    reset()
    W, D, H = 350, 350, 400  # SPEC shabby natural
    # PHOTO flush front door, recessed plinth and open cable storage at the back.
    wood, board, base = 'oak_print', 16, 31
    box('plinth', W - 26, D - 25, base, 0, 2, 0, 'powderblack', bevel=.8)
    box('top', W, D, board, 0, 0, H - board, wood, grain='x')
    box('bottom', W - 3, D - 4, board, 0, 0, base, wood, grain='x')
    for side in (-1, 1):
        box(f'panel_{side}', board, D - 18, H - base - board,
            side * (W - board) / 2, 4, base, wood, grain='z')
    box('door', W - 3, 15, H - base - board - 4,
        0, -D / 2 + 8, base + 2, wood, bevel=.7, grain='z')
    box('adjustable_shelf', W - 2 * board, 223, board, 0, -39, 188, wood, grain='x')
    box('cable_compartment_partition', W - 2 * board, board, H - base - 2 * board,
        0, 61, base + board, wood, grain='z')
    box('power_strip', 87, 30, 4, 0, 116, base + board, 'plasticblack', bevel=1.4)
    finish('LOWYA_BEGLAITA', (W, D, H), 'lowya-beglaita-nightstand-shabby-natural')


def lowya_quoming():
    reset()
    W, D, H = 900, 320, 900  # SPEC 3-tier white/gold
    # PHOTO capsule shelves, gold uprights, side supports and rear X-brace.
    material('brushed_gold', color=(.43, .29, .12), roughness=.43, metallic=.68)
    radius = D / 2
    profile = arc((W / 2 - radius, 0), radius, -90, 90, n=36)
    profile += arc((-W / 2 + radius, 0), radius, 90, 270, n=36)
    count = len(profile)
    for index, z in enumerate((86, 456, 862)):
        vertices = [(x * MM, y * MM, pz * MM) for pz in (z, z + 17) for x, y in profile]
        faces = [tuple(reversed(range(count))), tuple(range(count, 2 * count))]
        for j in range(count):
            nxt = (j + 1) % count
            faces.append((j, nxt, nxt + count, j + count))
        mesh = bpy.data.meshes.new('white_capsule_shelf')
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        shelf = bpy.data.objects.new(f'shelf_{index}', mesh)
        bpy.context.scene.collection.objects.link(shelf)
        mesh.materials.append(M('foilwhite'))
        uv_grain(shelf, None, TILE['foilwhite'], rnd=False)
    for side in (-1, 1):
        x = side * 264
        for end in (-1, 1):
            cyl(f'upright_{side}_{end}', 9, H, x, end * 121, 0, 'brushed_gold', verts=24)
        for i, z in enumerate((84, 270, 451, 622, 859)):
            tube(f'crossbar_{side}_{i}', [(x, -121, z), (x, 121, z)],
                 6.5, 'brushed_gold')
        tube(f'rear_brace_{side}', [(x, 121, 197), (-x, 121, 751)], 6, 'brushed_gold')
    finish('LOWYA_QUOMING', (W, D, H), 'lowya-quoming-shelf-white-gold')


def lowya_domis():
    reset()
    W, D, H = 1000, 700, 700  # SPEC 100 cm desk only
    # PHOTO full slab sides, cable shelf and modesty panel underneath.
    wood, panel, top = 'oak_print', 27, 27
    for side in (-1, 1):
        box(f'side_{side}', panel, D - 23, H - top, side * (W - panel) / 2,
            11.5, 0, wood, bevel=1.2, grain='z')
    top_mesh = box('worktop', W, D, top, 0, 0, H - top, wood, bevel=1.6, grain='x')
    notch = box('cable_notch_tool', 160, 44, top + 4, 0, D / 2 - 3,
                H - top - 2, 'powderblack', bevel=4)
    cut = top_mesh.modifiers.new('Rear cable notch', 'BOOLEAN')
    cut.operation, cut.object = 'DIFFERENCE', notch
    bpy.context.view_layer.objects.active = top_mesh
    bpy.ops.object.modifier_apply(modifier=cut.name)
    bpy.data.objects.remove(notch, do_unlink=True)
    box('modesty_panel', W - 2 * panel, 19, 238, 0, 280, 208, wood, grain='x')
    box('cable_shelf', W - 2 * panel, 143, 18, 0, 277, 486, wood, grain='x')
    box('cable_shelf_front', W - 2 * panel, 15, 35, 0, 213, 489, wood, grain='x')
    box('back_strip', W - 2 * panel, 16, 102, 0, D / 2 - 13,
        H - top - 102, wood, grain='x')
    finish('LOWYA_DOMIS', (W, D, H), 'lowya-domis-desk-100-shabby-natural')


def lowya_branch():
    reset()
    W, D, H = 1000, 450, 380  # SPEC light brown/light grey, drawers closed
    # PHOTO two flush drawers and four tapered natural-wood legs.
    wood, base_z, apron = 'oak_print', 256, 106
    box('top', W, D, H - base_z - apron, 0, 0, base_z + apron,
        wood, bevel=1.4, grain='x')
    box('drawer_case_bottom', W - 2, D - 2, 16, 0, 0, base_z,
        wood, bevel=.8, grain='x')
    for side in (-1, 1):
        box(f'end_{side}', 18, D - 3, apron, side * (W - 18) / 2,
            0, base_z, wood, bevel=.8, grain='y')
        box(f'drawer_{side}', 475, 17, 84, side * 239, -D / 2 + 10,
            base_z + 14, wood, bevel=1.4, grain='x')
        for end in (-1, 1):
            bpy.ops.mesh.primitive_cone_add(
                vertices=40, radius1=11 * MM, radius2=20 * MM, depth=(base_z + 1) * MM,
                location=(side * 418 * MM, end * 159 * MM, (base_z + 1) * MM / 2))
            leg = bpy.context.object
            leg.name = f'tapered_leg_{side}_{end}'
            leg.data.materials.append(M('beech'))
            for face in leg.data.polygons:
                face.use_smooth = len(face.vertices) == 4
            uv_grain(leg, 'z', TILE['beech'], rnd=False)
    box('rear_panel', W - 33, 17, apron, 0, D / 2 - 10, base_z,
        wood, bevel=.8, grain='x')
    finish('LOWYA_BRANCH', (W, D, H), 'lowya-branch-living-table-light-brown')


BUILDS = {'mydal': mydal, 'kallax': kallax, 'lack': lack, 'mulig': mulig, 'chair': chair,
          'tarva': tarva, 'vevelstad': vevelstad, 'lisabo': lisabo, 'gunde': gunde,
          'muji_microwave': muji_microwave, 'lack_tv': lack_tv, 'nesna': nesna,
          'karmsund': karmsund, 'hisense_tv': hisense_tv, 'iris_fridge': iris_fridge,
          'iris_washer': iris_washer, 'nitori_sofa': nitori_sofa, 'nitori_nnv001': nitori_nnv001,
          'lowya_suratobi': lowya_suratobi, 'nitori_shine': nitori_shine,
          'nitori_ryuku': nitori_ryuku, 'nitori_calabo': nitori_calabo,
          'nitori_stain_rack': nitori_stain_rack, 'nitori_nnv_desk': nitori_nnv_desk,
          'lowya_ameli': lowya_ameli, 'lowya_beglaita': lowya_beglaita,
          'lowya_quoming': lowya_quoming, 'lowya_domis': lowya_domis, 'lowya_branch': lowya_branch}
for n in (sys.argv[1:] or BUILDS):
    BUILDS[n]()
