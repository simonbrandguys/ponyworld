# Gör spelmodellen: lätt nät, normaler från det fina nätet, skelett, vikter och bakad skuggning.
import bpy,numpy as np,sys,math,bmesh
from mathutils import Vector
from scipy.spatial import cKDTree
import os;SRC=os.environ['HAST_SRC'];HERE=os.getcwd()+'/';TARGET=int(sys.argv[1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
S=bpy.context.scene;arm=[o for o in S.objects if o.type=='ARMATURE'][0]
for o in list(S.objects):
  if o.type=='MESH': bpy.data.objects.remove(o)
arm.data.pose_position='REST'
d=np.load('hi.npz');v=d['v'];f=d['f']
me=bpy.data.meshes.new('egen');me.from_pydata(np.c_[v[:,0],-v[:,2],v[:,1]].tolist(),[],f.tolist())
b=bmesh.new();b.from_mesh(me);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(me);b.free();me.shade_smooth()
hi=bpy.data.objects.new('hi',me);S.collection.objects.link(hi)
lm=me.copy();low=bpy.data.objects.new('egen',lm);S.collection.objects.link(low)
bpy.context.view_layer.objects.active=low;low.select_set(True)
b=bmesh.new();b.from_mesh(lm);bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=(0,0,0),plane_no=(-1,0,0),clear_outer=True,dist=1e-4);bmesh.ops.triangulate(b,faces=b.faces[:]);b.to_mesh(lm);b.free()
co=np.array([q.co[:] for q in lm.vertices]);z=-co[:,1];y=co[:,2];XSV=float(open('xs.txt').read())
ht=(y-1.87)*-.682+(z-1.22)*.731;hu=(y-1.87)*.731+(z-1.22)*.682
w=np.where((z>1.12)&(y>1.6),.15,1.);w[y<.6]=.6;e=np.hypot(ht-.07,(hu-.128)*1.1);w[(e<.036)&(abs(co[:,0])>.05)]=.0
g=low.vertex_groups.new(name='keep')
for val in np.unique(w): g.add(np.where(w==val)[0].tolist(),float(val),'REPLACE')
m=low.modifiers.new('d','DECIMATE');m.ratio=TARGET/2/len(lm.polygons);m.vertex_group='keep';m.vertex_group_factor=.8;m.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='d');low.vertex_groups.clear();lm=low.data
# huvudet förstoras medan ytan packas ut, så att det får fler bildpunkter
c0=np.array([q.co[:] for q in lm.vertices]);k=1+1.0*np.clip((c0[:,2]-1.55)/.25,0,1)*np.clip((-c0[:,1]-1.0)/.2,0,1);ce=np.array([0,-1.15,1.75])
lm.vertices.foreach_set('co',(ce+(c0-ce)*k[:,None]).ravel())
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(75),island_margin=.0);bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,scale=True,margin=.004,shape_method='CONCAVE');bpy.ops.object.mode_set(mode='OBJECT')
ee=np.sort(np.concatenate([[(t[0],t[1]),(t[1],t[2]),(t[2],t[0])] for t in (p.vertices for p in lm.polygons)]),1);uu,cc=np.unique(ee,axis=0,return_counts=True);bv=np.unique(uu[cc==1]);print('kant',len(bv),np.abs(c0[bv,0]).max());c0[bv,0]=0;c0[:,0]=np.maximum(c0[:,0],0);lm.vertices.foreach_set('co',c0.ravel());lm.update()
S.render.engine='CYCLES';S.cycles.samples=24;S.world=bpy.data.worlds.new('w');S.world.light_settings.distance=.22
img=bpy.data.images.new('detail',1024,1024);mt=bpy.data.materials.new('horse');mt.use_nodes=True;nt=mt.node_tree;tn=nt.nodes.new('ShaderNodeTexImage');tn.image=img;nt.nodes.active=tn;lm.materials.clear();lm.materials.append(mt)
bpy.ops.object.select_all(action='DESELECT');hi.select_set(True);low.select_set(True);bpy.context.view_layer.objects.active=low;S.render.bake.margin=12
bpy.ops.object.bake(type='AO',use_selected_to_active=True,cage_extrusion=.012,max_ray_distance=.03,use_clear=True)
img.filepath_raw=HERE+'ao.png';img.file_format='PNG';img.save()
# normaler från det fina nätet
hc=np.array([q.co[:] for q in hi.data.vertices]);hn=np.zeros(len(hc)*3);hi.data.vertices.foreach_get('normal',hn);hn=hn.reshape(-1,3);KT=cKDTree(hc)
def fine(c):
  nn=hn[KT.query(c,k=12)[1]].sum(1);nn[np.abs(c[:,0])<1e-5,0]=0;return nn/np.linalg.norm(nn,axis=1)[:,None]
