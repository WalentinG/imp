import bpy,sys,math,os,numpy as np,time
from PIL import Image,ImageFilter,ImageEnhance,ImageDraw
ELEV=33
def L(h): return tuple(((int(h[i:i+2],16)/255)/12.92 if int(h[i:i+2],16)/255<=.04045 else ((int(h[i:i+2],16)/255+.055)/1.055)**2.4) for i in(0,2,4))+(1,)
# имя: (тёмный, светлый, масштаб шума, вид, шершавость)
MATS=dict(
 barnred=('7e130c','c22f1e',3,'grain',.7),azure=('174a80','4a9ad8',4,'noise',.5),verd=('17512f','4fa35c',4,'noise',.55),plum=('451a52','93489c',4,'noise',.55),ochre=('a8650c','f0ae30',4,'noise',.55),night=('1d232c','46505e',3,'noise',.6),snow=('c4d4e2','ffffff',2,'noise',.8),
 copperp=('8a3c18','e08850',3,'metal',.35),steel=('8b949c','eef4f8',3,'metal',.3),sugar=('e8e4da','ffffff',6,'noise',.7),pink=('cf7f72','f7bfae',1.3,'noise',.9),purple=('56206e','a24cc0',3,'cloth',.8),orange=('c85a08','ff9a28',3,'cloth',.8),teal=('0d5f66','2cb0b0',3,'cloth',.8),leafgold=('a8660e','f2b23a',4,'noise',.8),
 plastery=('b87818','f2b83c',1.3,'noise',.9),plasterp=('a8543e','e8917a',1.3,'noise',.9),plaster=('cdb893','fff6e0',1.3,'noise',.9),tile=('521006','b03c1a',5,'noise',.6),slate=('2c3a4a','64788c',2,'noise',.5),shake=('4a3322','8c6a48',3,'grain',.85),
 stone=('95866c','dccba6',2.6,'noise',.9),stonew=('8d7f68','d9c8a4',2.2,'rubble',.9),brick=('7a2414','c0492a',1,'brick',.85),brickw=('8a3a24','c96242',1,'brick',.85),
 beam=('24140b','4f3019',3,'grain',.8),plank=('4f311a','8f5f35',3,'grain',.8),fresh=('b57a35','eabd74',3,'grain',.7),door=('351c0e','6b3a1c',3,'grain',.7),
 log=('55341b','96673a',3,'grain',.8),bark=('3d2817','7a5430',5,'grain',.95),cut=('d29a50','f7cf8a',4,'noise',.8),wattle=('a08a66','d8c39a',2,'noise',.95),
 adobe=('b0703f','e2a468',1.4,'noise',.95),adobel=('caa06a','f3d6a0',1.4,'noise',.95),thatch=('86602a','dcae5c',4,'straw',.95),hay=('b9801c','f2c04c',5,'straw',.95),
 iron=('1b1d21','4a4f57',4,'metal',.4),gold=('b87a14','ffd25a',2,'metal',.28),copper=('2d6f5e','74bba0',2,'noise',.5),dark=('0a0604','160d08',1,'noise',1),under=('2a120a','40200f',1,'noise',1),
 ridge=('5c1006','9c2a14',2,'noise',.6),shutter=('1f4a3e','37705d',3,'grain',.6),blue=('1d3f77','3468b0',3,'cloth',.8),red=('9c1410','dc3020',3,'cloth',.8),yellow=('c98a10','ffcf3c',3,'cloth',.8),white=('d8d2c4','fffdf6',3,'cloth',.8),greenc=('235c2c','43954a',3,'cloth',.8),
 leaf=('24491a','4f8a2c',4,'noise',.8),flower=('b3120e','f0382a',4,'noise',.7),palm=('2c5a18','78b034',4,'noise',.6),fir=('10291a','2f5a30',6,'noise',.9),
 rock=('5e594f','c4bdac',2.4,'noise',.95),coal=('07070a','2b2c33',4,'metal',.45),orei=('3d2114','a3683a',4,'noise',.8),orec=('156058','49c0a4',4,'noise',.6),tin=('6f7a88','d5e0ea',4,'metal',.35),orea=('8f98a4','f4f8ff',4,'metal',.3),goldo=('a86a08','ffd040',4,'metal',.3),gem=('1787c8','8ff0ff',4,'metal',.12),
 sack=('a98a58','e6cf9e',4,'cloth',.95),cotton=('ddd8cc','ffffff',5,'noise',1),wool=('cfc2a6','fff8e6',7,'noise',1),rope=('7a5a30','b08c52',6,'grain',.9),cane=('4f7a1c','b7cf4a',5,'grain',.7),tobacco=('5a2f10','b06a2a',4,'noise',.8),tobaccog=('4a7022','9cb544',4,'noise',.8),
 paprika=('a81406','f04a14',6,'noise',.9),turmeric=('d08a04','ffcc20',6,'noise',.9),cinnamon=('6a2c0c','b4622a',6,'noise',.9),pepper=('16120e','4a4038',6,'noise',.9),clove=('4a8a24','a4cc48',6,'noise',.9),
 fur=('4a2a14','a06a3a',7,'straw',.95),furl=('9a7248','e8c896',7,'straw',.95),hide=('b08050','e6bd86',3,'noise',.9),water=('1c5a78','4aa4bc',3,'metal',.12),foam=('d8eef2','ffffff',5,'noise',.9),frame=('e8dcc0','fff8e8',2,'noise',.6),milk=('b8c0c6','f4f8fa',3,'metal',.3),grass=('4a6a1c','6f9430',3,'noise',1))
