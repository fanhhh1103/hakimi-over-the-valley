#!/usr/bin/env python3
"""
tools/prep_biplane.py (v3 - rock-solid parent clear & nose verification)
1. Imports biplane_raw.glb, clears any glTF parent empties keeping world transform, joins mesh.
2. Uses front-wing X-span centroid (wings are near the NOSE!) to guarantee nose points to +Y in Blender (-> -Z in Three.js!).
3. Normalizes wingspan to 5.60m, centers X & Y, rests wheels at Z=0.
4. Cleanly separates the front wooden propeller + golden spinner cone at nose (+Y) into independent child `Propeller`
   with pivot right at the spinner axis!
5. Exports clean 2MB `biplane_red.glb` and renders front-3/4 verification with Hakimi seated & propeller spun 45 deg.
"""
import bpy, bmesh, math, os
from mathutils import Vector

RAW_GLB = "/Volumes/AIGO-Work/Project/漫画X/商单工坊/资产库-GLB/B11-哈基米红翼飞越山谷/biplane_raw.glb"
HAKIMI_GLB = "/Volumes/AIGO-Work/Project/漫画X/商单工坊/实验场/B11-哈基米红翼飞越山谷/public/assets/models/hakimi_rigged.glb"
OUT_GLB = "/Volumes/AIGO-Work/Project/漫画X/商单工坊/实验场/B11-哈基米红翼飞越山谷/public/assets/models/biplane_red.glb"
AUDIT_IMG = "/Users/evan/.gemini/antigravity-cli/brain/69039133-abd8-45e1-becc-4367f0a698a8/scratch/biplane_v4_front.png"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=RAW_GLB)

# Clear all parents keeping world transforms, delete non-mesh empties
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for m in meshes:
    m.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        bpy.data.objects.remove(o, do_unlink=True)
if len(meshes) > 1:
    bpy.ops.object.join()
plane = bpy.context.active_object
plane.name = "BiplaneBody"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Detect which end along Y is the nose: wide main wings (|x| > 0.35) sit toward the NOSE!
wing_ys = [v.co.y for v in plane.data.vertices if abs(v.co.x) > 0.35]
avg_wing_y = sum(wing_ys) / max(1, len(wing_ys))
print(f"Main wing average Y before orient: {avg_wing_y:.4f}")
if avg_wing_y < 0:
    print("Wings/Nose are in -Y -> directly flipping vertex X,Y by 180 deg so NOSE points to +Y (Three.js -Z)!")
    for v in plane.data.vertices:
        v.co.x = -v.co.x
        v.co.y = -v.co.y
    plane.data.update()

# Scale to 5.60m wingspan, center X & Y, bottom wheels Z=0
verts = [v.co for v in plane.data.vertices]
mn = Vector((min(v.x for v in verts), min(v.y for v in verts), min(v.z for v in verts)))
mx = Vector((max(v.x for v in verts), max(v.y for v in verts), max(v.z for v in verts)))
sf = 5.60 / (mx.x - mn.x)
cx = (mn.x + mx.x) * 0.5
cy = (mn.y + mx.y) * 0.5
for v in plane.data.vertices:
    v.co.x = (v.co.x - cx) * sf
    v.co.y = (v.co.y - cy) * sf
    v.co.z = (v.co.z - mn.z) * sf
plane.data.update()

verts = [v.co for v in plane.data.vertices]
mn = Vector((min(v.x for v in verts), min(v.y for v in verts), min(v.z for v in verts)))
mx = Vector((max(v.x for v in verts), max(v.y for v in verts), max(v.z for v in verts)))
wing_ys2 = [v.co.y for v in plane.data.vertices if abs(v.co.x) > 2.0]
print(f"Oriented bounds: X=[{mn.x:.3f},{mx.x:.3f}] Y=[{mn.y:.3f},{mx.y:.3f}] Z=[{mn.z:.3f},{mx.z:.3f}] | wingY={sum(wing_ys2)/len(wing_ys2):.3f}")

# Find exact nose spinner tip at max Y (+Y is guaranteed nose!)
tip_verts = [v.co for v in plane.data.vertices if v.co.y > mx.y - 0.14]
prop_x = sum(v.x for v in tip_verts) / max(1, len(tip_verts))
prop_z = sum(v.z for v in tip_verts) / max(1, len(tip_verts))
# Cut right in front of the cream cowling face (nose extends ~0.34m in front of cowling)
prop_y_cut = mx.y - 0.31
print(f"Propeller spinner tip: ({prop_x:.3f}, {mx.y:.3f}, {prop_z:.3f}) | cutting y > {prop_y_cut:.3f}")

