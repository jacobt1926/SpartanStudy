import bpy,pathlib,sys
# blender -b --factory-startup -P build.py -- path/to/cadmapper.dxf
f=pathlib.Path(sys.argv[sys.argv.index('--')+1])
a=f.read_text().splitlines()
parts=[]
for k,v in zip(a[::2],a[1::2]):
 if k.strip()=='0': parts.append([])
 if parts:parts[-1].append((k.strip(),v.strip()))
meshes=[p for p in parts if p[0][1]=='MESH']
def vals(p,k):return [float(v) for c,v in p if c==str(k)]
def verts(p):return list(zip(vals(p,10),vals(p,20),vals(p,30)))

import bmesh,struct,json
out=pathlib.Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
p=next(p for p in parts if ('5','13c3') in p)
xy=list(zip(vals(p,10),vals(p,20)))[:-1]
xy=xy[:18]+[xy[23]]+xy[33:]
def mat(name,color,glow=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1)
 b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=m.diffuse_color
 b.inputs['Emission Color'].default_value=m.diffuse_color;b.inputs['Emission Strength'].default_value=glow
 return m
wall=mat('Sage',(.29,.46,.42));roof=mat('Ivory',(.72,.77,.69));green=mat('Mint beacon',(.005,.95,.26),1.1)
bm=bmesh.new()
face=bm.faces.new([bm.verts.new((x-179,y-172,0)) for x,y in xy])
vs=bmesh.ops.extrude_face_region(bm,geom=[face])['geom']
bmesh.ops.translate(bm,verts=[v for v in vs if isinstance(v,bmesh.types.BMVert)],vec=(0,0,12))
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
for t in bm.faces:t.material_index=int(t.normal.z>.9)
mesh=bpy.data.meshes.new('Brody footprint');bm.to_mesh(mesh);bm.free()
shell=bpy.data.objects.new('Brody Hall',mesh);bpy.context.collection.objects.link(shell)
mesh.materials.append(wall);mesh.materials.append(roof)
mod=shell.modifiers.new('Soft edges','BEVEL');mod.width=.18;mod.segments=2
# Architectural details are illustrative. Batch identical materials for mobile.
from math import atan2, cos, sin, hypot
from mathutils import Vector
glass=mat('Smoked teal',(.038,.13,.15))
frame=mat('Dark bronze',(.045,.085,.08))
stone=mat('Limestone',(.95,.91,.78))
deck=mat('Roof membrane',(.53,.64,.60))
batches={}
def box(m,x,y,z,w,d,h,a=0):
    points,faces=batches.setdefault(m,([],[]))
    i=len(points)
    for k in (-1,1):
        for u,v in ((-1,-1),(1,-1),(1,1),(-1,1)):
            points.append((x+(u*w*cos(a)-v*d*sin(a))/2,y+(u*w*sin(a)+v*d*cos(a))/2,z+k*h/2))
    for ids in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
        faces.append(tuple(i+j for j in ids))
for (x,y),(X,Y) in zip(xy,xy[1:]+xy[:1]):
    if x>215 and X>215 and abs(Y-y)>10: continue
    length=hypot(X-x,Y-y)
    a=atan2(Y-y,X-x)
    def bay(m,t,r,z,w,d,h):
        box(m,x-179+t*cos(a)-r*sin(a),y-172+t*sin(a)+r*cos(a),z,w,d,h,a)
    bay(stone,length/2,0,12.36,length+.24,.57,.88)
    bay(frame,length/2,0,11.38,length+.1,.32,.26)
    if length<2: continue
    n=max(1,round(length/3.6))
    step=(length-.8)/n
    for z in (3.1,8.55):
        bay(glass,length/2,.04,z,length-.8,.18,3.65)
        bay(stone,length/2,.18,z-1.86,length-.54,.48,.24)
        for i in range(n+1):
            bay(stone if i%3==0 else frame,.4+i*step,.17,z,.34 if i%3==0 else .14,.32,3.76)
