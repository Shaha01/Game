"""Кирпичики для моделей: всё строится из кода, без внешних ассетов и аддонов.

Координаты Blender: x вправо, y вглубь (задняя стена y=0, зал уходит в минус), z вверх.
"""
import math
import random

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

TAU = math.tau


def srgb(hexstr, a=1.0):
    h = hexstr.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, a)


# ---------- материалы ----------

def flat(name, color, gloss=0.0, emit=0.0):
    """Ровная краска. gloss уходит в вершинный цвет и работает уже в игре."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    c = srgb(color) if isinstance(color, str) else color
    b.inputs["Base Color"].default_value = c
    b.inputs["Roughness"].default_value = 0.9
    b.inputs["Metallic"].default_value = 0.0
    if emit:
        b.inputs["Emission Color"].default_value = c
        b.inputs["Emission Strength"].default_value = emit
    m["gloss"] = gloss
    m["rgb"] = list(c[:3])
    m.diffuse_color = c
    return m


def worn(name, base, dark, light=None, scale=2.0, amount=0.5, stretch=(1, 1, 1),
         detail=8.0, gloss=0.0, drip=0.0, band=None):
    """Краска с потёками и вытертостями. band = (высота, цвет ниже неё, цвет каймы)."""
    m = flat(name, base, gloss)
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    b = next(x for x in n if x.type == "BSDF_PRINCIPLED")
    geo = n.new("ShaderNodeNewGeometry")
    mapping = n.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = stretch
    l.new(geo.outputs["Position"], mapping.inputs["Vector"])

    def noise(sc, det, rough=0.6, dist=0.0):
        x = n.new("ShaderNodeTexNoise")
        x.inputs["Scale"].default_value = sc
        x.inputs["Detail"].default_value = det
        x.inputs["Roughness"].default_value = rough
        x.inputs["Distortion"].default_value = dist
        l.new(mapping.outputs["Vector"], x.inputs["Vector"])
        return x.outputs[0]

    def ramp(src, a, b_):
        r = n.new("ShaderNodeMapRange")
        r.inputs["From Min"].default_value = a
        r.inputs["From Max"].default_value = b_
        l.new(src, r.inputs["Value"])
        return r.outputs["Result"]

    def mix(fac, a, b_):
        x = n.new("ShaderNodeMix")
        x.data_type = "RGBA"
        if isinstance(fac, float):
            x.inputs["Factor"].default_value = fac
        else:
            l.new(fac, x.inputs["Factor"])
        for sock, v in ((6, a), (7, b_)):
            if isinstance(v, str):
                x.inputs[sock].default_value = srgb(v)
            else:
                l.new(v, x.inputs[sock])
        return x.outputs[2]

    def mul(a, k):
        x = n.new("ShaderNodeMath")
        x.operation = "MULTIPLY"
        l.new(a, x.inputs[0])
        if isinstance(k, float):
            x.inputs[1].default_value = k
        else:
            l.new(k, x.inputs[1])
        return x.outputs[0]

    col = base
    if band:
        sep = n.new("ShaderNodeSeparateXYZ")
        l.new(geo.outputs["Position"], sep.inputs[0])
        h, low, edge = band
        below = ramp(sep.outputs["Z"], h + 0.004, h - 0.004)
        inedge = ramp(sep.outputs["Z"], h + 0.044, h + 0.036)
        col = mix(below, mix(inedge, base, edge), low)
    stains = mul(ramp(noise(scale, detail, 0.65, 0.4), 0.46, 0.72), float(amount))
    col = mix(stains, col, dark)
    if light:
        rub = mul(ramp(noise(scale * 2.7, detail, 0.7), 0.55, 0.75), float(amount * 0.8))
        col = mix(rub, col, light)
    if drip:
        dm = n.new("ShaderNodeMapping")
        dm.inputs["Scale"].default_value = (7, 7, 0.35)
        l.new(geo.outputs["Position"], dm.inputs["Vector"])
        dn = n.new("ShaderNodeTexNoise")
        dn.inputs["Scale"].default_value = 1.6
        dn.inputs["Detail"].default_value = 6
        l.new(dm.outputs["Vector"], dn.inputs["Vector"])
        col = mix(mul(ramp(dn.outputs[0], 0.55, 0.8), float(drip)), col, dark)
    l.new(col, b.inputs["Base Color"])
    return m


# ---------- геометрия ----------

def _finish(bm, name, mat, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True, angle=35):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if mat:
        me.materials.append(mat)
    o.location = loc
    o.rotation_euler = Euler(rot)
    if smooth:
        shade(o, angle)
    return o


def shade(o, angle=35):
    """Сглаживание с жёсткими рёбрами круче angle градусов."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    lim = math.radians(angle)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > lim)
    bm.to_mesh(o.data)
    bm.free()
    return o


