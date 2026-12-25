"""Сборка ассетов игры «Тише» в чистом Blender.

  blender -b --factory-startup --python-exit-code 1 -P blender/build.py -- scene
  blender -b --factory-startup --python-exit-code 1 -P blender/build.py -- actors
  blender -b --factory-startup --python-exit-code 1 -P blender/build.py -- bake tube,street,honey,color сэмплы размер
  blender -b --factory-startup --python-exit-code 1 -P blender/build.py -- shot room|actors файл.png

scene пишет tishe.blend и геометрию зала, остальные шаги читают готовый tishe.blend.
"""
import json
import math
import os
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

import lib  # noqa: E402

BLEND = HERE / "tishe.blend"
OUT = HERE.parent / "public" / "assets"
RAW = pathlib.Path(os.environ.get("TISHE_TMP", HERE / "_tmp")) / "bake"
CAM = dict(loc=(0, -12.2, 6.55), target=(0, -2.1, 0.78), fov=31.5)


def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def cycles(samples):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "OPTIX"
    p.refresh_devices()
    for d in p.devices:
        d.use = d.type == "OPTIX"
    s.cycles.device = "GPU"
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = False
    s.cycles.max_bounces = 6
    s.cycles.diffuse_bounces = 5
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.cycles.sample_clamp_indirect = 4
    if not s.world:
        s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    for n in s.world.node_tree.nodes:
        if n.type == "BACKGROUND":
            n.inputs[0].default_value = (0, 0, 0, 1)
    return s


def camera(loc=None, target=None, fov=None):
    c = bpy.data.cameras.new("cam")
    c.sensor_fit = "VERTICAL"
    c.angle = math.radians(fov or CAM["fov"])
    o = bpy.data.objects.new("cam", c)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc or CAM["loc"]
    o.rotation_euler = (Vector(target or CAM["target"]) - Vector(o.location)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = o


def select(objs):
    bpy.context.view_layer.update()
    for o in list(bpy.data.objects):
        if o.name in bpy.context.view_layer.objects:
            o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def unwrap(o, margin=0.0016):
    """Одна развёртка и для краски, и для света; масштаб островов одинаковый."""
    while o.data.uv_layers:
        o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name="UVMap")
    select([o])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=0.0, area_weight=0.6)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=margin, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")


def floor():
    import bmesh
    import room
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((-room.W, -room.D, 0), (room.W, -room.D, 0), (room.W, 0, 0), (-room.W, 0, 0))]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new("UVMap")
    for lp, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uv].uv = c
    me = bpy.data.meshes.new("floor")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(lib.worn("floor", "#a3271b", "#6d170f", "#c14a34", scale=0.9, amount=0.6, gloss=1.0))
    o = bpy.data.objects.new("floor", me)
    bpy.context.scene.collection.objects.link(o)
    return o


def export(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    todo = []
    for o in objs:
        todo += [o, *o.children_recursive]
    for o in todo:
        o.select_set(True)
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT / name), export_format="GLB", use_selection=True, export_yup=True,
                              export_materials="NONE", export_vertex_color="ACTIVE", export_all_vertex_colors=False,
                              export_active_vertex_color_when_no_material=True, export_animations=False,
                              export_skins=False, export_morph=False, export_apply=False)
    print("EXPORT", name, (OUT / name).stat().st_size // 1024, "KB", lib.tris([o for o in todo if o.type == "MESH"]), "tris")


def scene():
    import room
    clean()
    objs, m, cells = room.build()
    objs["floor"] = floor()
    for k in ("props", "shell"):
        print("TRIS", k, lib.tris([objs[k]]))
        unwrap(objs[k], 0.0012 if k == "props" else 0.002)
    for o in objs.values():
        lib.paint(o)
    for g, ls in room.lights().items():
        for l in ls:
            l["group"] = g
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
    export(list(objs.values()), "room.glb")
    (OUT / "layout.json").write_text(json.dumps(dict(
        cells=cells, combY=room.COMB_Y, board=room.BOARD, door=room.DOOR, window=room.WIN,
        half=room.W, depth=room.D, height=room.H, cam=CAM)), encoding="utf-8")


def actors():
    import actors as A
    import room
    clean()
    objs = A.build(room.mats())
    for o in objs:
        for q in (o, *o.children_recursive):
            if q.type == "MESH":
                lib.paint(q)
    export(objs, "actors.glb")
    RAW.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(RAW.parent / "actors.blend"), compress=True)


