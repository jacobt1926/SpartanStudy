"""Render the four small study scenes. Run with blender -b -t 4 -P prototypes/vibes/build.py."""
from math import cos, sin, pi
from pathlib import Path

import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[2] / "mobile" / "assets" / "vibes"
OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 36
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 256
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.world = bpy.data.worlds.new("Ambient")
scene.world.color = (0.38, 0.43, 0.50)

palette = {
    "pine": "086351", "leaf": "21be7d", "mint": "8ae8b1", "lime": "c2ed80",
    "cream": "fff2d9", "white": "fcfcfb", "oak": "e9a968", "brown": "713e29",
    "gold": "ffb62d", "peach": "ff885d", "ink": "153847", "teal": "28adac",
    "sky": "6bcaf6", "purple": "7872ce", "bulb": "fff692",
}
materials = {}
for name, code in palette.items():
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = tuple((c / 255) ** 2.2 for c in bytes.fromhex(code)) + (1,)
    bsdf.inputs["Roughness"].default_value = 0.36
    if name == "bulb":
        bsdf.inputs["Emission Color"].default_value = (1, 0.76, 0.33, 1)
        bsdf.inputs["Emission Strength"].default_value = 1.4
    materials[name] = mat


def finish(color, bevel=0):
    obj = bpy.context.object
    obj.data.materials.append(materials[color])
    if bevel:
        edge = obj.modifiers.new("Rounded edges", "BEVEL")
        edge.width, edge.segments = bevel, 5
        edge.harden_normals = True
        obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj


def box(pos, size, color, radius=0.045, yaw=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler.z = yaw
    return finish(color, radius)


def disc(pos, radius, depth, color, bevel=0.025, top=None):
    bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=radius,
        radius2=top if top is not None else radius, depth=depth, location=pos)
    return finish(color, bevel)


def rod(a, b, r, color):
    a, b = Vector(a), Vector(b)
    obj = disc((a + b) / 2, r, (a - b).length, color, r / 3)
    obj.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()


def ball(pos, radius, color):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=pos)
    bpy.ops.object.shade_smooth()
    return finish(color)


def book(x, y, z, color, angle):
    for height in (0.035, 0.235):
        box((x, y, z + height), (1.48, 1.1, 0.07), color, yaw=angle)
    box((x, y, z + 0.135), (1.39, 1.03, 0.18), "cream", yaw=angle)
    box((x - 0.69 * cos(angle), y - 0.69 * sin(angle), z + 0.135),
        (0.12, 1.1, 0.27), color, yaw=angle)


def focus():
    book(-0.18, 0, 0, "pine", -0.12)
    book(-0.14, -0.03, 0.27, "teal", 0.15)
    book(-0.12, -0.02, 0.54, "mint", -0.05)
    box((-0.24, -0.53, 0.73), (0.15, 0.42, 0.025), "peach")
    disc((0.26, 0.05, 0.88), 0.32, 0.14, "pine", 0.055)
    points = [(0.26, 0.05, 0.92), (0.57, 0.09, 1.55), (-0.13, 0.02, 1.89)]
    for a, b in zip(points, points[1:]):
        rod(a, b, 0.063, "ink")
    for pos in points:
        ball(pos, 0.107, "gold")
    lamp = disc((-0.26, -0.04, 1.71), 0.47, 0.46, "leaf", 0.064, 0.22)
    lamp.rotation_euler = (-0.24, 0.6, 0)
    ball((-0.43, -0.11, 1.49), 0.18, "bulb")


def casual():
    disc((0, 0, 0.09), 1.03, 0.18, "peach", 0.08)
    disc((0, 0, 0.16), 0.93, 0.09, "gold", 0.04)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.325, minor_radius=0.093,
        location=(0.68, 0.06, 0.69), rotation=(pi / 2, 0, 0.32))
    finish("cream")
    disc((0, 0, 0.67), 0.55, 0.94, "cream", 0.12, 0.69)
    disc((0, 0, 1.135), 0.59, 0.025, "brown", 0.008)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.616, minor_radius=0.05, location=(0, 0, 1.14))
    finish("white")
    for i in range(3):
        drop = ball((0.03, 0.05 + i * 0.125, 1.148), 0.2 - 0.033 * i, "cream")
        drop.scale = (1.45, 0.45, 0.08)
    for i in (-1, 0, 1):
        points = [(i * 0.225 + 0.058 * sin(j * pi / 8), -0.07, 1.32 + j * (0.036 if i else 0.046)) for j in range(16)]
        for a, b in zip(points, points[1:]):
            rod(a, b, 0.043, "cream")