bpy.ops.object.mode_set(mode='EDIT')
bm = bmesh.from_edit_mesh(plane.data)
bm.verts.ensure_lookup_table()
bm.faces.ensure_lookup_table()
bpy.ops.mesh.select_all(action='DESELECT')
sel = 0
for f in bm.faces:
    c = f.calc_center_median()
    if c.y > prop_y_cut and math.hypot(c.x - prop_x, c.z - prop_z) < 1.15:
        f.select = True
        sel += 1
bmesh.update_edit_mesh(plane.data)
print(f"Selected propeller faces: {sel}")

prop_obj = None
if sel > 50:
    bpy.ops.mesh.separate(type='SELECTED')
    bpy.ops.object.mode_set(mode='OBJECT')
    others = [o for o in bpy.data.objects if o.type == 'MESH' and o != plane]
    if others:
        prop_obj = others[0]
        prop_obj.name = "Propeller"
        pv = [v.co for v in prop_obj.data.vertices]
        py = (min(v.y for v in pv) + max(v.y for v in pv)) * 0.5
        for v in prop_obj.data.vertices:
            v.co.x -= prop_x
            v.co.y -= py
            v.co.z -= prop_z
        prop_obj.data.update()
        prop_obj.location = (prop_x, py, prop_z)
        prop_obj.parent = plane
        print(f"Separated Propeller! pivot=({prop_x:.3f}, {py:.3f}, {prop_z:.3f}) faces={len(prop_obj.data.polygons)}")
else:
    bpy.ops.object.mode_set(mode='OBJECT')

for o in [plane, prop_obj]:
    if not o: continue
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth()

# Export clean GLB (nose at +Y in Blender -> -Z forward in Three.js!)
bpy.ops.object.select_all(action='DESELECT')
plane.select_set(True)
if prop_obj: prop_obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    use_selection=True,
    export_apply=False,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_image_format='JPEG',
    export_jpeg_quality=88,
)
print(f"Exported biplane_red.glb ({os.path.getsize(OUT_GLB)/1024/1024:.2f} MB)")

# Verify with front-3/4 camera (+Y is nose!) + spin propeller 60 deg + seat Hakimi facing nose (+Y)!
if prop_obj:
    prop_obj.rotation_euler = (0, math.radians(60), 0)

bpy.ops.import_scene.gltf(filepath=HAKIMI_GLB)
hak_objs = [o for o in bpy.data.objects if o not in (plane, prop_obj)]
hak_root = bpy.data.objects.new("HakRoot", None)
bpy.context.collection.objects.link(hak_root)
for o in hak_objs:
    if o.parent is None: o.parent = hak_root
# Hakimi faces -Y by default in Blender -> rotate 180 deg around Z to face +Y (nose!)
hak_root.scale = (1.16, 1.16, 1.16)
hak_root.rotation_euler = (0, 0, math.pi)
# Seat Hakimi snugly in open cockpit right behind upper wing cutout!
hak_root.location = (0.0, -0.05, 1.96)

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items else 'BLENDER_EEVEE'
scene.render.resolution_x = 960; scene.render.resolution_y = 640
scene.world = bpy.data.worlds.new("W"); scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get("Background")
if bg: bg.inputs[0].default_value = (0.55, 0.78, 0.98, 1.0); bg.inputs[1].default_value = 1.4
sun = bpy.data.objects.new("S", bpy.data.lights.new("S", type='SUN'))
sun.data.energy = 3.5; sun.rotation_euler = (0.65, 0.25, -0.5); bpy.context.collection.objects.link(sun)
cam = bpy.data.objects.new("C", bpy.data.cameras.new("C"))
cam.data.lens = 42; bpy.context.collection.objects.link(cam)
# Camera in front-left (+Y, -X) looking back toward nose & Hakimi's face!
cam.location = (-3.2, 5.4, 2.85)
cam.rotation_euler = (Vector((0.0, 0.15, 1.95)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam
scene.render.filepath = AUDIT_IMG
bpy.ops.render.render(write_still=True)
print("Rendered v3 front verify ->", AUDIT_IMG)
