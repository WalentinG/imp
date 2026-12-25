# Знаки руды из 3D (Cycles): pip install bpy pillow numpy; python3 ores.py <куда> [iron coal …] — без имён все.
# Пишет <куда>/<имя>.png 512 точек с прозрачным фоном; дальше — sheet.py. Алмаз не отсюда: он с листа icons.webp.
import bpy,bmesh,math,random,sys,os
from mathutils import Vector as V,Euler
SIZE=512
C=lambda h:tuple(((int(h[i:i+2],16)/255)**2.2) for i in(0,2,4))+(1,)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=96; s.cycles.use_denoising=True; s.cycles.max_bounces=10
    s.render.resolution_x=s.render.resolution_y=SIZE; s.render.film_transparent=True; s.view_settings.view_transform='Standard'
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; n=w.node_tree.nodes; l=w.node_tree.links
    # Небо для бликов: тёплый верх, тёмный низ, чтобы у граней был контраст
    tc=n.new('ShaderNodeTexCoord'); sep=n.new('ShaderNodeSeparateXYZ'); r=n.new('ShaderNodeValToRGB'); m=n.new('ShaderNodeMapRange')
    m.inputs['From Min'].default_value=-1; l.new(tc.outputs['Generated'],sep.inputs[0]); l.new(sep.outputs['Z'],m.inputs['Value']); l.new(m.outputs[0],r.inputs[0])
    e=r.color_ramp.elements; e[0].position=.3; e[0].color=(.10,.085,.07,1); e[1].position=.95; e[1].color=(1.0,.97,.9,1); x=e.new(.6); x.color=(.42,.44,.48,1)
    l.new(r.outputs[0],n['Background'].inputs[0]); n['Background'].inputs[1].default_value=1.0
    def area(loc,size,power,col):
        d=bpy.data.lights.new('a','AREA'); d.size=size; d.energy=power; d.color=col; o=bpy.data.objects.new('a',d); s.collection.objects.link(o)
        o.location=loc; o.rotation_euler=(-V(loc)).to_track_quat('-Z','Y').to_euler()
    area((-4,-4,6),2.2,520,(1,.95,.86)); area((5,-2,2.5),2,90,(.75,.85,1)); area((1,5,4),2,160,(1,.9,.75))
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=4.3; o=bpy.data.objects.new('c',c); s.collection.objects.link(o)
    o.location=(0,-9,5.2); o.rotation_euler=(V((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler(); s.camera=o

def mat(name,cols,rough=.5,metal=0,bump=.25,scale=3,grain=14,veins=None,trans=0,ior=1.5,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
    b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['IOR'].default_value=ior
    b.inputs['Transmission Weight'].default_value=trans; b.inputs['Coat Weight'].default_value=coat
    if trans: b.inputs['Base Color'].default_value=C(cols[0]); return m
    tc=n.new('ShaderNodeTexCoord'); info=n.new('ShaderNodeObjectInfo'); add=n.new('ShaderNodeVectorMath'); l.new(tc.outputs['Object'],add.inputs[0]); 
    mul=n.new('ShaderNodeMath'); mul.operation='MULTIPLY'; mul.inputs[1].default_value=40; l.new(info.outputs['Random'],mul.inputs[0]); l.new(mul.outputs[0],add.inputs[1])
    def noise(s,d=6,r=.6):
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=s; t.inputs['Detail'].default_value=d; t.inputs['Roughness'].default_value=r; l.new(add.outputs[0],t.inputs['Vector']); return t
    def ramp(src,stops):
        r=n.new('ShaderNodeValToRGB'); l.new(src,r.inputs[0]); e=r.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for q,(p,c) in zip(e,stops): q.position=p; q.color=c
        return r
    base=ramp(noise(scale).outputs[0],[(.3+.4*i/(len(cols)-1),C(c)) for i,c in enumerate(cols)]); out=base.outputs[0]
    if veins: # второй минерал пятнами: цвета, порог, свой блеск
        vc,at,vr,vm=veins; mask=ramp(noise(1.5,5,.55).outputs[0],[(at,(0,0,0,1)),(at+.05,(1,1,1,1))]); vcol=ramp(noise(5).outputs[0],[(.3,C(vc[0])),(.7,C(vc[1]))])
        mix=n.new('ShaderNodeMix'); mix.data_type='RGBA'; l.new(mask.outputs[0],mix.inputs['Factor']); l.new(out,mix.inputs[6]); l.new(vcol.outputs[0],mix.inputs[7]); out=mix.outputs[2]
        for key,a,bb in(('Roughness',rough,vr),('Metallic',metal,vm)):
            r=n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value=a; r.inputs['To Max'].default_value=bb; l.new(mask.outputs[0],r.inputs['Value']); l.new(r.outputs[0],b.inputs[key])
    l.new(out,b.inputs['Base Color'])
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.06; l.new(noise(grain,8,.65).outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    return m

def put(bm,m,loc,rot,bevel=.03,smooth=False,seg=2):
    me=bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('o',me); bpy.context.scene.collection.objects.link(o)
    o.location=loc; o.rotation_euler=Euler(rot); me.materials.append(m)
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(12)
    if smooth:
        s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=4
        for f in me.polygons: f.use_smooth=True
    return o
def hull(R,r,n=16,sq=(1,1,.85)): # колотая глыба
    bm=bmesh.new()
    for i in range(n): # точки ровно по сфере, со сдвигом
        z=1-2*(i+.5)/n; a=i*2.39996+R.uniform(-.5,.5); q=math.sqrt(1-z*z); k=r*R.uniform(.82,1.12); bm.verts.new((q*math.cos(a)*k*sq[0],q*math.sin(a)*k*sq[1],z*k*sq[2]))
    g=bmesh.ops.convex_hull(bm,input=bm.verts); bmesh.ops.delete(bm,geom=[v for v in g['geom_interior'] if isinstance(v,bmesh.types.BMVert)],context='VERTS')
    bmesh.ops.dissolve_limit(bm,angle_limit=.22,verts=bm.verts,edges=bm.edges); return bm
def heap(R,m,items,**k): # (x, y, z, радиус[, материал])
    for x,y,z,r,*q in items: put(hull(R,r,R.choice((13,15,17)),(R.uniform(.95,1.2),1,R.uniform(.78,.95))),q[0] if q else m,(x,y,z),[R.uniform(0,6.28) for _ in 'xyz'],bevel=.035*r/.6,**k)
HEAP=[(-1.15,-.05,-.55,.62),(-.1,-.35,-.6,.72),(1.05,-.1,-.55,.64),(-.6,.35,-.1,.66),(.55,.35,-.08,.7),(0,.3,.55,.62),(-1.5,-.7,-.85,.26),(1.45,-.75,-.85,.24),(.55,-1.0,-.85,.3)]
def nugget(R,m,x,y,z,r): # окатанный самородок
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=5,radius=r); from mathutils import noise as N
    o=V([R.uniform(0,50) for _ in 'xyz'])
    for v in bm.verts:
        d=v.co.normalized(); v.co*=1+.42*N.noise(d*1.3+o)+.12*N.noise(d*2.8+o)+.02*N.noise(d*8+o); v.co.z*=.82
    ob=put(bm,m,(x,y,z),[R.uniform(0,6.28) for _ in 'xyz'],bevel=0)
    for f in ob.data.polygons: f.use_smooth=True
def rock(R,m,x,y,z,r,parts=9): # большая глыба: сросшиеся сколы вокруг ядра, край рваный
    put(hull(R,r*.86,22),m,(x,y,z),[R.uniform(0,6.28) for _ in 'xyz'],bevel=.03)
    for i in range(parts):
        q=1-2*(i+.5)/parts; a=i*2.39996+R.uniform(-.3,.3); w=math.sqrt(1-q*q)*r*.55
        put(hull(R,r*R.uniform(.42,.6),12),m,(x+w*math.cos(a)*1.1,y+w*math.sin(a),z+q*r*.5),[R.uniform(0,6.28) for _ in 'xyz'],bevel=.025)
def cube(R,m,x,y,z,s,rot): bm=bmesh.new(); bmesh.ops.create_cube(bm,size=s); put(bm,m,(x,y,z),rot,bevel=.035)
def cut(m,loc,rot,r,n=8,sx=1,h=.42,crown=.32,table=.58): # огранённый камень: площадка, корона, низ
    bm=bmesh.new(); ring=lambda k,z,o=0:[bm.verts.new((sx*r*k*math.cos(2*math.pi*(i+o)/n),r*k*math.sin(2*math.pi*(i+o)/n),z*r)) for i in range(n)]
    ring(table,crown); ring(.86,crown*.55,.5); ring(1,.03); ring(1,-.03); ring(.62,-h*.95,.5); ring(.015,-h*1.95)
    bmesh.ops.convex_hull(bm,input=bm.verts); bmesh.ops.dissolve_limit(bm,angle_limit=.02,verts=bm.verts,edges=bm.edges); put(bm,m,loc,rot,bevel=.012,seg=1)

def coal(R): heap(R,mat('coal',('08090c','15171c','2a2d35'),.24,0,.35,2.5,9,coat=.6),HEAP)
def iron(R):
    m=mat('iron',('4a140e','7c2618','a8442c'),.5,0,.55,2.6,10,veins=(('55545c','9a98a2'),.53,.28,.85)); rock(R,m,-.35,.1,0,1.25,11); rock(R,m,.95,-.15,-.4,.75,7); heap(R,m,[(-1.05,-.9,-.75,.36),(.25,-1.1,-.8,.3)])
def copper(R):
    m=mat('copper',('a8431c','dd7438','f5a468'),.3,.85,.4,2.6,8,veins=(('14604a','4fb890'),.55,.65,0)); rock(R,m,.35,.15,.05,1.2,11); rock(R,m,-.95,-.05,-.35,.8,7); heap(R,m,[(.05,-1.05,-.75,.38),(1.35,-.75,-.8,.3)])
def tin(R): # кубы и ступени: не спутать с серебром
    m=mat('tin',('74838e','9aabb6','c0ced6'),.34,.7,.2,2,7); q=.5
    for x,y,z,s,a in((-.55,.1,-.05,1.35,.62),(.55,.15,-.3,1.15,.95),(.1,-.65,-.6,.85,.45),(-.15,.35,.6,.82,1.0),(-1.3,-.35,-.65,.72,.9),(1.35,-.35,-.68,.62,.5),(.75,.2,.42,.5,.75)): cube(R,m,x,y,z,s,(R.uniform(-.07,.07),R.uniform(-.07,.07),a))
def silver(R): 
    m=mat('silver',('ccd4dc','eef2f6','ffffff'),.24,.85,.3,2,6)
    heap(R,m,[(x,y,z,k*1.06) for x,y,z,k in HEAP])
def gold(R):
    m=mat('gold',('eaa414','ffc638','ffe07a'),.24,1,.2,2,5); 
    for a in((-.7,.1,-.2,.95),(.75,.15,-.1,.98),(.05,-.7,-.6,.6),(1.45,-.65,-.75,.32),(-1.4,-.75,-.78,.34),(.02,.35,.62,.62)): nugget(R,m,*a)
def gems(R):
    t=math.radians
    cut(mat('ruby',('ff3058',),.02,trans=1,ior=1.65),(-.72,0,.0),(t(66),t(-14),t(-10)),1.12,8)
    cut(mat('emerald',('48e890',),.02,trans=1,ior=1.58),(.82,.35,.35),(t(68),t(16),t(14)),.98,8,.78)
    cut(mat('sapphire',('5c8cff',),.02,trans=1,ior=1.65),(.62,-.75,-.78),(t(66),t(-4),t(6)),.66,8)
ALL=dict(iron=iron,coal=coal,copper=copper,tin=tin,silver=silver,gold=gold,gems=gems)
SEED=dict(iron=3,coal=5,copper=4,tin=2,silver=6,gold=8,gems=1)
if __name__=='__main__':
    out=os.path.abspath(sys.argv[1])
    for n in sys.argv[2:] or ALL:
        reset(); ALL[n](random.Random(SEED[n])); bpy.context.scene.render.filepath=f'{out}/{n}.png'; bpy.ops.render.render(write_still=True)