def group():
    for angle, color in zip((0.2, 2.31, 4.4), ("gold", "sky", "leaf")):
        x, y = cos(angle), sin(angle)
        for u in (-0.26, 0.26):
            for v in (-0.24, 0.24):
                a, b = x * (1 + u) - y * v, y * (1 + u) + x * v
                rod((a, b, 0), (a, b, 0.53), 0.055, "oak")
        box((x, y, 0.55), (0.74, 0.78, 0.19), color, 0.09, angle)
        box((x * 1.31, y * 1.31, 0.91), (0.18, 0.79, 0.83), color, 0.085, angle)
    disc((0, 0, 0.5), 0.16, 1, "pine")
    disc((0, 0, 0.97), 0.87, 0.18, "cream", 0.072)
    box((0.14, -0.19, 1.11), (0.65, 0.43, 0.085), "ink", yaw=0.25)
    lid = box((0.09, 0.04, 1.35), (0.65, 0.055, 0.51), "teal", 0.026, 0.25)
    lid.rotation_euler.x = -0.23
    box((-0.41, -0.13, 1.09), (0.25, 0.4, 0.06), "peach", yaw=-0.3)
    disc((0.4, 0.42, 1.2), 0.105, 0.28, "gold")


def explore():
    disc((0, 0, 0.15), 1.05, 0.27, "pine", 0.12)
    disc((0, 0, 0.27), 1.04, 0.16, "lime", 0.075)
    for x, y, scale in ((-0.53, 0.22, 1), (0.06, 0.56, 0.67)):
        rod((x, y, 0.28), (x, y, 0.95), 0.095, "brown")
        for i, shade in enumerate(("pine", "leaf", "mint")):
            disc((x, y, 0.5 + (0.45 + i * 0.34) * scale), (0.54 - i * 0.079) * scale,
                0.89 * scale, shade, 0.075, 0.015)
    for x, y in ((-0.35, -0.73), (-0.09, -0.5), (0.16, -0.26)):
        disc((x, y, 0.366), 0.17, 0.06, "cream")
    x, y = 0.56, -0.1
    rod((x, y, 0.33), (x, y, 1.07), 0.085, "ink")
    pin = ball((x, y, 1.36), 0.37, "peach")
    pin.scale = (1, 0.62, 1)
    pin.rotation_euler.z = 0.31
    disc((x, y, 1.04), 0.04, 0.61, "peach", 0.04, 0.35)
    ball((x + 0.06, y - 0.19, 1.4), 0.155, "cream")


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


bpy.ops.object.camera_add(location=(3.7, -7.7, 5.7))
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
for position, power in [((-3, -4, 6), 470), ((4, -2, 4), 210), ((1, 4, 5), 370)]:
    bpy.ops.object.light_add(type="AREA", location=position)
    light = bpy.context.object
    light.data.shape, light.data.size, light.data.energy = "DISK", 4.5, power
    aim(light, (0, 0, 0.8))

for name, build, center, size in [
    ("lock_in", focus, 0.98, 2.67), ("casual_study", casual, 0.85, 2.66),
    ("group_work", group, 0.72, 3.15), ("somewhere_new", explore, 0.97, 2.68),
]:
    build()
    aim(scene.camera, (0, 0, center))
    scene.camera.data.ortho_scale = size
    scene.render.filepath = str(OUT / (name + ".png"))
    bpy.ops.render.render(write_still=True)
    for obj in list(scene.objects):
        if obj.type == "MESH":
            bpy.data.objects.remove(obj, do_unlink=True)