def box(size, loc, mat, bevel=0.01, rot=(0, 0, 0), segs=2, name="box"):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel:
        b = min(bevel, min(size) * 0.45)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=segs, affect="EDGES",
                        profile=0.5, clamp_overlap=True)
    return _finish(bm, name, mat, loc, rot, angle=50)


def cyl(r, h, loc, mat, segs=20, rot=(0, 0, 0), r2=None, bevel=0.0, name="cyl"):
    """Цилиндр с центром в loc, ось по z до поворота."""
    prof = [(0, -h / 2), (r, -h / 2), (r if r2 is None else r2, h / 2), (0, h / 2)]
    if bevel:
        t = r if r2 is None else r2
        prof = [(0, -h / 2), (r - bevel, -h / 2), (r, -h / 2 + bevel),
                (t, h / 2 - bevel), (t - bevel, h / 2), (0, h / 2)]
    return lathe(prof, loc, mat, segs, rot, name)


def lathe(profile, loc, mat, segs=20, rot=(0, 0, 0), name="lathe", angle=35):
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(TAU * i / segs), r * math.sin(TAU * i / segs), z))
                          for i in range(segs)])
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            u = []
            for v in q:
                if v not in u:
                    u.append(v)
            if len(u) >= 3:
                bm.faces.new(u)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(bm, name, mat, loc, rot, angle=angle)


def ball(size, loc, mat=None, rot=(0, 0, 0), sub=3, name="ball"):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=0.5)
    s = (size,) * 3 if isinstance(size, (int, float)) else size
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    return _finish(bm, name, mat, loc, rot, angle=180)


def tube(points, r, mat, cyclic=False, res=4, seg=8, smooth=True, name="tube"):
    """Труба по точкам."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = max(0, res - 2)
    cu.resolution_u = seg
    cu.use_fill_caps = not cyclic
    if smooth:
        s = cu.splines.new("NURBS")
        s.points.add(len(points) - 1)
        for p, q in zip(s.points, points):
            p.co = (*q, 1)
        s.order_u = 3
        s.use_endpoint_u = True
    else:
        s = cu.splines.new("POLY")
        s.points.add(len(points) - 1)
        for p, q in zip(s.points, points):
            p.co = (*q, 1)
    s.use_cyclic_u = cyclic
    return _curve_to_mesh(cu, name, mat, 45)


def _curve_to_mesh(cu, name, mat, angle):
    tmp = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    me.materials.clear()
    if mat:
        me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return shade(o, angle)


def text(body, size, loc, mat, rot=(math.pi / 2, 0, 0), align="CENTER", bold=0.0, depth=0.0,
         squeeze=1.0, spacing=1.0, name="text"):
    """Надпись геометрией: буквы остаются резкими при любом размере экрана."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.align_x = align
    cu.align_y = "CENTER"
    cu.offset = bold * size
    cu.extrude = depth
    cu.space_character = spacing
    cu.resolution_u = 3
    o = _curve_to_mesh(cu, name, mat, 30)
    o.location = loc
    o.rotation_euler = Euler(rot)
    o.scale = (squeeze, 1, 1)
    return o