nn=fine(c0);uv=np.zeros(len(lm.loops)*2);lm.uv_layers.active.data.foreach_get('uv',uv);tr=np.array([p.vertices[:] for p in lm.polygons]);li=np.array([p.loop_indices[:] for p in lm.polygons])
W3=lambda a:np.c_[a[:,0],a[:,2],-a[:,1]]
np.savez('low.npz',P=W3(c0),N=W3(nn),UV=uv.reshape(-1,2)[li],T=tr,H=float(open('h.txt').read()))
import subprocess;PR=subprocess.Popen([sys.executable if 'python' in os.path.basename(sys.executable) else os.environ['HAST_PY'],'djup.py'])
mm=low.modifiers.new('s','MIRROR');mm.use_axis=(True,False,False);mm.use_mirror_merge=True;mm.merge_threshold=1e-5;bpy.ops.object.select_all(action='DESELECT');low.select_set(True);bpy.context.view_layer.objects.active=low;bpy.ops.object.modifier_apply(modifier='s');lm=low.data
print('tri',len(lm.polygons),'v',len(lm.vertices))
# skelett
px=bpy.data.objects.new('px',me.copy());S.collection.objects.link(px);bpy.ops.object.select_all(action='DESELECT');px.select_set(True);bpy.context.view_layer.objects.active=px
m=px.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=.014;bpy.ops.object.modifier_apply(modifier='r');m=px.modifiers.new('d','DECIMATE');m.ratio=min(1,14000/len(px.data.polygons));bpy.ops.object.modifier_apply(modifier='d')
arm.select_set(True);bpy.context.view_layer.objects.active=arm;bpy.ops.object.parent_set(type='ARMATURE_AUTO')
co=np.array([q.co[:] for q in lm.vertices]);X,Y,Z=co[:,0],co[:,2],-co[:,1]
names=[q.name for q in px.vertex_groups];WP=np.zeros((len(px.data.vertices),len(names)))
for i,q in enumerate(px.data.vertices):
  for gg in q.groups: WP[i,gg.group]=gg.weight
dd,ii=cKDTree(np.array([q.co[:] for q in px.data.vertices])).query(co,k=6);kk=1/(dd+.004);W=(WP[ii]*kk[...,None]).sum(1)/kk.sum(1)[:,None]
bpy.data.objects.remove(px);low.vertex_groups.clear()
for q in names: low.vertex_groups.new(name=q)
bpy.ops.object.select_all(action='DESELECT');low.parent=arm;am=low.modifiers.new('Armature','ARMATURE');am.object=arm
ix={n:i for i,n in enumerate(names)}
print('utan vikt',(W.sum(1)<1e-4).sum())
def only(mask,n,k=1.):
  k=np.broadcast_to(k,mask.shape)[mask][:,None];t=np.zeros(len(names));t[ix[n]]=1;s=W[mask];s/=np.maximum(s.sum(1,keepdims=True),1e-6);W[mask]=s*(1-k)+t*k
ht=(Y-1.87)*-.682+(Z-1.22)*.731;hu=(Y-1.87)*.731+(Z-1.22)*.682
W/=np.maximum(W.sum(1,keepdims=True),1e-6)
only((Z>1.1)&(Y>1.5),'head',np.clip((ht+.14+.25*np.clip(-hu,0,.3))/.10,0,1))
for s,n in((1,'L'),(-1,'R')):
  sd=X*s>0
  q=sd&(ht<.02)&(hu>.13)&(Z>1.1);ek=np.clip((Y+.0-2.03)/.03,0,1);only(q&(Y>2.03),'ear.'+n,ek)
  only(sd&(Y<.125)&(Z>0),'f_hoof.'+n,np.clip((.125-Y)/.02,0,1));only(sd&(Y<.125)&(Z<0),'r_hoof.'+n,np.clip((.125-Y)/.02,0,1))
  for a in ix:   # ingen sida får dra i den andra
    if a.endswith('.'+n): W[~sd&(abs(X)>.03),ix[a]]=0
for a in ix:
  if a.startswith('tail') : W[(Z>-.84),ix[a]]=0
W[W<.02]=0;W/=W.sum(1,keepdims=True)
for g_ in low.vertex_groups: g_.remove(list(range(len(co))))
for j in range(len(names)):
  for i in np.where(W[:,j]>0)[0]: low.vertex_groups[j].add([int(i)],float(W[i,j]),'REPLACE')
# delar: 0 päls, 2 hov, 3 öga (det mörka kring ögat sköter spelet)
part=np.zeros(len(co),np.float32);part[Y<.092]=2
d2=np.hypot(ht-.07,(hu-.128)*1.2);ring=(d2<.040)&(abs(X)>.06);part[ring]=.42*np.clip((.040-d2[ring])/.014,0,1)
at=lm.attributes.new('_PART','FLOAT','POINT');at.data.foreach_set('value',part)
# normaler från det fina nätet
bpy.context.view_layer.update()
lm.normals_split_custom_set_from_vertices(fine(co).tolist())
bpy.data.objects.remove(hi)
nt.nodes.remove(tn);p=nt.nodes['Principled BSDF'];t=nt.nodes.new('ShaderNodeTexImage');assert PR.wait()==0;t.image=bpy.data.images.load(HERE+'detail.png');nt.links.new(t.outputs[0],p.inputs['Base Color'])
t2=nt.nodes.new('ShaderNodeTexImage');t2.image=bpy.data.images.load(HERE+'nrm.png');t2.image.colorspace_settings.name='Non-Color';nm=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(t2.outputs[0],nm.inputs['Color']);nt.links.new(nm.outputs[0],p.inputs['Normal'])
low['eye']=[XSV-.0165,1.87-.682*.07+.731*.128,1.22+.731*.07+.682*.128,.0235]
arm.data.pose_position='POSE'
bpy.ops.export_scene.gltf(filepath=HERE+'egen.glb',export_format='GLB',export_attributes=True,export_animations=True,export_image_format='WEBP',export_image_quality=88,export_extras=True,export_yup=True)
