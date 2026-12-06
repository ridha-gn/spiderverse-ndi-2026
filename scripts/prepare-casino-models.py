# Prepares the two models of the 3D casino room: public/models/casino/roulette.glb and slot-machine.glb.
#
# The sources are not in this repository: two Sketchfab downloads (CC BY 4.0, listed in
# public/models/casino/LICENSE.txt and CREDITS.md), « Roulette Wheel » by sipulitrader (roulette_wheel.glb)
# and « Slot-machine » by nermin (slot-machine.glb). Run, with Blender 5.x (4.2 or later should do):
#
#   blender --background --factory-startup --python scripts/prepare-casino-models.py -- \
#       <roulette_wheel.glb> <slot-machine.glb> <out folder> [preview folder]
#
# Pass absolute paths. The script starts from an empty scene for each model and overwrites its outputs, so it
# can be re-run as often as needed. With a preview folder it also re-imports each written file and renders
# it (casino-models-*.png), so the pictures show what ships.
#
# What it changes, and why (docs/superpowers/specs/2026-12-06-casino-tables-design.md, §5.6, §5.7, §5.9):
#
# roulette.glb
#   - The source is one node holding four meshes by material. The museum turns the rotor and keeps the bowl
#     still, so the loose pieces are sorted into two nodes: `roulette-rotor` gets every piece narrower than
#     1.6 of the wheel's 2.14 units (the turret, the cone, the frets, the pockets and the number ring),
#     `roulette-bowl` the wider ones (the wooden bowl, the ball track, the gold rims). Two narrow pieces lie
#     flat on the floor under the wheel (the base's centre disc and its gold ring): they are the bowl's
#     bottom, not the rotor's, so they stay with the bowl.
#   - Both nodes have their origin on the wheel's vertical axis, at floor level (y = 0): turning the rotor
#     is `rotor.rotation.y = angle`.
#   - The number ring keeps its mesh and its UVs but loses its texture (an American wheel, « 0 » and « 00 »):
#     the museum paints its own ring (src/app/immersion/_three/textures.ts) onto the plain white material
#     `roulette-ring`, with the same top-down layout. The other materials are renamed `roulette-wood`,
#     `roulette-gold` and `roulette-felt`.
#   - Scaled from 2.1415 units to 0.80 m across (factor 0.37357), Y up, the base at y = 0, the axis at x = z = 0.
#   - The wood texture is re-encoded as a JPEG (1024 px at most), the meshes Draco-compressed.
#
#   The ring's UV layout (measured by this script on the source texture and the prepared mesh, see the
#   MEASURE lines and the `ring` extras of `roulette-rotor`; metres, three.js axes, glTF uv: u to the right,
#   v down from the image's top row, which is how three.js samples a glTF texture, flipY = false):
#     - centre: uv (0.498, 0.499), pixel (255, 255.5) of the 512 px source;
#     - radii: a radial mapping, not a flat projection. Rings of vertices map as follows (model radius ->
#       uv radius): 0.1684 -> 0.2907 (inner edge, y 0.1668), 0.1883 -> 0.4042, 0.1906 -> 0.4091,
#       0.1929 -> 0.4148, 0.2115 -> 0.4593, 0.2201 -> 0.4854 (outer edge, y 0.1584). In the source image
#       the coloured pocket band spans uv radius 0.295-0.383 (model 0.169-0.185 m, the sloping inner part)
#       and the number band 0.393-0.488 (model 0.186-0.221 m, the flat outer part);
#     - mirrored: image angle = -(model angle), within 0.5 degree (angles counter-clockwise: in the image as
#       seen, from +u; on the model seen from above, about +y from +x, i.e. atan2(-z, x));
#     - pocket « 0 » sits straight up in the image (uv 0.499, 0.103), which lands at model angle -90 degrees:
#       direction +z. The American order 0, 28, 9, 26 ... runs counter-clockwise in the image as seen, so
#       clockwise on the model seen from above; 38 pockets of 9.47 degrees. The pockets are painted only
#       (no fret geometry on the ring), so any number of pockets can be drawn.
#   For a CanvasTexture left at its default flipY = true, the upload flips the canvas vertically and undoes
#   the mirror: draw the ring the right way round, centre (0.498, 0.501) of the canvas, pocket 0 straight
#   down; seen from above it reads correctly, pocket 0 towards +z, the order running as drawn.
#   Other radii (prepared model): cone from the turret (r 0.0604, y 0.1876) down to the ring (r 0.1684,
#   y 0.1683); rotor slope r 0.223-0.277 (y 0.164-0.180), rotor wall and gold rim up to y 0.2353 at r 0.268-
#   0.2973 (the rotor's outer radius); the bowl's top ring ("ball track") from its inner wall at r 0.2973
#   (y 0.2353 to 0.288) out to r 0.3588, nearly flat at y 0.288-0.279; bowl 0.80 m across, 0.288 m high;
#   turret top 0.5407 m.

