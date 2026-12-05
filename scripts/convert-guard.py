# Turns the security guard's source files into public/models/cyber/guard.glb.
#
# The sources are not in this repository (about 85 MB): the avatar "Security_Male_01" of the
# Microsoft Rocketbox Avatar Library (MIT), its textures and twelve animations, listed in
# public/models/cyber/LICENSE.txt. Download the avatar and its textures into one folder, the
# animations into another (the twelve listed in CLIPS), then run, with Blender 5.x:
#
#   blender --background --factory-startup --python scripts/convert-guard.py -- <avatar folder> <animations folder> <out.glb> [preview.png]
#
# What it does: keeps 5 face shapes, halves the textures, fits each animation to this avatar's
# skeleton (the animations are made for a generic one), takes the walk's forward motion out (the
# museum's code moves him along his way), gives him a mug in his right hand, and writes everything
# as one GLB. The optional preview re-imports the GLB, seats him at a copy of the SOC-01 desk and
# renders him seated and drinking, to check the result by eye.
import bpy, sys, math
from mathutils import Vector, Matrix
from bpy_extras import anim_utils

args = sys.argv[sys.argv.index("--") + 1:]
raw, anims, out = args[0], args[1], args[2]
preview = args[3] if len(args) > 3 else None

# Name in the GLB -> source file (all_animations_max_motextr_static, except the walk: _xy).
CLIPS = {
    "sit": "m_sit_table_breathe_01",
    "look": "m_sit_table_idle_look_around",
    "think": "m_sit_table_gestic_thoughtful",
    "yawn": "m_sit_table_idle_yawn",
    "stand": "m_idle_breathe_01",
    "walk": "m_walk_slow_01",
    "drink": "m_drink_drinking",
    # His words to the visitor: a wave hello, the hands while he talks, applause for a challenge solved, and the
    # cup held in front of him while he brings it (his arm is then reached out by the museum's code).
    "wave": "m_wave_01",
    "talk": "m_gestic_talk_neutral_01",
    "clap": "m_claphands_01",
    "applaud": "m_claphands_02",
    "hold": "m_drink_idle",
}
# Long sources cut to their first seconds (the museum plays them back and forth, or once): a smaller file.
TRIM = {"talk": 8, "clap": 4, "applaud": 5, "hold": 6}
# The walk carries its forward motion in the pelvis: it is taken out, the code walks him instead.
IN_PLACE = {"walk"}
KEEP_SHAPES = {"Basis", "AU_45_Blink", "AU_61_EyesTurnLeft", "AU_62_EyesTurnRight", "AK_25_JawOpen"}
FACE = ("Eye", "Jaw", "Lip", "lip", "Tongue", "Mouth", "Masseter", "Caninus", "Cheek", "Eyebrow", "Nose")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.fbx(filepath=raw + "/Security_Male_01_facial.fbx")
av = next(o for o in bpy.data.objects if o.type == "ARMATURE")
mesh = next(o for o in bpy.data.objects if o.type == "MESH")
av.name = "Guard"
mesh.name = "GuardBody"
if av.animation_data:
    av.animation_data.action = None
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)

# Shape keys: keep the few the museum drives (blink, eyes, the jaw for the yawn).
names = [k.name for k in mesh.data.shape_keys.key_blocks]
print("ALL SHAPES", names)
for name in names:
    if name not in KEEP_SHAPES:
        mesh.shape_key_remove(mesh.data.shape_keys.key_blocks[name])
print("KEPT", [k.name for k in mesh.data.shape_keys.key_blocks])

# Materials: drop the textures that were not downloaded (the specular maps), halve the others.
for mat in bpy.data.materials:
    tree = mat.node_tree
    for node in list(tree.nodes):
        if node.type == "TEX_IMAGE" and (node.image is None or not node.image.has_data):
            if node.image:
                try:
                    node.image.reload()
                except Exception:
                    pass
            if node.image is None or node.image.size[0] == 0:
                tree.nodes.remove(node)
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.7
    bsdf.inputs["Metallic"].default_value = 0.0
    print("MAT", mat.name, [(l.from_node.type, l.from_socket.name, l.to_node.type, l.to_socket.name) for l in tree.links])