def sheet(w, h, loc, mat, rot=(0, 0, 0), curl=0.0, nx=1, ny=1, seed=0, name="sheet"):
    """Бумага или ткань: плоскость с загибом."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    nx, ny = max(nx, 1), max(ny, 1)
    ph = rnd.random() * 9
    g = [[bm.verts.new(((i / nx - .5) * w, (j / ny - .5) * h,
                        curl * (math.sin(ph + i * 1.9 / nx * 3) * .3 + ((1 - j / ny) ** 2))))
          for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    return _finish(bm, name, mat, loc, rot, angle=60)


def extrude(outline, depth, loc, mat, rot=(0, 0, 0), bevel=0.0, name="extrude"):
    """Плоский контур (x, y), вытянутый по z."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in outline]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, depth), verts=[v for v in r["geom"] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    return _finish(bm, name, mat, loc, rot, angle=40)


# ---------- сборка ----------

def apply(o):
    o.data.transform(o.matrix_basis)
    if o.matrix_basis.determinant() < 0:
        o.data.flip_normals()
    o.matrix_basis = Matrix.Identity(4)
    return o


def join(objs, name, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    """Склеивает детали. Начало координат остаётся в нуле локальной сборки."""
    objs = [o for o in _flat(objs) if o]
    bm = bmesh.new()
    mats = []
    for o in objs:
        apply(o)
        idx = []
        for m in o.data.materials:
            if m not in mats:
                mats.append(m)
            idx.append(mats.index(m))
        start = len(bm.faces)
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[start:]:
            f.material_index = idx[f.material_index] if idx else 0
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    for o in objs:
        old = o.data
        bpy.data.objects.remove(o)
        if not old.users:
            bpy.data.meshes.remove(old)
    out = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(out)
    out.location = loc
    out.rotation_euler = Euler(rot)
    out.scale = (scale,) * 3
    return out


def _flat(x):
    for i in x:
        if isinstance(i, (list, tuple)):
            yield from _flat(i)
        else:
            yield i


def dup(o, loc, rot=(0, 0, 0), scale=1.0):
    d = bpy.data.objects.new(o.name, o.data.copy())
    bpy.context.scene.collection.objects.link(d)
    d.location = loc
    d.rotation_euler = Euler(rot)
    d.scale = (scale,) * 3
    return d


def clay(shapes, mat, voxel=0.02, smooth=6, faces=900, name="clay"):
    """Сливает простые формы в одну мягкую, как из пластилина."""
    o = join(shapes, name)
    o.data.materials.clear()
    o.data.materials.append(mat)
    for kind, kw in (("REMESH", dict(mode="VOXEL", voxel_size=voxel, use_smooth_shade=True)),
                     ("SMOOTH", dict(factor=0.5, iterations=smooth)),
                     ("DECIMATE", None)):
        m = o.modifiers.new(kind, kind)
        if kw is None:
            n = len(bpy.context.evaluated_depsgraph_get().id_eval_get(o).data.polygons) \
                if hasattr(bpy.context.evaluated_depsgraph_get(), "id_eval_get") \
                else len(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)
            kw = dict(ratio=min(1.0, faces / max(n * 2, 1)))
        for k, v in kw.items():
            setattr(m, k, v)
        bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    old = o.data
    o.modifiers.clear()
    o.data = me
    bpy.data.meshes.remove(old)
    me.materials.clear()
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
        p.material_index = 0
    return o


def capsule(a, b, ra, rb=None, mat=None, steps=8):
    """Набор шаров вдоль отрезка: заготовка для clay()."""
    rb = ra if rb is None else rb
    a, b = Vector(a), Vector(b)
    out = []
    for i in range(steps + 1):
        t = i / steps
        out.append(ball(2 * (ra + (rb - ra) * t), a.lerp(b, t), mat, sub=2))
    return out


def paint(o):
    """Цвет материала -> вершинный цвет (rgb = краска, a = блеск)."""
    me = o.data
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    att = me.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    for p in me.polygons:
        m = me.materials[p.material_index] if me.materials else None
        c = (*m["rgb"], m["gloss"]) if m else (1, 1, 1, 0)
        for li in p.loop_indices:
            att.data[li].color = c
    me.color_attributes.active_color = att
    return o


def tris(objs):
    return sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons)
