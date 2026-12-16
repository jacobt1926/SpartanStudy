import bpy, json, bmesh, mathutils, os, shutil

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

for key, (v, f) in json.load(open("mesh.tmp")).items():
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

# Study spot beacons projected onto the B-Wing roof over B235 (2nd floor) and B335 (3rd floor).
green = make_material("Mint beacon", (0.005, 0.95, 0.26), glow=1.1, roughness=0.4)
frame_mat = bpy.data.materials["Frame"]
beacons = [
    ("wells-hall-b-alcove", (9.75, -7.8, 17.83), "Room B235 (2nd floor)"),
    ("wells-hall-discombobulator", (0.8, -6.9, 20.63), "Room B335 (3rd floor)"),
]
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

glb_path = os.path.abspath("wells.glb")
bpy.ops.export_scene.gltf(
    filepath=glb_path,
    export_format="GLB",
    export_apply=True,
    export_extras=True,
)

# Studio setup is excluded from GLB.
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.render.resolution_x = 1100
scene.render.resolution_y = 980
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.view_settings.view_transform = "Standard"
scene.world = bpy.data.worlds.new("Studio")
scene.world.color = (0.64, 0.72, 0.8)

bpy.ops.object.camera_add(location=(170, 110, 154))
cam = scene.camera = bpy.context.object
cam.rotation_euler = (
    mathutils.Vector((0, 0, 5)) - cam.location
).to_track_quat("-Z", "Y").to_euler()
cam.data.type = "ORTHO"
cam.data.ortho_scale = 242

bpy.ops.object.light_add(type="SUN", location=(120, 80, 140))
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

png_path = os.path.abspath("wells.png")
scene.render.filepath = png_path
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath("wells.blend"))
bpy.ops.render.render(write_still=True)

models_dir = os.path.abspath(os.path.join("..", "..", "mobile", "assets", "models"))
os.makedirs(models_dir, exist_ok=True)
shutil.copy2(glb_path, os.path.join(models_dir, "wells.glb"))
shutil.copy2(png_path, os.path.join(models_dir, "wells.png"))