# Raised service roof, clerestory and paired skylight strips
for m,z,w,d,h in [(wall,12.6,39,17,1.2),(glass,13.8,38,16,1.2),(stone,14.6,40,18,.48),(deck,14.92,38,16,.18)]:
    box(m,-8,30,z,w,d,h,.032)
for x in (-20,-8,4):
    box(frame,x,30,15.25,8,4,.55,.032)
    box(glass,x,30,15.62,7.6,3.6,.23,.032)
    for u in (-2,0,2): box(stone,x+u,30,15.8,.15,3.7,.15,.032)
for x in (25,31):
    box(deck,x,-13,12.35,4,31,.7)
    box(glass,x,-13,12.8,3.45,30,.28)
    for i in range(-27,2,4): box(stone,x,i,13,3.8,.23,.22)
# East elevation. Local u increases to the right when seen from the courtyard.
from math import pi
silver=mat('Pearl aluminium',(.84,.89,.88))
sky=mat('Atrium glass',(.105,.29,.345))
tints=[mat('Terracotta '+str(i),c) for i,c in enumerate([(.55,.155,.085),(.74,.25,.13),(.41,.084,.056)])]
def solid(m,base,top):
    pts,fs=batches.setdefault(m,([],[]))
    n=len(pts)
    pts.extend(base+top)
    for face in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        fs.append(tuple(n+i for i in face))
def pane(m,l,r,d,depth,b,t,lean=0):
    # A slanted extrusion following the folded curtain wall.
    def level(z):
        points=[]
        for u,v in [(l,d),(r,d),(r,d-depth),(l,d-depth)]:
            h=z(u) if callable(z) else z
            points.append((edge(u)+v+lean*h,u-38-.19*h*max(0,1-abs(u-9)/9),h))
        return points
    solid(m,level(b),level(t))
def edge(u):
    return 47.04-.168*u if u<=48 else 38.976+.075*(u-48)
def height(u):
    return 19.4-.135*u if u<=48 else 12.92+.10*(u-48)
for left,right,count in [(0,9,7),(9,48,14),(48,80,12)]:
    tilt=.105 if left==9 else 0
    off=.52 if left==0 else 1.1
    pane(sky,left,right,off,2.2,.1,height,tilt)
    for i in range(count+1):
        u=left+(right-left)*i/count
        pane(silver,u-.061,u+.061,off+.13,.17,0,height,tilt)
    for z in [1,3.5,5.2,6.25,7.3,8.35,9.4,10.45,11.5,12.55,13.6,14.65,15.7,16.75]:
        if z>max(height(left),height(right))-.18: continue
        a,b=left,right
        if height(b)<z+.16: b=(19.4-z-.16)/.135
        if height(a)<z+.16: a=48+(z+.16-12.92)/.1
        if a<b: pane(silver,a,b,off+.21,.16,z,z+.092,tilt)
    pane(frame,left,right,3.6,12,lambda u:height(u)-.18,height)
    pane(silver,left,right,3.8,12.4,height,lambda u:height(u)+.93)
    pane(deck,left,right,-7.9,.7,11.94,height)
# Atrium end walls, angled leading jamb and sheltered entry
pane(silver,0,.38,1,9.6,0,height)
box(silver,38.35,-33.7,9.63,.32,8.6,19.26)
pane(silver,79.6,80,1.2,9.8,0,height)
pane(silver,8.68,9.15,1.46,1.7,0,height,.105)
pane(stone,0,3,.86,.5,0,height)
pane(frame,3,8.8,1,.6,0,3.85)
pane(silver,2.3,9.2,3.6,3.3,3.85,4.3)
for i in range(5):
    u=3.15+1.36*i
    pane(silver,u,u+.105,1.18,.2,0,3.45)
    if i<4: pane(glass,u+.105,u+1.36,1.07,.12,.1,3.45)