def bake(kind, samples, size):
    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    s = cycles(samples)
    for o in bpy.data.objects:
        if o.type == "LIGHT":
            o.hide_render = kind in ("color", "ao") or o["group"] != kind
    b = s.render.bake
    b.margin = 16
    b.margin_type = "EXTEND"
    b.use_clear = True
    if kind != "ao":
        b.use_pass_direct = b.use_pass_indirect = kind != "color"
        b.use_pass_color = kind == "color"
    RAW.mkdir(parents=True, exist_ok=True)
    names = [n for n in ("props", "shell", "floor") if not (kind == "color" and n == "floor")]
    for n in names:
        o = bpy.data.objects[n]
        sz = size if n == "props" else size // 2
        img = bpy.data.images.new(f"{n}_{kind}", sz, sz, float_buffer=True, alpha=False)
        img.colorspace_settings.name = "Linear Rec.709"
        for mt in o.data.materials:
            nt = mt.node_tree
            t = nt.nodes.get("BAKE") or nt.nodes.new("ShaderNodeTexImage")
            t.name = "BAKE"
            t.image = img
            nt.nodes.active = t
        select([o])
        bpy.ops.object.bake(type="AO" if kind == "ao" else "DIFFUSE")
        px = np.empty(sz * sz * 4, "f4")
        img.pixels.foreach_get(px)
        np.save(RAW / f"{n}_{kind}.npy", px.reshape(sz, sz, 4)[..., :3])
        print("BAKED", n, kind, flush=True)


def shot(what, path, samples=48):
    if what == "room":
        bpy.ops.wm.open_mainfile(filepath=str(BLEND))
        s = cycles(samples)
        camera()
        s.render.resolution_x, s.render.resolution_y = 1280, 720
    else:
        bpy.ops.wm.open_mainfile(filepath=str(RAW.parent / "actors.blend"))
        s = cycles(samples)
        roots = [o for o in bpy.data.objects if not o.parent and o.type in ("MESH", "EMPTY")]
        people = [o for o in roots if o.type == "EMPTY"]
        rest = [o for o in roots if o.type == "MESH"]
        for i, o in enumerate(people):
            o.location = (-2 + i * 0.95, 0, 0)
        for i, o in enumerate(rest):
            big = max(o.dimensions)
            k = min(3.5, 0.5 / max(big, 0.02))
            o.scale = (k,) * 3
            o.location = (-3.1 + (i % 11) * 0.62, -1.1 - (i // 11) * 0.8, 0.02)
        for loc, e in (((-3, -5, 5), 300), ((4, -3, 4), 200)):
            d = bpy.data.lights.new("k", "AREA")
            d.energy, d.size = e, 2
            l = bpy.data.objects.new("k", d)
            s.collection.objects.link(l)
            l.location = loc
            l.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        lib.box((12, 12, .1), (0, 0, -.05), lib.flat("g", "#777777"), 0)
        camera((0, -8, 4.4), (0, -0.9, 0.55), 30)
        s.render.resolution_x, s.render.resolution_y = 1500, 950
    s.cycles.use_denoising = True
    s.view_settings.view_transform = "AgX"
    s.render.filepath = path
    s.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


def main():
    a = sys.argv[sys.argv.index("--") + 1:]
    if a[0] == "scene":
        scene()
    elif a[0] == "actors":
        actors()
    elif a[0] == "bake":
        for kind in a[1].split(","):
            bake(kind, 1 if kind == "color" else int(a[2]), int(a[3]) * (2 if kind == "color" else 1))
    elif a[0] == "shot":
        shot(a[1], a[2])


main()
