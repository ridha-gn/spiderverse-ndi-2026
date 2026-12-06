# Turns a Rocketbox adult avatar into one GLB hostess, the way scripts/convert-receptionist.py makes
# public/models/accueil/receptionist.glb (same clips, same face shapes, same texture reductions).
#
# The sources: a sparse checkout of https://github.com/microsoft/Microsoft-Rocketbox (MIT) holding
#   Assets/Avatars/Adults/<avatar>/Export/<avatar>_facial.fbx
#   Assets/Avatars/Adults/<avatar>/Textures/*_{color,normal}.tga  (specular maps left out)
#   Assets/Animations/all_animations_max_motextr_static/<the clips of CLIPS>.max.fbx
# Run, with Blender 5.x:
#
#   blender --background --factory-startup --python scripts/convert-hostess.py -- <rocketbox checkout> <avatar> <out.glb> [preview.png] [node name]
#
# What it does: keeps 14 face shapes, keeps the face's colours sharp (2048 px) and halves the other
# textures, fits each animation to this avatar's skeleton (the animations are made for a generic one)
# and writes everything as one GLB. The FBX points at its textures with the author's absolute paths
# (D:\temp\...): they are pointed at the checkout's Textures folder before anything else.
import bpy, sys, math, os
from mathutils import Vector
from bpy_extras import anim_utils

args = sys.argv[sys.argv.index("--") + 1:]
repo, AVATAR, out = args[0], args[1], args[2]
preview = args[3] if len(args) > 3 and args[3] else None
NAME = args[4] if len(args) > 4 else "Host"
folder = f"{repo}/Assets/Avatars/Adults/{AVATAR}"
anims = f"{repo}/Assets/Animations/all_animations_max_motextr_static"

CLIPS = {
    "idle": "f_idle_neutral_01",
    "breathe": "f_idle_breathe_01",
    "wave": "f_wave_02",
    # Talking and working are long takes: their first twelve or fifteen seconds loop well and weigh half as much.
    "talk": ("f_gestic_talk_neutral_01", 360),
    "talk2": ("f_gestic_talk_relaxed_01", 360),
    "talk3": ("f_gestic_talk_neutral_02", 360),
    "present": "f_gestic_presentation_right_01",
    "nod": "f_gestic_listen_accept_01",
    "look": "f_idle_look_around_01",
    "hair": "f_idle_touch_hair_01",
    "work": ("f_work_table", 450),
}
KEEP_SHAPES = {
    "Basis", "AA_VI_01_PP", "AA_VI_10_aa", "AA_VI_11_E", "AA_VI_13_O", "AA_VI_14_U", "AK_25_JawOpen",
    "AU_45_Blink", "HB_07_MouthSmile", "AU_01_InnerBrowRaiser",
    "AU_61_EyesTurnLeft", "AU_62_EyesTurnRight", "AU_63_EyesUp", "AU_64_EyesDown",
}
FACE = ("Eye", "Jaw", "Lip", "lip", "Tongue", "Mouth", "Masseter", "Caninus", "Cheek", "Eyebrow", "Nose")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.fbx(filepath=f"{folder}/Export/{AVATAR}_facial.fbx")
av = next(o for o in bpy.data.objects if o.type == "ARMATURE")
mesh = next(o for o in bpy.data.objects if o.type == "MESH")
av.name = NAME
mesh.name = NAME + "Body"
if av.animation_data:
    av.animation_data.action = None
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)

# Textures: the FBX names them by the author's absolute paths; point them at the checkout's Textures folder.
for img in bpy.data.images:
    base = os.path.basename(img.filepath.replace("\\", "/"))
    local = f"{folder}/Textures/{base}"
    if base and os.path.isfile(local):
        img.filepath = local
        try:
            img.reload()
        except Exception:
            pass
    print("TEX", img.name, img.filepath, img.size[:])