# slot-machine.glb
#   - The download holds two machines. Only `slot_machine1` (the « Vegas Slot » one, second in the file)
#     is kept; `slot_machine2` carries a « Jurassic Park » logo and is dropped entirely.
#   - The reel strips (strip1-strip3) are dropped: the museum builds its own drums. In their place, empty
#     nodes `slot-reel-1`, `-2`, `-3` (left to right, seen from the front) sit at each strip's centre, their
#     local x along the reel's axis; each carries `radius` and `width` (metres) as custom properties (glTF
#     extras). The strips are flattened loops, not round drums: see the reels' comment below.
#   - The sign, the front display, the lower pay glass and the button caps carry English words, dollar signs
#     and a « Vegas Slot » logo: their textures go, their meshes and UVs stay, with plain white materials
#     `slot-sign`, `slot-front`, `slot-lower` and `slot-button` for the museum's own French artwork. The
#     button rims (plain chrome, no words) keep their texture.
#   - The two 2048 px textures (shell and trim, money box) become 1024 px JPEGs; all textures are JPEGs.
#   - The lever `handel` is split by its loose pieces (its mesh is not welded, so faces that share a vertex
#     position count as joined): `slot-lever` (the rod and its ball), with its origin at the pivot, and
#     `slot-lever-base` (the plate and the hub). The pivot axis is the hub's axis, the machine's x axis:
#     `lever.rotation.x = +angle` pulls the ball forwards and down, towards the visitor.
#   - Scaled from centimetres to metres (about 1.55 m tall), standing on y = 0, the cabinet centred on
#     x = z = 0, facing +z. The lever sticks out on the +x side.
#   - Draco-compressed.
import bpy, bmesh, sys, math, os
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index("--") + 1:]
ROULETTE_IN, SLOT_IN, OUT = args[0], args[1], args[2]
PREVIEW = args[3] if len(args) > 3 and args[3] else None

WHEEL_DIAMETER = 0.80  # metres
ROTOR_LIMIT = 1.6 / 2.142  # narrower than this share of the wheel's width: the rotor
CM = 0.01