pane(silver,3,8.8,1.21,.22,3.39,3.55)
# Tapered copper drum with narrow recessed slots.
def wedge(m,a,b,z,Z,r,R,thick):
    def layer(h,radius):
        return [(42+rho*cos(t),5.5+rho*sin(t),h) for t,rho in
                [(a,radius),(b,radius),(b,radius-thick),(a,radius-thick)]]
    solid(m,layer(z,r),layer(Z,R))
for i in range(36):
    a=i*pi/18
    b=(i+1)*pi/18
    wedge(frame,a,b,0,7.4,7.63,5.28,.38)
    for j,(z,Z) in enumerate([(0,1),(1.04,3.15),(3.19,5.45),(5.49,7.45)]):
        gap=.038 if j in (1,2) and i%2==0 else .002
        wedge(tints[(i*7+j//3)%3],a+gap,b-gap,z,Z,8-.318*z,8-.318*Z,.26)
    wedge(deck,a,b,7.32,7.43,5.45,5.45,5.449)
for m,(points,faces) in batches.items():
    geo=bpy.data.meshes.new(m.name)
    geo.from_pydata(points,[],faces)
    ob=bpy.data.objects.new(m.name,geo)
    bpy.context.collection.objects.link(ob)
    geo.materials.append(m)
# Affine fit from six screenshot corners. Pixel (410,990) maps to DXF (178.26,165.55).
bpy.ops.object.empty_add(location=(-.74,-6.45,12.32))
anchor=bpy.context.object
anchor.name='brody-lower-study'
anchor['placement']='Approximate area from IMG_7861, projected onto roof'
for radius,width,m in [(7.2,.25,green),(4.8,.82,frame),(4.8,.55,green)]:
    bpy.ops.mesh.primitive_torus_add(major_radius=radius,minor_radius=width,major_segments=48,minor_segments=8,location=(0,0,.65 if m==green else .14))
    ring=bpy.context.object
    ring.parent=anchor
    ring.data.materials.append(m)
    ring.name='Area ring'
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=3.4,location=(0,0,4.1))
dot=bpy.context.object
dot.parent=anchor
dot.data.materials.append(green)
dot.name='Beacon'
bpy.ops.object.shade_smooth()
bpy.ops.object.select_all(action='DESELECT');anchor.select_set(True);bpy.context.view_layer.objects.active=anchor
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  s=area.spaces.active;s.region_3d.view_distance=174;s.shading.color_type='MATERIAL';s.overlay.show_floor=False
path=out/'brody-v3.glb'
bpy.ops.export_scene.gltf(filepath=str(path),export_apply=True,export_extras=True)

raw=path.read_bytes();j=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
print('CHECK',len(raw),[(n['name'],n.get('children')) for n in j['nodes']],len(mesh.polygons))


# Studio setup is excluded from GLB.
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=5
scene.cycles.use_denoising=True
scene.render.resolution_x=1100
scene.render.resolution_y=980
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.64,.72,.8)
bpy.ops.object.camera_add(location=(180,-84,150))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,6))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=153
scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=(85,-65,110))
key=bpy.context.object
key.rotation_euler=(-key.location).to_track_quat('-Z','Y').to_euler()
key.data.energy=3
key.data.angle=.18
bpy.ops.object.light_add(type='POINT',location=anchor.location+Vector((0,0,4)))
lamp=bpy.context.object
lamp.data.energy=2600
lamp.data.color=(.01,1,.29)
lamp.data.shadow_soft_size=3
lamp.data.use_shadow=False
bpy.ops.mesh.primitive_plane_add(size=600)
ground=bpy.context.object
ground.name='Studio floor'
ground.data.materials.append(mat('Pine',(.016,.06,.058)))
ground.hide_set(True)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
        area.spaces.active.overlay.show_overlays=False
scene.render.filepath=str(out/'brody-v3.png')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'brody-v3.blend'))
bpy.ops.render.render(write_still=True)

cam.location=(215,-28,24)
cam.rotation_euler=(Vector((42,1,9))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.ortho_scale=94
scene.render.resolution_y=450
scene.render.filepath=str(out/'brody-front.png')
bpy.ops.render.render(write_still=True)