# Shape keys: keep the few the museum drives (mouth, blink, eyes, smile).
names = [k.name for k in mesh.data.shape_keys.key_blocks]
print("ALL SHAPES", names)
for name in names:
    if name not in KEEP_SHAPES:
        mesh.shape_key_remove(mesh.data.shape_keys.key_blocks[name])
print("KEPT", [k.name for k in mesh.data.shape_keys.key_blocks])

# Materials: drop the textures that were not downloaded, halve the others.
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
    # The face is what the visitor looks at: its colours stay sharp.
    largest = 2048 if "head_color" in img.filepath.replace("\\", "/") else 1024
    if img.size[0] > largest:
        img.scale(largest, largest)
        print("IMG", img.name, img.size[:])

pelvis_rest = (av.matrix_world @ av.data.bones["Bip01 Pelvis"].head_local).z
print("PELVIS", pelvis_rest)

def options():
    wanted = dict(only_selected=False, do_pose=True, do_object=False, do_visual_keying=True,
                  do_constraint_clear=False, do_parents_clear=False, do_clean=False,
                  do_location=True, do_rotation=True, do_scale=False, do_bbone=False, do_custom_props=False)
    import dataclasses
    return anim_utils.BakeOptions(**{f.name: wanted.get(f.name, False) for f in dataclasses.fields(anim_utils.BakeOptions)})

for clip, source in CLIPS.items():
    file, last = source if isinstance(source, tuple) else (source, None)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=f"{anims}/{file}.max.fbx")
    new = [o for o in bpy.data.objects if o not in before]
    src = next(o for o in new if o.type == "ARMATURE")
    action = src.animation_data.action
    f0, f1 = (int(round(v)) for v in action.frame_range)
    if last:
        f1 = min(f1, last)
    scene.frame_set(f0)
    bpy.context.view_layer.update()
    # The animation skeleton is a generic one: fit its hip height to this avatar's.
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
    print("CLIP", clip, f0, f1, "src pelvis", round(src_pelvis, 3), "src bones", len(src.pose.bones), "constraints", len(constraints))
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
for t in av.animation_data.nla_tracks:
    t.mute = False

bpy.ops.export_scene.gltf(
    filepath=out, export_format="GLB", export_animations=True, export_animation_mode="NLA_TRACKS",
    export_anim_slide_to_zero=True, export_frame_step=2, export_image_format="WEBP", export_image_quality=82,
    export_morph=True, export_morph_normal=False, export_skins=True, export_optimize_animation_size=True,
    export_yup=True, export_cameras=False, export_lights=False,
)
print("EXPORTED", out)

if preview:
    # The receptionist's preview (same camera, light and size), rendered from the GLB just written rather than
    # from this scene: here, after the export, the wave left her in her rest pose (T-pose), while the re-imported
    # GLB plays it. This also checks the file the museum will load.
    try:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        bpy.ops.import_scene.gltf(filepath=out)
        av = next(o for o in bpy.data.objects if o.type == "ARMATURE")
        ad = av.animation_data_create()
        for t in ad.nla_tracks:
            t.mute = True
        ad.action = bpy.data.actions["wave"]
        if hasattr(ad, "action_suitable_slots") and ad.action_slot is None and ad.action_suitable_slots:
            ad.action_slot = ad.action_suitable_slots[0]
        scene.frame_set(60)
        bpy.context.view_layer.update()
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        scene.collection.objects.link(cam)
        cam.location = (0, -3.4, 1.2)
        cam.rotation_euler = (math.radians(88), 0, 0)
        scene.camera = cam
        scene.render.engine = "BLENDER_WORKBENCH"
        scene.display.shading.color_type = "TEXTURE"
        scene.display.shading.light = "FLAT"
        scene.render.resolution_x, scene.render.resolution_y = 600, 800
        scene.render.filepath = preview
        bpy.ops.render.render(write_still=True)
        print("PREVIEW", preview)
    except Exception as error:
        print("PREVIEW FAILED", error)