def export_glb(path, **extra):
    """Writes the scene as a Draco-compressed GLB. Only passes the options this Blender's exporter knows
    (their names changed between versions, e.g. export_jpeg_quality / export_image_quality)."""
    wanted = dict(
        filepath=path, export_format="GLB", export_yup=True, export_apply=False, export_extras=True,
        export_cameras=False, export_lights=False, export_animations=False, export_morph=False, export_skins=False,
        export_image_format="JPEG", export_jpeg_quality=80, export_image_quality=80,
        export_texcoords=True, export_normals=True, export_tangents=False, export_materials="EXPORT",
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    wanted.update(extra)
    known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    bpy.ops.export_scene.gltf(**{k: v for k, v in wanted.items() if k in known})
    print("EXPORTED", path, os.path.getsize(path), "bytes")


def start(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)


def bake_world(o):
    """Moves the object's world transform into its mesh data, so it sits at the scene root with no transform."""
    if o.data.users > 1:
        o.data = o.data.copy()
    o.data.transform(o.matrix_world)
    o.parent = None
    o.matrix_world = Matrix.Identity(4)


def face_groups(o, weld=False):
    """The mesh's loose pieces as lists of face indices: faces joined by a shared vertex (or, with weld, by a
    shared vertex position, for meshes whose pieces were never welded)."""
    me = o.data
    parent = list(range(len(me.polygons)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    owner = {}
    for f in me.polygons:
        for vi in f.vertices:
            key = tuple(round(c, 4) for c in me.vertices[vi].co) if weld else vi
            if key in owner:
                a, b = find(owner[key]), find(f.index)
                if a != b:
                    parent[a] = b
            else:
                owner[key] = f.index
    groups = {}
    for f in me.polygons:
        groups.setdefault(find(f.index), []).append(f.index)
    return list(groups.values())


def keep_faces(o, faces, name):
    """A copy of `o` holding only `faces`."""
    copy = o.copy()
    copy.data = o.data.copy()
    copy.name = copy.data.name = name
    bpy.context.scene.collection.objects.link(copy)
    keep = set(faces)
    bm = bmesh.new()
    bm.from_mesh(copy.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(copy.data)
    bm.free()
    return copy


def bounds(points):
    return (Vector([min(p[i] for p in points) for i in range(3)]), Vector([max(p[i] for p in points) for i in range(3)]))


def plain(name, colour=(1, 1, 1, 1), roughness=0.5, metallic=0.0):
    """A material with no texture: the museum's code paints its own artwork onto it."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = colour
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def shrink_images(limit):
    """No texture wider than `limit`. Every image is marked as changed, so the exporter encodes it again as a
    JPEG instead of copying the source file's bytes (the roulette's wood came as a 0.8 MB JPEG)."""
    for img in bpy.data.images:
        if not img.users:
            continue
        w, h = img.size[:]
        if w > limit:
            img.scale(limit, max(1, h * limit // w))
        else:
            img.pixels[:] = img.pixels[:]
        print("IMG", img.name, (w, h), "->", tuple(img.size[:]))


def r3(v):
    return [round(x, 4) for x in v]


def to_three(v):
    """Blender (x, y, z), z up -> three.js / glTF (x, y, z), y up."""
    return Vector((v.x, v.z, -v.y))


# ---------------------------------------------------------------------------------------------------------
# The roulette wheel
# ---------------------------------------------------------------------------------------------------------
def ring_texture_layout(img):
    """Reads the source ring texture (before it is dropped): its centre, the angle of pocket 0 (the green
    pocket in the top half) and the radii of the pocket band and the number band, in uv units (glTF)."""
    import numpy as np
    w, h = img.size[:]
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]  # rows from the image's top
    rgb = px[:, :, :3]
    dark = rgb.sum(axis=2) < 600 / 255
    cols = np.where(dark[h // 2])[0]
    rows = np.where(dark[:, w // 2])[0]
    cx, cy = (cols.min() + cols.max()) / 2, (rows.min() + rows.max()) / 2
    green = (rgb[:, :, 1] > 120 / 255) & (rgb[:, :, 0] < 100 / 255) & (rgb[:, :, 2] < 100 / 255)
    ys, xs = np.nonzero(green[: h // 2])
    gx, gy = xs.mean(), ys.mean()
    angle0 = math.degrees(math.atan2(-(gy - cy), gx - cx))  # in the image as seen: counter-clockwise from +u
    runs, prev = [], False
    for r in range(int(min(cx, cy))):
        x = int(round(cx + r * math.cos(math.radians(angle0))))
        y = int(round(cy - r * math.sin(math.radians(angle0))))
        g = bool(green[y, x])
        if g and not prev:
            runs.append([r, r])
        elif g:
            runs[-1][1] = r
        prev = g
    pocket = (runs[0][0] / w, (runs[0][1] + 1) / w)
    numbers = (runs[1][0] / w, (runs[-1][1] + 1) / w)
    out = dict(size=[w, h], centre_px=[float(cx), float(cy)], centre_uv=[float(cx / w), float(cy / h)],
               pocket0_px=[float(gx), float(gy)], pocket0_image_angle=angle0, pocket_band_uv=pocket,
               number_band_uv=numbers, green_runs_px=runs)
    print("MEASURE ring texture", out)
    return out


def prepare_roulette(src, out):
    start(src)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in meshes:
        bake_world(o)
    for o in [o for o in bpy.context.scene.objects if o.type != "MESH"]:
        bpy.data.objects.remove(o, do_unlink=True)

    # Materials by role (the source names them Material.001-.004).
    role = {}
    for o in meshes:
        for m in o.data.materials:
            tex = [n for n in m.node_tree.nodes if n.type == "TEX_IMAGE" and n.image]
            colour = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value
            if tex and tex[0].image.size[0] <= 512:
                role[m.name] = "ring"
            elif tex:
                role[m.name] = "wood"
            elif colour[0] > 0.9 and colour[2] < 0.3:
                role[m.name] = "gold"
            else:
                role[m.name] = "felt"
    print("ROLES", role)
    ring_mat = next(bpy.data.materials[n] for n, r in role.items() if r == "ring")
    ring_img = next(n.image for n in ring_mat.node_tree.nodes if n.type == "TEX_IMAGE")
    layout = ring_texture_layout(ring_img)
    for name, r in role.items():
        if r != "ring":
            bpy.data.materials[name].name = f"roulette-{r}"
    ring_plain = plain("roulette-ring", roughness=0.45)
    for o in meshes:
        for i, m in enumerate(o.data.materials):
            if m == ring_mat:
                o.data.materials[i] = ring_plain

    # One object, then its loose pieces sorted into rotor and bowl.
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    wheel = bpy.context.view_layer.objects.active
    me = wheel.data
    lo, hi = bounds([v.co for v in me.vertices])
    width = max(hi.x - lo.x, hi.y - lo.y)
    floor_band = lo.z + 0.1 * (hi.z - lo.z)
    rotor, bowl = [], []
    for g in face_groups(wheel):
        plo, phi = bounds([me.vertices[v].co for f in g for v in me.polygons[f].vertices])
        narrow = max(phi.x - plo.x, phi.y - plo.y) < ROTOR_LIMIT * width
        on_floor = phi.z < floor_band
        (rotor if narrow and not on_floor else bowl).extend(g)
        if narrow and on_floor:
            print("PIECE on the floor, kept in the bowl", len(g), "faces", r3(plo), r3(phi))
    print("SPLIT rotor faces", len(rotor), "bowl faces", len(bowl), "width", round(width, 4))

    # Scale to 0.80 m across, the axis at x = y = 0 (Blender), the base at z = 0.
    s = WHEEL_DIAMETER / width
    centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    me.transform(Matrix.Scale(s, 4) @ Matrix.Translation(-centre))
    print("MEASURE roulette scale", round(s, 5), "source width", round(width, 4), "source height", round(hi.z - lo.z, 4))

    rotor_obj = keep_faces(wheel, rotor, "roulette-rotor")
    bowl_obj = keep_faces(wheel, bowl, "roulette-bowl")
    bpy.data.objects.remove(wheel, do_unlink=True)

    # Measurements on the prepared model (metres; three.js axes: y up).
    def radius(v):
        return math.hypot(v.x, v.y)

    ring_index = [i for i, m in enumerate(rotor_obj.data.materials) if m.name == "roulette-ring"][0]
    rme = rotor_obj.data
    ring_faces = [f for f in rme.polygons if f.material_index == ring_index]
    ring_verts = {v for f in ring_faces for v in f.vertices}
    rr = [radius(rme.vertices[v].co) for v in ring_verts]
    rz = [rme.vertices[v].co.z for v in ring_verts]
    # The UV mapping, in polar terms around the texture's centre: each ring of vertices (one radius) maps to
    # one uv radius, and a vertex's angle on the model to one angle in the image. Angles: on the model, about
    # +y from +x (three.js: atan2(-z, x), the angle rotation.y turns by); in the image as it is seen (v down),
    # counter-clockwise from +u.
    uvl = rme.uv_layers.active.data
    cu, cv = layout["centre_uv"]
    by_radius = {}
    plus, minus = [], []
    for f in ring_faces:
        for li in f.loop_indices:
            co = rme.vertices[rme.loops[li].vertex_index].co
            u, v = uvl[li].uv.x, 1.0 - uvl[li].uv.y
            alpha = math.degrees(math.atan2(co.y, co.x))  # Blender (x, y) = three.js (x, -z)
            beta = math.degrees(math.atan2(-(v - cv), u - cu))
            plus.append(((beta - alpha + 180) % 360) - 180)
            minus.append(((beta + alpha + 180) % 360) - 180)
            by_radius.setdefault(round(radius(co), 4), []).append((math.hypot(u - cu, v - cv), co.z))
    spread = lambda xs: max(xs) - min(xs)
    mirrored = spread(minus) < spread(plus)  # image angle = offset - model angle
    offs = minus if mirrored else plus
    offset = sum(offs) / len(offs)
    table = [[r, round(sum(x[0] for x in L) / len(L), 4), round(sum(x[1] for x in L) / len(L), 4)] for r, L in sorted(by_radius.items())]

    def mesh_radius(ru):
        """The model radius where the texture's uv radius `ru` lands (linear between the rings of vertices,
        extended past the first and last ring: the texture's bands reach a little beyond the mesh)."""
        pairs = list(zip(table, table[1:]))
        for (r0, u0, _), (r1, u1, _) in pairs:
            if u0 <= ru <= u1:
                break
        else:
            (r0, u0, _), (r1, u1, _) = pairs[0] if ru < table[0][1] else pairs[-1]
        return round(r0 + (r1 - r0) * (ru - u0) / (u1 - u0), 4)

    b0 = layout["pocket0_image_angle"]
    p0 = (offset - b0) if mirrored else (b0 - offset)
    p0 = ((p0 + 180) % 360) - 180
    ring = dict(
        textureCentreUv=r3(layout["centre_uv"]), textureCentrePx=layout["centre_px"], textureSize=layout["size"],
        radialMap=table, angleError=round(spread(offs) / 2, 2), mirrored=mirrored, angleOffset=round(offset, 2),
        innerRadius=round(min(rr), 4), outerRadius=round(max(rr), 4), y=[round(min(rz), 4), round(max(rz), 4)],
        pocketBandUv=r3(layout["pocket_band_uv"]), numberBandUv=r3(layout["number_band_uv"]),
        pocketBandRadius=[mesh_radius(x) for x in layout["pocket_band_uv"]],
        numberBandRadius=[mesh_radius(x) for x in layout["number_band_uv"]],
        pocket0ImageAngle=round(b0, 2), pocket0Uv=r3([layout["pocket0_px"][0] / layout["size"][0], layout["pocket0_px"][1] / layout["size"][1]]),
        pocket0Angle=round(p0, 2), pocket0Direction=r3([math.cos(math.radians(p0)), -math.sin(math.radians(p0))]),
        pockets=38,
        # In the image the American order (0, 28, 9, 26 ...) runs counter-clockwise from 0, as the image is seen.
        orderInImage="counter-clockwise",
        orderSeenFromAbove="clockwise" if mirrored else "counter-clockwise",
    )
    print("MEASURE ring", ring)

    # The cone: the rotor between the turret and the ring. The turret: the rotor's tall middle piece.
    rim_top = max(v.co.z for v in rme.vertices if radius(v.co) > max(rr))
    turret = max(radius(v.co) for v in rme.vertices if v.co.z > rim_top + 0.03)
    cone_v = [v.co for v in rme.vertices if turret + 0.002 < radius(v.co) < min(rr) - 0.0005]
    cone = dict(innerRadius=round(turret, 4), outerRadius=round(min(rr), 4),
                yInner=round(max(v.z for v in cone_v if radius(v) < turret + 0.01), 4),
                yOuter=round(max(v.z for v in cone_v if radius(v) > min(rr) - 0.01), 4))
    # The rotor's outer edge (its gold rim) and the ball track: the bowl's highest piece, a ring sloping
    # down towards the rotor.
    rotor_r = max(radius(v.co) for v in rme.vertices)
    rotor_top = max(v.co.z for v in rme.vertices if radius(v.co) > rotor_r - 0.01)
    bme = bowl_obj.data
    groups = face_groups(bowl_obj)
    track_faces = max(groups, key=lambda g: max(bme.vertices[v].co.z for f in g for v in bme.polygons[f].vertices))
    tv = [bme.vertices[v].co for f in track_faces for v in bme.polygons[f].vertices]
    t_in, t_out = min(radius(v) for v in tv), max(radius(v) for v in tv)
    track = dict(innerRadius=round(t_in, 4), outerRadius=round(t_out, 4),
                 yInner=round(max(v.z for v in tv if radius(v) < t_in + 0.003), 4),
                 yOuter=round(max(v.z for v in tv if radius(v) > t_out - 0.003), 4))
    rings = {}
    for v in tv:
        k = round(radius(v), 3)
        rings[k] = max(rings.get(k, -1), round(v.z, 4))
    track["profile"] = sorted([k, z] for k, z in rings.items())
    outer = {}
    for v in rme.vertices:
        if radius(v.co) > max(rr) + 0.0005:
            k = round(radius(v.co), 3)
            outer[k] = max(outer.get(k, -1), round(v.co.z, 4))
    rotor_info = dict(outerRadius=round(rotor_r, 4), rimTopY=round(rotor_top, 4),
                      outsideRingProfile=sorted([k, z] for k, z in outer.items()),
                      height=round(max(v.co.z for v in rme.vertices), 4), bottomY=round(min(v.co.z for v in rme.vertices), 4))
    print("MEASURE cone", cone)
    print("MEASURE ball track", track)
    print("MEASURE rotor", rotor_info)
    print("MEASURE bowl height", round(max(v.co.z for v in bme.vertices), 4), "diameter",
          round(2 * max(radius(v.co) for v in bme.vertices), 4))

    rotor_obj["ring"] = ring
    rotor_obj["cone"] = cone
    rotor_obj["rotor"] = rotor_info
    bowl_obj["ballTrack"] = track

    bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    shrink_images(1024)
    print("IMAGES", [(i.name, tuple(i.size[:])) for i in bpy.data.images if i.users])
    export_glb(out)


# ---------------------------------------------------------------------------------------------------------
# The slot machine
# ---------------------------------------------------------------------------------------------------------
KEEP_MACHINE = "slot_machine1"  # the « Vegas Slot » machine; slot_machine2 carries a « Jurassic Park » logo
PAINTED = {"topsign": "slot-sign", "frontdisplay": "slot-front", "lowerpayglass": "slot-lower"}
CAPS = ("button3", "button4", "button5", "button8")  # the labelled caps (CASH OUT, SPIN, BET...): slot-button
RIMS = ("button1", "button2", "button7", "buton6")  # their chrome rims, no words: textures kept


def base_name(o):
    """The source node's name without the second machine's suffix: `shell_2_Mat_0` -> `shell`."""
    name = o.parent.name if o.parent and o.parent.type == "EMPTY" and not o.parent.name.startswith("slot_machine") else o.name
    for suffix in ("_2",):
        if name.endswith(suffix):
            name = name[: -len(suffix)]
    return name


def machine_of(o):
    while o:
        if o.name.startswith("slot_machine"):
            return o.name
        o = o.parent
    return None


def corners_uv(o):
    """A flat panel's four corners as seen from the front (-y in Blender), with their glTF uv (v down)."""
    me = o.data
    uvl = me.uv_layers.active.data
    pts = [(me.vertices[l.vertex_index].co, uvl[i].uv) for i, l in enumerate(me.loops)]
    cx = sum(p.x for p, _ in pts) / len(pts)
    cz = sum(p.z for p, _ in pts) / len(pts)
    out = {}
    for p, uv in pts:
        key = ("top" if p.z > cz else "bottom") + ("Left" if p.x < cx else "Right")
        out[key] = [round(uv.x, 4), round(1 - uv.y, 4)]
    return dict(sorted(out.items()))


def fit_circle(points):
    """Least-squares circle through 2D points: centre and radius."""
    import numpy as np
    P = np.array(points)
    M = np.c_[2 * P, np.ones(len(P))]
    b = (P ** 2).sum(axis=1)
    (a, c, k), *_ = np.linalg.lstsq(M, b, rcond=None)
    return (a, c), math.sqrt(k + a * a + c * c)


def prepare_slot(src, out):
    start(src)
    objects = list(bpy.context.scene.objects)
    meshes = [o for o in objects if o.type == "MESH" and machine_of(o) == KEEP_MACHINE]
    dropped = [o.name for o in objects if o.type == "MESH" and machine_of(o) != KEEP_MACHINE]
    print("KEEP", len(meshes), "meshes of", KEEP_MACHINE, "; DROP", len(dropped), "meshes of the other machine")
    names = {o: base_name(o) for o in meshes}
    for o in meshes:
        bake_world(o)
    for o in objects:
        if o not in meshes:
            bpy.data.objects.remove(o, do_unlink=True)
    for o, n in names.items():
        o.name = o.data.name = n

    # Centimetres to metres, the cabinet (shell) centred on x = y = 0 (Blender), the lowest point on the floor.
    shell = next(o for o in meshes if o.name == "shell")
    slo, shi = bounds([v.co for v in shell.data.vertices])
    lo, hi = bounds([v.co for o in meshes for v in o.data.vertices])
    move = Matrix.Scale(CM, 4) @ Matrix.Translation(-Vector(((slo.x + shi.x) / 2, (slo.y + shi.y) / 2, lo.z)))
    for o in meshes:
        o.data.transform(move)
    lo, hi = bounds([v.co for o in meshes for v in o.data.vertices])
    print("MEASURE slot bounds (three.js x, y, z)", r3((lo.x, lo.z, -hi.y)), r3((hi.x, hi.z, -lo.y)),
          "height", round(hi.z - lo.z, 4))
    front = next(o for o in meshes if o.name == "frontdisplay")
    n = sum((f.normal * f.area for f in front.data.polygons), Vector())
    print("MEASURE front display faces (three.js)", r3(to_three(n.normalized())))

    # The reels: an empty at each strip's centre, then the strips go. Each strip is a closed, flattened loop
    # (an upright ellipse about 37 cm tall and 8.6 cm deep, seen from the side), not a round drum: the node
    # records its size, and the radius of a round drum that shows the same height (half the strip's height).
    # Such a drum, its front where the strip's front is, has its axis `drumAxisBehind` metres behind the node
    # (towards -z in three.js); it fits in the cabinet, behind the front display.
    strips = sorted((o for o in meshes if o.name.startswith("strip")), key=lambda o: sum(v.co.x for v in o.data.vertices))
    for i, o in enumerate(strips, 1):
        lo, hi = bounds([v.co for v in o.data.vertices])
        half_height, half_depth = (hi.z - lo.z) / 2, (hi.y - lo.y) / 2
        e = bpy.data.objects.new(f"slot-reel-{i}", None)
        bpy.context.scene.collection.objects.link(e)
        e.empty_display_type = "CIRCLE"
        e.location = (lo + hi) / 2
        e.rotation_euler = (0, 0, 0)  # local x = the machine's x = the reel's axis
        e["radius"] = round(half_height, 4)
        e["width"] = round(hi.x - lo.x, 4)
        e["axis"] = "x"
        e["stripHalfDepth"] = round(half_depth, 4)
        e["drumAxisBehind"] = round(half_height - half_depth, 4)
        e["source"] = o.name
        print("MEASURE reel", e.name, "centre (three.js)", r3(to_three(e.location)), "radius", e["radius"], "width", e["width"],
              "strip half depth", e["stripHalfDepth"], "round drum axis behind the node", e["drumAxisBehind"],
              "strip front z (three.js)", round(-lo.y, 4))
    for o in strips:
        bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]

    # Painted panels: plain materials, UVs kept.
    for o in meshes:
        if o.name in PAINTED:
            mat = plain(PAINTED[o.name])
            o.data.materials.clear()
            o.data.materials.append(mat)
            corners = corners_uv(o)
            o["uvCorners"] = corners
            print("MEASURE panel", o.name, PAINTED[o.name], "uv corners seen from the front (glTF uv)", corners)
    button = plain("slot-button", roughness=0.4)
    caps = sorted((o for o in meshes if o.name in CAPS), key=lambda o: sum(v.co.x for v in o.data.vertices) / len(o.data.vertices))
    rims = sorted((o for o in meshes if o.name in RIMS), key=lambda o: sum(v.co.x for v in o.data.vertices) / len(o.data.vertices))
    for i, o in enumerate(caps, 1):
        source = o.name
        o.data.materials.clear()
        o.data.materials.append(button)
        o.name = o.data.name = f"slot-button-{i}"
        face = max(o.data.polygons, key=lambda f: f.area)
        uvl = o.data.uv_layers.active.data
        us = [uvl[li].uv.x for li in face.loop_indices]
        vs = [1 - uvl[li].uv.y for li in face.loop_indices]
        label = [round(min(us), 4), round(min(vs), 4), round(max(us), 4), round(max(vs), 4)]
        o["labelUv"] = label
        o["source"] = source
        print("MEASURE button", o.name, "from", source, "label face uv box (u0, v0, u1, v1)", label,
              "centre (three.js)", r3(to_three(sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices))))
    for i, o in enumerate(rims, 1):
        o["source"] = o.name
        o.name = o.data.name = f"slot-button-{i}-rim"

    # The lever: split from its base, its origin at the pivot.
    handel = next(o for o in meshes if o.name == "handel")
    me = handel.data
    pieces = []
    for g in face_groups(handel, weld=True):
        pts = [me.vertices[v].co for f in g for v in me.polygons[f].vertices]
        plo, phi = bounds(pts)
        pieces.append((g, plo, phi, pts))
        print("LEVER piece", len(g), "faces", r3(plo), r3(phi))
    # The rod and the ball reach high above the hub; the plate and the hub stay low.
    hub_top = min(phi.z for _, _, phi, _ in pieces)
    lever_faces = [f for g, plo, phi, _ in pieces if phi.z > hub_top + 0.05 for f in g]
    base_faces = [f for g, plo, phi, _ in pieces if phi.z <= hub_top + 0.05 for f in g]
    # The hub: the base piece standing furthest out from the cabinet; its axis is x.
    hub = max((p for p in pieces if p[2].z <= hub_top + 0.05), key=lambda p: p[2].x)
    hub_pts = hub[3]
    (py, pz), hub_r = fit_circle([(p.y, p.z) for p in hub_pts])
    rod = [p for g, plo, phi, pts in pieces if phi.z > hub_top + 0.05 for p in pts]
    rod_low = [p for p in rod if p.z < min(q.z for q in rod) + 0.02]
    px = sum(p.x for p in rod_low) / len(rod_low)
    pivot = Vector((px, py, pz))
    lever = keep_faces(handel, lever_faces, "slot-lever")
    base = keep_faces(handel, base_faces, "slot-lever-base")
    bpy.data.objects.remove(handel, do_unlink=True)
    lever.data.transform(Matrix.Translation(-pivot))
    lever.location = pivot
    lever["pivotAxis"] = "x"
    lever["pull"] = "rotation.x > 0 pulls the ball forwards (+z) and down"
    top = max((v.co for v in lever.data.vertices), key=lambda v: v.z)
    print("MEASURE lever pivot (three.js)", r3(to_three(pivot)), "hub radius", round(hub_r, 4),
          "hub x", round(min(p.x for p in hub_pts), 4), round(max(p.x for p in hub_pts), 4),
          "ball top relative to pivot (three.js)", r3(to_three(top)),
          "rest angle from vertical (deg, + = leaning towards the visitor)", round(math.degrees(math.atan2(-top.y, top.z)), 1))

    # The materials that keep their textures, named after what they cover.
    names = {"Mat_2": "slot-cabinet", "Mat_1": "slot-cabinet-panels", "Mat_0": "slot-coin-tray",
             "Mat.1": "slot-button-rim", "Mat_3": "slot-button-rim-wide"}
    for m in bpy.data.materials:
        if m.users and m.name in names:
            m.name = names[m.name]

    # Textures: none above 1024 px.
    bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    shrink_images(1024)
    print("IMAGES", [(i.name, tuple(i.size[:])) for i in bpy.data.images if i.users])
    print("NODES", sorted(o.name for o in bpy.context.scene.objects))
    export_glb(out)


# ---------------------------------------------------------------------------------------------------------
# Proof pictures, from the written files
# ---------------------------------------------------------------------------------------------------------
def render(path, eye, target, colour_by_object=False, size=(900, 700), lens=50):
    scene = bpy.context.scene
    for engine in ("BLENDER_WORKBENCH", "BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    if scene.render.engine == "BLENDER_WORKBENCH":
        scene.display.shading.light = "STUDIO"
        scene.display.shading.color_type = "OBJECT" if colour_by_object else "TEXTURE"
        scene.display.shading.show_shadows = True
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = lens
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = Vector(eye)
    cam.rotation_euler = (Vector(target) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    world = bpy.data.worlds.new("w")
    world.color = (0.18, 0.18, 0.2)
    scene.world = world
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("PREVIEW", path)


def preview(roulette, slot, folder):
    # Roulette: as shipped, then the rotor and the bowl in two colours.
    start(roulette)
    print("REIMPORT roulette", sorted((o.name, o.type) for o in bpy.context.scene.objects))
    render(os.path.join(folder, "casino-models-roulette.png"), (1.05, -1.05, 0.95), (0, 0, 0.2))
    for o in bpy.context.scene.objects:
        if o.name.startswith("roulette-rotor"):
            o.color = (0.95, 0.2, 0.15, 1)
        elif o.name.startswith("roulette-bowl"):
            o.color = (0.2, 0.5, 0.95, 1)
    render(os.path.join(folder, "casino-models-roulette-split.png"), (1.05, -1.05, 0.95), (0, 0, 0.2), colour_by_object=True)
    render(os.path.join(folder, "casino-models-roulette-split-top.png"), (0, -0.001, 1.9), (0, 0, 0.2), colour_by_object=True, size=(800, 800))

    # Slot machine: as shipped, then with the lever pulled 30 degrees about its pivot.
    start(slot)
    print("REIMPORT slot", sorted((o.name, o.type) for o in bpy.context.scene.objects))
    eye, target = (1.75, -2.5, 1.45), (0, 0, 0.77)
    side, side_target = (2.4, 0.0, 1.0), (0, 0, 0.75)
    render(os.path.join(folder, "casino-models-slot.png"), eye, target, size=(700, 900))
    render(os.path.join(folder, "casino-models-slot-side.png"), side, side_target, size=(700, 900))
    lever = next(o for o in bpy.context.scene.objects if o.name.startswith("slot-lever") and "base" not in o.name)
    # three.js rotation.x = +30 deg is a rotation about Blender's x by +30 deg as well (x is shared).
    lever.rotation_mode = "XYZ"
    lever.rotation_euler.x += math.radians(30)
    render(os.path.join(folder, "casino-models-slot-lever-30.png"), eye, target, size=(700, 900))
    render(os.path.join(folder, "casino-models-slot-lever-30-side.png"), side, side_target, size=(700, 900))


prepare_roulette(ROULETTE_IN, os.path.join(OUT, "roulette.glb"))
prepare_slot(SLOT_IN, os.path.join(OUT, "slot-machine.glb"))
if PREVIEW:
    preview(os.path.join(OUT, "roulette.glb"), os.path.join(OUT, "slot-machine.glb"), PREVIEW)
