import bpy, bmesh, mathutils, os, shutil, math

os.chdir(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.context.preferences.filepaths.save_version = 0


def make_material(name, color, glow=0.0, roughness=0.72):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*color, 1)
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = m.diffuse_color
    b.inputs["Roughness"].default_value = roughness
    if glow:
        b.inputs["Emission Color"].default_value = m.diffuse_color
        b.inputs["Emission Strength"].default_value = glow
    return m


for name, color in dict(
    Brick="985342",
    Limestone="e3d7be",
    Roof="657175",
    Metal="b4c0c6",
    Frame="34454b",
    Glass="497884",
    Plaster="fbefd9",
    Floor="c1d1c6",
    Oak="dbac73",
    Slate="859297",
).items():
    rgb = tuple((c / 255) ** 2.2 for c in bytes.fromhex(color))
    make_material(name, rgb, roughness=0.23 if name == "Glass" else 0.72)


parts = {}


def box(m, x, y, w, d, z, h, angle=0):
    v, f = parts.setdefault(group + " | " + m, ([], []))
    n = len(v)
    for k in [0, h]:
        for a, b in [(0, 0), (w, 0), (w, d), (0, d)]:
            v.append(
                (
                    x + a * math.cos(angle) + k * math.sin(angle),
                    y + b,
                    z - a * math.sin(angle) + k * math.cos(angle),
                )
            )
    for face in [
        (3, 2, 1, 0),
        (4, 5, 6, 7),
        (0, 1, 5, 4),
        (1, 2, 6, 5),
        (2, 3, 7, 6),
        (3, 0, 4, 7),
    ]:
        f.append([n + i for i in face])


def block(x, y, w, d, h, m="Brick"):
    box(m, x, y, w, d, 0, h)
    box("Limestone", x - 0.09, y - 0.09, w + 0.18, d + 0.18, h, 0.21)
    box("Roof", x + 0.19, y + 0.19, w - 0.38, d - 0.38, h + 0.21, 0.06)
    box("Limestone", x - 0.05, y - 0.05, w + 0.1, d + 0.1, 0, 0.53)


# Facade coordinates run along the wall, with positive offsets facing outward.
def facade(x, y, length, normal, count, h, curtain=False, historic=False):
    def panel(m, t, w, z, height, depth):
        u, v = normal
        if u:
            box(m, x + min(0, u * depth), y + t, depth, w, z, height)
        else:
            box(m, x + t, y + min(0, v * depth), w, depth, z, height)

    step = length / count
    for i in range(count):
        width = step * (1 if curtain else 0.52 if historic else 0.74)
        start = step * i + (step - width) / 2
        spans = (
            [(0.65, h - 1)]
            if curtain
            else [(0.75, h - 5), (h - 3.2, 1.9)] if historic else [(0.6, h - 2.9)]
        )
        for z, height in spans:
            panel("Glass", start, width, z, height, 0.1)
            for j in range(1, round(height / 1.55)):
                panel(
                    "Frame",
                    start,
                    width,
                    z + j * height / round(height / 1.55),
                    0.06,
                    0.14,
                )
            for j in range(4):
                panel("Frame", start + width * j / 3 - 0.035, 0.07, z, height, 0.17)
            if not historic:
                panel(
                    "Metal" if curtain else "Limestone",
                    start - 0.08,
                    0.16,
                    z,
                    height,
                    0.29,
                )
    if not historic:
        panel("Limestone", 0, length, 3.1, 0.32, 0.32)
    else:
        panel("Limestone", 0, length, h - 3.95, 0.24, 0.19)


group = "Power station"
block(-16.9, -20.4, 17, 53.1, 16)
for u, x in [(-1, -16.9), (1, 0.1)]:
    facade(x, -8, 33.6, (u, 0), 6, 16, historic=True)
# Standing seam ridge and clerestory vents
vertices, faces = parts["Power station | Brick"]
for end in [-20.4, 32.7]:
    n = len(vertices)
    vertices.extend([(-16.9, end, 16), (0.1, end, 16), (-8.4, end, 20.48)])
    faces.append([n, n + 1, n + 2] if end < 0 else [n + 2, n + 1, n])
for side in [-1, 1]:
    a = side * 0.46
    x = -8.4 if side == 1 else -17.15
    z = 20.48 if side == 1 else 16.14
    box("Metal", x, -20.5, 9.76, 53.3, z, 0.28, a)
    for i in range(54):
        box("Roof", x, -20.45 + i, 9.76, 0.048, z + 0.28, 0.05, a)
for y in [-8, 7, 22]:
    box("Roof", -9.45, y, 2.1, 2, 19.3, 1.96)
    box("Metal", -9.65, y - 0.2, 2.5, 2.4, 21.26, 0.23)
group = "Red Cedar entrance"
for y, d, w in [(-11.7, 17.4, 24.9), (13.1, 19.5, 27.1)]:
    block(0.1, y, w, d, 10)
    facade(0.1 + w, y, d, (1, 0), 4, 10, historic=True)
