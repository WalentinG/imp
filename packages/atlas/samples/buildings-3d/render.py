# Снимок набора: ортокамера с угла под 33°, тёплое солнце сверху слева. Рамка обрезана по рисунку, тёмная кайма отделяет домик от земли и соседа.
import bpy,math,os,numpy as np
from mathutils import Vector
from PIL import Image,ImageFilter,ImageChops
ELEV=33
def L(h): return tuple(((int(h[i:i+2],16)/255)/12.92 if int(h[i:i+2],16)/255<=.04045 else ((int(h[i:i+2],16)/255+.055)/1.055)**2.4) for i in(0,2,4))+(1,)
def mat(n,MATS):
    if n in bpy.data.materials: return bpy.data.materials[n]
    m=bpy.data.materials.new(n); m.use_nodes=True; N,K=m.node_tree.nodes,m.node_tree.links; b=N['Principled BSDF']
    lo,hi,sc,kind=MATS[n]; at=N.new('ShaderNodeAttribute'); at.attribute_name='loc'; tn=N.new('ShaderNodeAttribute'); tn.attribute_name='tint'
    xyz=N.new('ShaderNodeSeparateXYZ'); K.new(at.outputs['Vector'],xyz.inputs[0]); X,Y,Z=xyz.outputs
    def M(op,p,q=0.,c=0.):
        d=N.new('ShaderNodeMath'); d.operation=op
        for i,v in enumerate((p,q,c)):
            if isinstance(v,(int,float)): d.inputs[i].default_value=v
            else: K.new(v,d.inputs[i])
        return d.outputs[0]
    mp=N.new('ShaderNodeMapping'); K.new(at.outputs['Vector'],mp.inputs['Vector']); mp.inputs['Scale'].default_value=dict(thatch=(5,5,.7),plank=(4,4,.5),log=(.6,.6,3)).get(kind,(1,1,1))
    no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=sc; no.inputs['Detail'].default_value=5; K.new(mp.outputs[0],no.inputs['Vector'])
    cr=N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.3; cr.color_ramp.elements[1].position=.66; cr.color_ramp.elements[0].color=L(lo); cr.color_ramp.elements[1].color=L(hi); K.new(no.outputs[0],cr.inputs[0])
    # рисунок кладки низким контрастом: множитель яркости около единицы
    sh=tn.outputs['Fac']; step=lambda v,edge,depth: M('SUBTRACT',1,M('MULTIPLY',M('LESS_THAN',v,edge),depth))
    if kind=='tile': # ряды черепицы со сдвигом через ряд
        row=M('MULTIPLY',Z,4.2); sh=M('MULTIPLY',sh,M('MULTIPLY_ADD',M('FRACT',row),.3,.84)); sh=M('MULTIPLY',sh,step(M('FRACT',M('ADD',M('MULTIPLY',X,3.2),M('MULTIPLY',M('FLOOR',row),.5))),.16,.2))
    if kind=='thatch': sh=M('MULTIPLY',sh,M('MULTIPLY_ADD',M('FRACT',M('MULTIPLY',Z,2.4)),.26,.86))
    if kind=='plank': sh=M('MULTIPLY',sh,step(M('FRACT',M('MULTIPLY',M('ADD',X,Y),3)),.13,.2))
    if kind=='log': sh=M('MULTIPLY',sh,M('MULTIPLY_ADD',M('ABSOLUTE',M('SUBTRACT',M('FRACT',M('MULTIPLY',Z,2.3)),.5)),-.7,1.12))
    if kind=='stone':
        vo=N.new('ShaderNodeTexVoronoi'); vo.feature='DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value=2.4; K.new(at.outputs['Vector'],vo.inputs['Vector']); sh=M('MULTIPLY',sh,step(vo.outputs['Distance'],.07,.22))
    mx=N.new('ShaderNodeVectorMath'); mx.operation='SCALE'; K.new(cr.outputs[0],mx.inputs[0]); K.new(sh,mx.inputs['Scale']); K.new(mx.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.85
    if kind=='fire': K.new(mx.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.45
    if kind=='gem': K.new(mx.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.12
    m.use_backface_culling=False; return m
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.samples=int(os.environ.get('SPP',44)); c.use_denoising=True; c.max_bounces=4; c.device='CPU'; s.render.film_transparent=True
    s.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.52,.66,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.46
    d=bpy.data.lights.new('sun','SUN'); d.energy=3.45; d.angle=.03; d.color=(1,.86,.64); o=bpy.data.objects.new('sun',d); s.collection.objects.link(o)
    o.rotation_euler=Vector((1,.42,-1.05)).to_track_quat('-Z','Y').to_euler()
    cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cam=bpy.data.objects.new('c',cd); s.collection.objects.link(cam); s.camera=cam
    # невидимая трава: от неё на стены ложится отсвет земли
    me=bpy.data.meshes.new('g'); me.from_pydata([(-40,-40,0),(40,-40,0),(40,40,0),(-40,40,0)],[],[(0,1,2,3)]); g=bpy.data.objects.new('g',me); s.collection.objects.link(g); gm=bpy.data.materials.new('gr'); gm.use_nodes=True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=L('66782c'); me.materials.append(gm); g.visible_camera=False
    return s,cam
E_=math.radians(ELEV); RT=np.array([1,-1,0])/math.sqrt(2); FW=np.array([math.cos(E_)/math.sqrt(2),math.cos(E_)/math.sqrt(2),-math.sin(E_)]); UP=np.cross(RT,FW)
RIM=5 # сдвиг каймы вправо-вниз, пикселей при ширине 256
def shoot(k,MATS,out,width=256):
    """Рисует набор k в файл out. Возвращает anchor: середина по ширине, низ стен по высоте."""
    s,cam=scene(); lo=np.array([1e9]*2); hi=-lo
    for n,v in k.v.items():
        a=np.array(v); me=bpy.data.meshes.new(n); me.from_pydata(v,[],k.f[n]); me.materials.append(mat(n,MATS))
        t=me.attributes.new('tint','FLOAT','POINT'); t.data.foreach_set('value',k.c[n]); l=me.attributes.new('loc','FLOAT_VECTOR','POINT'); l.data.foreach_set('vector',np.array(k.l[n],dtype=np.float32).ravel())
        o=bpy.data.objects.new(n,me); s.collection.objects.link(o)
        q=np.stack([a@RT,a@UP],1); lo=np.minimum(lo,q.min(0)); hi=np.maximum(hi,q.max(0))
    lo-=.05;hi+=.05; W,H=hi-lo; c=(lo+hi)/2; inner=width-RIM-2
    cam.location=RT*c[0]+UP*c[1]-FW*60; cam.rotation_euler=Vector(FW).to_track_quat('-Z','Y').to_euler(); cam.data.clip_end=200; cam.data.ortho_scale=max(W,H)
    s.render.resolution_x=inner; s.render.resolution_y=round(inner*H/W); s.render.filepath='/tmp/house.png'; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    bpy.ops.render.render(write_still=True)
    r=Image.open('/tmp/house.png').convert('RGBA'); im=Image.new('RGBA',(r.width+RIM+2,r.height+RIM+2)); im.alpha_composite(r,(1,1))
    # тёплая полупрозрачная кайма только с теневой стороны, снизу и справа: отделяет от земли и от соседа в ряду
    a=ImageChops.offset(im.getchannel('A'),RIM,RIM).filter(ImageFilter.GaussianBlur(1.2)); rim=Image.new('RGBA',im.size,(58,36,20,0)); rim.putalpha(a.point(lambda v:int(v*.62)))
    rim.alpha_composite(im); im=rim.crop(rim.getbbox()); im.save(out,lossless=True)
    # низ стен: между ближним углом пола и серединой пола
    y0=hi[1]/H; return [.5,round(float((y0+1)/2*r.height+1)/im.height,3)]