def mat(n):
    if n in bpy.data.materials: return bpy.data.materials[n]
    m=bpy.data.materials.new(n); m.use_nodes=True; N,K=m.node_tree.nodes,m.node_tree.links; b=N['Principled BSDF']
    if n=='glow':
        b.inputs['Base Color'].default_value=L('c86a10'); b.inputs['Emission Color'].default_value=L('ff9417'); b.inputs['Emission Strength'].default_value=.75; return m
    if n in('fire','fire2'):
        b.inputs['Base Color'].default_value=L('ff5a08'); b.inputs['Emission Color'].default_value=L('ff4a06' if n=='fire' else 'ffc02a'); b.inputs['Emission Strength'].default_value=1.7; return m
    if n[:3]=='pad':
        lo,hi=dict(padsand=('9a7a45','dcbc80'),padcoal=('2c2824','6a6258'),padore=('6a4020','b87a48'),padsnow=('b4c4d0','ffffff'),padstone=('8c8878','cfc9b6'),padwood=('8a6030','cf9c58'),padwet=('5a6a50','a8b090'),padred=('a05a2a','e0a060'))[n]
        at=N.new('ShaderNodeAttribute'); at.attribute_name='loc'; no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=9; no.inputs['Detail'].default_value=8; K.new(at.outputs['Vector'],no.inputs['Vector'])
        cr=N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.35; cr.color_ramp.elements[1].position=.62; cr.color_ramp.elements[0].color=L(lo); cr.color_ramp.elements[1].color=L(hi); K.new(no.outputs[0],cr.inputs[0]); K.new(cr.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=1
        ln=N.new('ShaderNodeVectorMath'); ln.operation='LENGTH'; K.new(at.outputs['Vector'],ln.inputs[0]); n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=4; n2.inputs['Detail'].default_value=8; K.new(at.outputs['Vector'],n2.inputs['Vector'])
        mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY_ADD'; mu.inputs[1].default_value=.7; mu.inputs[2].default_value=-.35; K.new(n2.outputs[0],mu.inputs[0]); ad=N.new('ShaderNodeMath'); K.new(ln.outputs['Value'],ad.inputs[0]); K.new(mu.outputs[0],ad.inputs[1])
        mr=N.new('ShaderNodeMapRange'); mr.inputs[1].default_value=1.05; mr.inputs[2].default_value=.82; K.new(ad.outputs[0],mr.inputs[0]); K.new(mr.outputs[0],b.inputs['Alpha']); return m
    lo,hi,sc,kind,ro=MATS[n]; at=N.new('ShaderNodeAttribute'); at.attribute_name='loc'; tn=N.new('ShaderNodeAttribute'); tn.attribute_name='tint'
    mp=N.new('ShaderNodeMapping'); K.new(at.outputs['Vector'],mp.inputs['Vector'])
    no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=sc; no.inputs['Detail'].default_value=6; no.inputs['Roughness'].default_value=.68; K.new(mp.outputs[0],no.inputs['Vector']); fac=no.outputs[0]; bump=.35;dist=.03
    if kind in('grain',): mp.inputs['Scale'].default_value=(1.2,1.2,3.2); bump=.5
    if kind=='straw': mp.inputs['Scale'].default_value=(5,5,1.2); bump=1;dist=.07
    if kind=='rubble':
        vo=N.new('ShaderNodeTexVoronoi'); vo.feature='DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value=2.6; K.new(mp.outputs[0],vo.inputs['Vector']); mr=N.new('ShaderNodeMapRange'); mr.inputs[2].default_value=.12; K.new(vo.outputs[0],mr.inputs[0])
        mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; K.new(mr.outputs[0],mu.inputs[0]); K.new(no.outputs[0],mu.inputs[1]); fac=mu.outputs[0]; bump=.8;dist=.06
    cr=N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.3; cr.color_ramp.elements[1].position=.66; cr.color_ramp.elements[0].color=L(lo); cr.color_ramp.elements[1].color=L(hi); K.new(fac,cr.inputs[0]); col=cr.outputs[0]
    if kind=='brick':
        sx=N.new('ShaderNodeSeparateXYZ'); K.new(at.outputs['Vector'],sx.inputs[0]); ad=N.new('ShaderNodeMath'); K.new(sx.outputs[0],ad.inputs[0]); K.new(sx.outputs[1],ad.inputs[1]); cx=N.new('ShaderNodeCombineXYZ'); K.new(ad.outputs[0],cx.inputs[0]); K.new(sx.outputs[2],cx.inputs[1])
        br=N.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value=1; br.inputs['Brick Width'].default_value=.34; br.inputs['Row Height'].default_value=.13; br.inputs['Mortar Size'].default_value=.011; br.inputs['Color1'].default_value=L(lo); br.inputs['Color2'].default_value=L(hi); br.inputs['Mortar'].default_value=L('9c7a62'); K.new(cx.outputs[0],br.inputs['Vector']); col=br.outputs[0]
    mx=N.new('ShaderNodeVectorMath'); mx.operation='SCALE'; K.new(col,mx.inputs[0]); K.new(tn.outputs['Fac'],mx.inputs['Scale']); K.new(mx.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=ro; b.inputs['Metallic'].default_value=.75 if kind=='metal' and n in('gold','iron','tin','milk','steel','copperp') else 0
    bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=dist; K.new(fac,bp.inputs['Height']); K.new(bp.outputs[0],b.inputs['Normal'])
    if n=='gem': b.inputs['Emission Color'].default_value=L('18a8ff'); b.inputs['Emission Strength'].default_value=.28; b.inputs['Metallic'].default_value=0
    m.use_backface_culling=False; return m
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.samples=int(os.environ.get('SPP',44)); c.use_denoising=True; c.max_bounces=4; c.device='CPU'; s.render.film_transparent=True
    s.view_settings.view_transform='Standard'; s.view_settings.exposure=.0
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.52,.66,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.46
    d=bpy.data.lights.new('sun','SUN'); d.energy=3.45; d.angle=.03; d.color=(1,.86,.64); o=bpy.data.objects.new('sun',d); s.collection.objects.link(o)
    from mathutils import Vector
    o.rotation_euler=Vector((1,.42,-1.05)).to_track_quat('-Z','Y').to_euler()
    cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cam=bpy.data.objects.new('c',cd); s.collection.objects.link(cam); s.camera=cam
    me=bpy.data.meshes.new('g'); me.from_pydata([(-40,-40,0),(40,-40,0),(40,40,0),(-40,40,0)],[],[(0,1,2,3)]); g=bpy.data.objects.new('g',me); s.collection.objects.link(g); gm=bpy.data.materials.new('gr'); gm.use_nodes=True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=L('66782c'); me.materials.append(gm); g.visible_camera=False
    return s,cam
E_=math.radians(ELEV); RT=np.array([1,-1,0])/math.sqrt(2); FW=np.array([math.cos(E_)/math.sqrt(2),math.cos(E_)/math.sqrt(2),-math.sin(E_)]); UP=np.cross(RT,FW)
def shoot(k,out,width=None,ppu=44,sprites='../../assets/sprites/'):
    s,cam=scene(); lo=np.array([1e9]*2); hi=-lo
    for n,v in k.v.items():
        a=np.array(v); me=bpy.data.meshes.new(n); me.from_pydata(v,[],k.f[n]); me.materials.append(mat(n))
        t=me.attributes.new('tint','FLOAT','POINT'); t.data.foreach_set('value',k.c[n]); l=me.attributes.new('loc','FLOAT_VECTOR','POINT'); l.data.foreach_set('vector',np.array(k.l[n],dtype=np.float32).ravel())
        o=bpy.data.objects.new(n,me); s.collection.objects.link(o)
        if n in('plaster','plastery','plasterp','stone','beam','plank','brick','adobe','adobel','door','cotton','fresh','log'):
            b=o.modifiers.new('b','BEVEL'); b.width=.022; b.segments=1; b.limit_method='ANGLE'; b.angle_limit=.9
        if n in('rock','cotton','wool','sack','thatch','hay','water','gold','copper','blue','sugar','white','barnred'):
            for p in me.polygons: p.use_smooth=n!='rock'
        q=np.stack([a@RT,a@UP],1); lo=np.minimum(lo,q.min(0)); hi=np.maximum(hi,q.max(0))
    for n,x,y,h in k.animals:
        q=np.array([np.array([x,y,0])@RT,np.array([x,y,0])@UP]); lo=np.minimum(lo,q-[h*.7,.05]); hi=np.maximum(hi,q+[h*.7,h])
    
    for x,y,z,q in [tuple(t) if len(t)==4 else (*t,.8) for t in k.smoke]: p=np.array([np.array([x,y,z])@RT,np.array([x,y,z])@UP]); hi=np.maximum(hi,p+[q*1.6,q*3.2])
    lo-=.08;hi+=.08; W,H=hi-lo; width=min(640,max(200,round(W*ppu))); c=(lo+hi)/2; pos=RT*c[0]+UP*c[1]-FW*60; from mathutils import Vector
    cam.location=pos; cam.rotation_euler=Vector(FW).to_track_quat('-Z','Y').to_euler(); cam.data.clip_end=200; cam.data.ortho_scale=max(W,H)
    s.render.resolution_x=width; s.render.resolution_y=round(width*H/W); s.render.filepath=out; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    bpy.ops.render.render(write_still=True)
    im=Image.open(out).convert('RGBA'); a=im.getchannel('A'); r=im.convert('RGB'); r=ImageEnhance.Color(r).enhance(1.16); r=ImageEnhance.Contrast(r).enhance(1.1); r=r.filter(ImageFilter.UnsharpMask(1.2,70,2)); im=r.convert('RGBA'); im.putalpha(a)
    px=float(width/W)
    for n,x,y,h in sorted(k.animals,key=lambda t:-(t[1]+t[2])):
        q=np.array([np.array([x,y,0])@RT,np.array([x,y,0])@UP]); sp=Image.open((sprites if 'horse' not in n else './')+n.lstrip('-')+('.webp' if 'horse' not in n else '.png')).convert('RGBA'); sp=sp.crop(sp.getbbox()); hh=max(4,round(h*px)); sp=sp.resize((round(sp.width*hh/sp.height),hh),Image.LANCZOS)
        if n[0]=='-': sp=sp.transpose(Image.FLIP_LEFT_RIGHT)
        im.alpha_composite(sp,(max(0,int((q[0]-lo[0])*px-sp.width/2)),max(0,int((hi[1]-q[1])*px-hh))))
    import random; R=random.Random(5)
    if k.smoke:
        sm=Image.new('RGBA',im.size,(236,232,224,0)); al=Image.new('L',im.size,0); dr=ImageDraw.Draw(al)
        for t in k.smoke:
            x,y,z=t[:3]; q=t[3] if len(t)==4 else .8; p=np.array([x,y,z]); cx=(p@RT-lo[0])*px; cy=(hi[1]-p@UP)*px
            for i in range(9):
                f=i/8; rr=q*px*(.28+.62*f)*R.uniform(.85,1.1); ox=cx+q*px*(1.05*f*f)+R.uniform(-.1,.1)*q*px; oy=cy-q*px*2.3*f; l=Image.new('L',im.size,0); ImageDraw.Draw(l).ellipse((ox-rr,oy-rr*.85,ox+rr,oy+rr*.85),fill=int(150*(1-f*.75))); from PIL import ImageChops; al=ImageChops.lighter(al,l)
        al=al.filter(ImageFilter.GaussianBlur(px*.13)); sm.putalpha(al); im.alpha_composite(sm)
    im.save(out); open(out[:-4]+'.w','w').write(str(W)); return W,H