block(0.1, 5.7, 28.9, 7.4, 11.3, "Frame")
facade(29, 5.7, 7.4, (1, 0), 3, 11.3, True)
box("Metal", 29, 7.2, 1.7, 4, 3, 0.2)
for north in [True, False]:
    group = "North labs" if north else "South labs"
    y, d, w = (32.6, 26.6, 26.5) if north else (-55.8, 35.4, 38.4)
    block(-11.8, y, w, d, 16)
    facade(
        -11.8,
        59.2 if north else -55.8,
        w,
        (0, 1 if north else -1),
        4 if north else 5,
        16,
    )
    facade(
        -11.8,
        47.3 if north else -55.8,
        11.9 if north else 26.2,
        (-1, 0),
        2 if north else 4,
        16,
    )
    if north:
        block(14.7, 42, 2.9, 17.2, 16, "Frame")
        facade(17.6, 42, 17.2, (1, 0), 6, 16, True)
    else:
        block(18.1, -57.3, 18.4, 1.5, 16)
        block(26.6, -55.8, 8.7, 30.6, 16)
        facade(35.3, -55.8, 30.6, (1, 0), 6, 16, True)
        facade(18.1, -57.3, 18.4, (0, -1), 3, 16)
    # Inset mechanical penthouses and bank of fans
    py = 35 if north else -53
    box("Metal", -9, py, 21 if north else 32, 14, 16.28, 5)
    box("Roof", -9.1, py - 0.1, 21.2 if north else 32.2, 14.2, 21.28, 0.17)
    for i in range(7):
        box("Roof", -7 + 2.6 * i, py + 15, 2.3, 4, 16.3, 1.45)
        for j in range(2):
            box("Frame", -6.6 + 2.6 * i, py + 15.3 + j * 1.9, 1.5, 1.5, 17.75, 0.13)
    group += " west"
    by = 33.5 if north else -29.6
    block(-19, by, 7.3, 13.8, 16, "Limestone")
    facade(-18.9, by + 13.8 if north else by, 7, (0, 1 if north else -1), 3, 16, True)
    block(-23.7, 25.6 if north else -20.4, 6.8, 8, 15.85)
    for x, b, w, d, h in [
        (-30.9, by, 12, 13.8, 14.7),
        (-25.2, 25.6 if north else -12.5, 8.4, 4.5, 16.5),
    ]:
        block(x, b, w, d, h, "Frame")
        facade(x, b, d, (-1, 0), round(d / 2), h, True)
        for sign in [-1, 1]:
            facade(x, b + (d if sign == 1 else 0), w, (0, sign), round(w / 2), h, True)
for key, (v, f) in parts.items():
    group, mat = key.split(" | ")
    if group not in bpy.data.collections:
        scene.collection.children.link(bpy.data.collections.new(group))
    me = bpy.data.meshes.new(key)
    me.from_pydata(v, [], f)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.0001)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(key, me)
    bpy.data.collections[group].objects.link(ob)
    me.materials.append(bpy.data.materials[mat])

green = make_material("Mint beacon", (0.005, 0.95, 0.26), glow=1.1, roughness=0.4)
frame_mat = bpy.data.materials["Frame"]
beacons = [("stem-2f-atrium", (-15, 45, 16.6), "North overlook, 2HW6")]
anchors = []
for name, loc, note in beacons:
    bpy.ops.object.empty_add(location=loc)
    anchor = bpy.context.object
    anchor.name = name
    anchor["placement"] = note
    anchors.append(anchor)
    for radius, width, m in [
        (2.7, 0.16, green),
        (1.8, 0.38, frame_mat),
        (1.8, 0.28, green),
    ]:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=radius,
            minor_radius=width,
            major_segments=48,
            minor_segments=8,
            location=(0, 0, 0.35 if m == green else 0.08),
        )
        ring = bpy.context.object
        ring.parent = anchor
        ring.data.materials.append(m)
        ring.name = f"{name} ring"
        bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_ico_sphere_add(
        subdivisions=3, radius=1.75, location=(0, 0, 2.3)
    )
    dot = bpy.context.object
    dot.parent = anchor
    dot.data.materials.append(green)
    dot.name = f"{name} beacon"
    bpy.ops.object.shade_smooth()

glb_path = os.path.abspath("stem.glb")
bpy.ops.export_scene.gltf(
    filepath=glb_path,
    export_format="GLB",
    export_apply=True,
    export_extras=True,
)

# Studio setup is excluded from GLB.
scene.render.engine = "CYCLES"
scene.cycles.samples = 5
scene.cycles.use_denoising = True
scene.render.resolution_x = 1100
scene.render.resolution_y = 980
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.view_settings.view_transform = "Standard"
scene.world = bpy.data.worlds.new("Studio")
scene.world.color = (0.64, 0.72, 0.8)

bpy.ops.object.camera_add(location=(-172, 102, 145))
cam = scene.camera = bpy.context.object
cam.rotation_euler = (
    (mathutils.Vector((0, 0, 5)) - cam.location).to_track_quat("-Z", "Y").to_euler()
)
cam.data.type = "ORTHO"
cam.data.ortho_scale = 159

bpy.ops.object.light_add(type="SUN", location=(-120, 80, 140))
key = bpy.context.object
key.rotation_euler = (-key.location).to_track_quat("-Z", "Y").to_euler()
key.data.energy = 3
key.data.angle = 0.18

for anchor in anchors:
    bpy.ops.object.light_add(
        type="POINT", location=anchor.location + mathutils.Vector((0, 0, 3))
    )
    lamp = bpy.context.object
    lamp.data.energy = 2200
    lamp.data.color = (0.01, 1, 0.29)
    lamp.data.shadow_soft_size = 2.5
    lamp.data.use_shadow = False

bpy.ops.mesh.primitive_plane_add(size=800)
ground = bpy.context.object
ground.name = "Studio floor"
ground.data.materials.append(make_material("Pine", (0.016, 0.06, 0.058)))
ground.hide_set(True)

png_path = os.path.abspath("stem.png")
scene.render.filepath = png_path
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath("stem.blend"))
bpy.ops.render.render(write_still=True)

models_dir = os.path.abspath(os.path.join("..", "..", "mobile", "assets", "models"))
os.makedirs(models_dir, exist_ok=True)
shutil.copy2(glb_path, os.path.join(models_dir, "stem.glb"))
shutil.copy2(png_path, os.path.join(models_dir, "stem.png"))