for img in bpy.data.images:
    if img.size[0] > 1024:
        w, h = img.size[:]
        img.scale(1024, max(1, h * 1024 // w))
        print("IMG", img.name, img.size[:])

pelvis_rest = (av.matrix_world @ av.data.bones["Bip01 Pelvis"].head_local).z
print("PELVIS", pelvis_rest)

def options():
    wanted = dict(only_selected=False, do_pose=True, do_object=False, do_visual_keying=True,
                  do_constraint_clear=False, do_parents_clear=False, do_clean=False,
                  do_location=True, do_rotation=True, do_scale=False, do_bbone=False, do_custom_props=False)
    import dataclasses
    return anim_utils.BakeOptions(**{f.name: wanted.get(f.name, False) for f in dataclasses.fields(anim_utils.BakeOptions)})

def pelvis_world():
    return (av.matrix_world @ av.pose.bones["Bip01 Pelvis"].matrix).translation.copy()

def in_place(f0, f1):
    """Takes the walk's forward drift out of the pelvis, frame by frame (the sway stays). Returns metres per second."""
    pb = av.pose.bones["Bip01 Pelvis"]
    scene.frame_set(f0)
    start = pelvis_world()
    scene.frame_set(f1)
    end = pelvis_world()
    drift = end - start
    drift.z = 0
    for f in range(f0, f1 + 1):
        scene.frame_set(f)
        world = av.matrix_world @ pb.matrix
        world.translation -= drift * ((f - f0) / (f1 - f0))
        pb.matrix = av.matrix_world.inverted() @ world
        pb.keyframe_insert("location", frame=f)
    return drift.length / ((f1 - f0) / scene.render.fps)

for clip, file in CLIPS.items():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=f"{anims}/{file}.max.fbx")
    new = [o for o in bpy.data.objects if o not in before]
    src = next(o for o in new if o.type == "ARMATURE")
    action = src.animation_data.action
    f0, f1 = (int(round(v)) for v in action.frame_range)
    if clip in TRIM:
        f1 = min(f1, f0 + int(TRIM[clip] * scene.render.fps))
    scene.frame_set(f0)
    bpy.context.view_layer.update()
    src_pelvis = (src.matrix_world @ src.data.bones["Bip01 Pelvis"].head_local).z
    constraints = []
    for pb in av.pose.bones:
        if pb.name not in src.pose.bones or any(part in pb.name for part in FACE):
            continue
        c = pb.constraints.new("COPY_ROTATION")
        c.target, c.subtarget = src, pb.name
        constraints.append((pb, c))
        if pb.name == "Bip01 Pelvis":
            c = pb.constraints.new("COPY_LOCATION")
            c.target, c.subtarget = src, pb.name
            constraints.append((pb, c))
    baked = anim_utils.bake_action(av, action=None, frames=range(f0, f1 + 1), bake_options=options())
    baked.name = clip
    for pb, c in constraints:
        pb.constraints.remove(c)
    av.animation_data.action = baked
    speed = in_place(f0, f1) if clip in IN_PLACE else None
    scene.frame_set(f0)
    print("CLIP", clip, f0, f1, "seconds", round((f1 - f0) / scene.render.fps, 2), "src pelvis", round(src_pelvis, 3),
          "pelvis now", tuple(round(v, 3) for v in pelvis_world()), "speed m/s", speed and round(speed, 3), "constraints", len(constraints))
    av.animation_data.action = None
    track = av.animation_data.nla_tracks.new()
    track.name = clip
    track.strips.new(clip, f0, baked)
    track.mute = True
    for o in new:
        bpy.data.objects.remove(o, do_unlink=True)
    for pb in av.pose.bones:
        pb.matrix_basis.identity()

for a in list(bpy.data.actions):
    if a.name not in CLIPS:
        bpy.data.actions.remove(a)

# The mug, held in the right hand: placed in the palm in the drink's first pose, then carried by the hand bone.
for t in av.animation_data.nla_tracks:
    t.mute = t.name != "drink"
scene.frame_set(1)
bpy.context.view_layer.update()
bones = av.pose.bones
def world_of(name, tail=False):
    pb = bones[name]
    return av.matrix_world @ (pb.tail if tail else pb.head)
wrist = world_of("Bip01 R Hand")
knuckles = (world_of("Bip01 R Finger1") + world_of("Bip01 R Finger2") + world_of("Bip01 R Finger3")) / 3
thumb = world_of("Bip01 R Finger0")
print("HAND", tuple(round(v, 3) for v in wrist), tuple(round(v, 3) for v in knuckles), tuple(round(v, 3) for v in thumb))
along = (knuckles - wrist).normalized()
# The palm faces the thumb's side of the hand; the mug stands upright, between the fingers and the thumb.
inward = (thumb - (wrist + along * (thumb - wrist).dot(along))).normalized()
centre = wrist + along * 0.06 + inward * 0.055
mug_mat = bpy.data.materials.new("GuardMug")
mug_mat.use_nodes = True
mug_bsdf = next(n for n in mug_mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
mug_bsdf.inputs["Base Color"].default_value = (0.86, 0.84, 0.8, 1)
mug_bsdf.inputs["Roughness"].default_value = 0.45
bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.038, depth=0.095, location=centre)
mug = bpy.context.active_object
mug.name = "GuardMug"
mug.data.materials.append(mug_mat)
# A dark disc of coffee just under the rim.
coffee_mat = bpy.data.materials.new("GuardCoffee")
coffee_mat.use_nodes = True
coffee_bsdf = next(n for n in coffee_mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
coffee_bsdf.inputs["Base Color"].default_value = (0.09, 0.045, 0.02, 1)
coffee_bsdf.inputs["Roughness"].default_value = 0.2
bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.034, depth=0.004, location=centre + Vector((0, 0, 0.04)))
top = bpy.context.active_object
top.data.materials.append(coffee_mat)
bpy.ops.object.select_all(action="DESELECT")
top.select_set(True)
mug.select_set(True)
bpy.context.view_layer.objects.active = mug
bpy.ops.object.join()
held = mug.matrix_world.copy()
mug.parent = av
mug.parent_type = "BONE"
mug.parent_bone = "Bip01 R Hand"
bpy.context.view_layer.update()
mug.matrix_world = held
bpy.context.view_layer.update()

for t in av.animation_data.nla_tracks:
    t.mute = False
scene.frame_set(0)

bpy.ops.object.select_all(action="DESELECT")
bpy.ops.export_scene.gltf(
    filepath=out, export_format="GLB", export_animations=True, export_animation_mode="NLA_TRACKS",
    export_anim_slide_to_zero=True, export_frame_step=2, export_image_format="WEBP", export_image_quality=82,
    export_morph=True, export_morph_normal=False, export_skins=True, export_optimize_animation_size=True,
    export_yup=True, export_cameras=False, export_lights=False,
)
print("EXPORTED", out)

if preview:
    # The same scene, after the export, with a copy of the SOC-01 desk and its chair (soc-room.ts) in the room's
    # coordinates turned to Blender's (x, -z, y): he sits with his pelvis at SEAT, facing the CCTV wall.
    # (Rendered here rather than from a re-import: Blender's glTF importer misplaces objects held by a bone.)
    try:
        base = av.matrix_world.copy()
        SEAT = (0.0, -8.55, 0.03)  # x, z, lift (room coordinates)
        def room(x, y, z):
            return (x, -z, y)
        def block(w, h, d, x, y, z):
            bpy.ops.mesh.primitive_cube_add(size=1, location=room(x, y, z))
            bpy.context.active_object.scale = (w, d, h)
        block(2.8, 0.05, 1.0, 0, 0.76, -9.3)
        for x in (-1.35, 1.35):
            block(0.05, 0.74, 0.9, x, 0.37, -9.3)
        block(0.9, 0.03, 0.28, 0, 0.795, -9.0)
        block(0.5, 0.08, 0.5, 0, 0.48, -8.45)
        block(0.5, 0.6, 0.06, 0, 0.82, -8.2)
        for x in (-0.5, 0.5):
            block(0.92, 0.54, 0.04, x, 1.34, -9.55)
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        scene.collection.objects.link(cam)
        scene.camera = cam
        scene.render.engine = "BLENDER_WORKBENCH"
        scene.display.shading.color_type = "TEXTURE"
        scene.display.shading.light = "STUDIO"
        scene.render.resolution_x, scene.render.resolution_y = 700, 700
        def shot(clip, frame, at, look, name, turn, place):
            for t in av.animation_data.nla_tracks:
                t.mute = t.name != clip
            # The source faces -y in Blender (+z in the file): turn by pi to face the CCTV wall (-z in the room).
            av.matrix_world = Matrix.Translation(place) @ Matrix.Rotation(turn, 4, "Z") @ base
            scene.frame_set(frame)
            bpy.context.view_layer.update()
            cam.location = Vector(at)
            cam.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
            scene.render.filepath = preview.replace(".png", f"-{name}.png")
            bpy.ops.render.render(write_still=True)
            print("PREVIEW", scene.render.filepath)
        seat = room(SEAT[0], SEAT[2], SEAT[1])
        shot("sit", 10, room(1.6, 1.5, -7.0), room(0, 0.9, -8.9), "seated", math.pi, seat)
        shot("sit", 10, room(2.4, 1.1, -8.6), room(0, 0.8, -8.7), "seated-side", math.pi, seat)
        shot("drink", 160, room(0.5, 1.6, 1.3), room(0, 1.4, 0), "drinking", 0, room(0, 0, 0))
        shot("drink", 20, room(-0.2, 1.3, 0.8), room(-0.15, 1.05, 0.15), "holding", 0, room(0, 0, 0))
        shot("walk", 10, room(2.5, 1.2, 1.5), room(0, 0.9, 0), "walking", 0, room(0, 0, 0))
        for clip, frame in (("wave", 30), ("talk", 60), ("clap", 30), ("applaud", 30), ("hold", 30)):
            shot(clip, frame, room(0.4, 1.5, 2.2), room(0, 1.1, 0), clip, 0, room(0, 0, 0))
    except Exception as error:
        import traceback
        traceback.print_exc()
        print("PREVIEW FAILED", error)
