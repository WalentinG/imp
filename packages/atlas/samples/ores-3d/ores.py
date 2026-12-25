# Знаки руды из 3D (Cycles): pip install bpy pillow numpy; python3 ores.py <куда> [iron coal …] — без имён все.
# Пишет <куда>/<имя>.png 512 точек с прозрачным фоном; дальше — sheet.py.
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
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=5.2; o=bpy.data.objects.new('c',c); s.collection.objects.link(o)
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
def curve(m,pts,smooth=True): # точки (x, y, z, радиус)
    d=bpy.data.curves.new('c','CURVE'); d.dimensions='3D'; d.bevel_depth=1; d.bevel_resolution=6; d.use_fill_caps=True
    p=d.splines.new('POLY'); p.points.add(len(pts)-1); p.use_smooth=smooth
    for q,(x,y,z,k) in zip(p.points,pts): q.co=(x,y,z,1); q.radius=k
    o=bpy.data.objects.new('c',d); bpy.context.scene.collection.objects.link(o); d.materials.append(m)
def pick(x=1.08,z=1.32): # кирка торчит из-за кучи: руду не закрывает, силуэт виден издали
    wood=mat('wood',('7a4a20','a86e34','c48c4c'),.55,0,.3,2,12); steel=mat('steel',('8a929a','b8c0c8','dfe5ea'),.28,.9,.2,3,9); y=.55; dx,dz=.5,.866
    curve(wood,[(x-dx*3.2,y,z-dz*3.2,.17),(x-dx*.4,y,z-dz*.4,.14),(x+dx*.3,y,z+dz*.3,.16)])
    curve(steel,[(x-dz*t*1.08-dx*.34*t*t,y,z+dx*t*1.08-dz*.34*t*t,.235*(1-abs(t))**.55+.012) for t in [i/12-1 for i in range(25)]])
def studio(k=1): # пёстрое окно света вокруг: грани камня и слитка вспыхивают по-разному
    w=bpy.context.scene.world.node_tree; n=w.nodes; l=w.links; tc=n.new('ShaderNodeTexCoord'); v=n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=3.2; l.new(tc.outputs['Generated'],v.inputs['Vector'])
    sep=n.new('ShaderNodeSeparateColor'); l.new(v.outputs['Color'],sep.inputs[0]); r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; r.color_ramp.interpolation='CONSTANT'
    for q,(p,c) in zip([e[0],e[1],e.new(.45),e.new(.62),e.new(.82)],((0,(.2,.32,.5,1)),(.25,(.42,.6,.84,1)),(.45,(.62,.75,.92,1)),(.62,(.9,.95,1,1)),(.82,(1,.97,.93,1)))): q.position=p; q.color=c
    l.new(sep.outputs[0],r.inputs[0]); m=n.new('ShaderNodeMath'); m.operation='MULTIPLY_ADD'; m.inputs[1].default_value=1.5*k; m.inputs[2].default_value=.35; l.new(sep.outputs[0],m.inputs[0]); l.new(r.outputs[0],n['Background'].inputs[0]); l.new(m.outputs[0],n['Background'].inputs[1])
def brilliant(m,x,y,z,r,tilt=(-14,0,11)): # огранка алмаза со знака: широкая корона, острый низ
    bm=bmesh.new(); ring=lambda n,k,h,o=0:[bm.verts.new((r*k*math.cos(2*math.pi*(i+o)/n),r*k*math.sin(2*math.pi*(i+o)/n),h*r)) for i in range(n)]
    ring(8,.56,.42); ring(8,.8,.27,.5); ring(16,1,.03); ring(16,1,-.02); ring(8,.55,-.52,.5); bm.verts.new((0,0,-1.1*r))
    bmesh.ops.convex_hull(bm,input=bm.verts); bmesh.ops.dissolve_limit(bm,angle_limit=.01,verts=bm.verts,edges=bm.edges); put(bm,m,(x,y,z),[math.radians(a) for a in tilt],bevel=.008*r,seg=1)
def bar(m,x,y,z,a=0,L=2.0,W=.86,H=.52): # слиток с вдавленной площадкой сверху
    bm=bmesh.new(); q=lambda k,h:[bm.verts.new((sx*(L/2-k),sy*(W/2-k),h)) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]
    R=[q(0,0),q(.12,H),q(.21,H),q(.25,H-.06)]; bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    for A,B in zip(R,R[1:]):
        for i in range(4): bm.faces.new((A[i],A[(i+1)%4],B[(i+1)%4],B[i]))
    put(bm,m,(x,y,z),(0,0,a),bevel=.035,seg=3)
def glow(loc,power,size): # отсвет на бока, обращённые к игроку
    d=bpy.data.lights.new('g','AREA'); d.size=size; d.energy=power; o=bpy.data.objects.new('g',d); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(-V(loc)).to_track_quat('-Z','Y').to_euler()
def bars(m): # три слитка горкой: у бронзы и стали слиток один
    studio(1.1); glow((-3.5,-6,-2.6),420,5); glow((4.5,-5,-1.5),260,4); t=math.radians(-30); c,s=math.cos(t),math.sin(t)
    for v,z,u in((-.4,-.7,0),(.4,-.7,.03),(0,-.17,-.03)): bar(m,u*c-v*s,u*s+v*c,z,t)
def diamonds(R): studio(1.15); brilliant(mat('diamond',('d8ecff',),.0,trans=1,ior=2.2),0,0,.3,1.6)
def coal(R): pick(); heap(R,mat('coal',('08090c','15171c','2a2d35'),.24,0,.35,2.5,9,coat=.6),HEAP)
def iron(R):
    m=mat('iron',('3a0f0a','6b1d10','96321a'),.7,0,.7,2.6,10,veins=(('4a4c54','8c9098'),.55,.32,.85)); pick(); rock(R,m,-.45,.0,-.05,1.2,11); rock(R,m,.85,-.25,-.45,.72,7); heap(R,m,[(-1.15,-.95,-.8,.34),(.15,-1.15,-.85,.3)])
def copper(R): # самородная медь: гладкая, яркая, с бирюзовой зеленью — не красный камень
    m=mat('copper',('e0662c','ff9450','ffbe8c'),.24,1,.2,2,6,veins=(('0c8a74','4fd8b4'),.575,.6,0)); pick()
    for a in((-.75,.05,-.2,.9),(.6,.1,-.3,.82),(-.05,-.7,-.6,.62),(-.05,.35,.5,.62),(1.3,-.65,-.8,.3),(-1.35,-.8,-.82,.32)): nugget(R,m,*a)
def tin(R): # кубы и ступени: не спутать с серебром
    m=mat('tin',('74838e','9aabb6','c0ced6'),.34,.7,.2,2,7); pick(1.05,1.6)
    for x,y,z,s,a in((-.55,.1,-.05,1.35,.62),(.55,.15,-.3,1.15,.95),(.1,-.65,-.6,.85,.45),(-.15,.35,.6,.82,1.0),(-1.3,-.35,-.65,.72,.9),(1.35,-.35,-.68,.62,.5),(.75,.2,.42,.5,.75)): cube(R,m,x,y,z,s,(R.uniform(-.07,.07),R.uniform(-.07,.07),a))
def silver(R): bars(mat('silver',('d6dce4','f0f4f8','ffffff'),.17,1,.012,2,5))
def gold(R): bars(mat('gold',('ffc42c','ffd450','ffe58c'),.17,1,.012,2,5))
def gems(R): # та же огранка, что у алмаза, камни помельче и цветные
    studio(.9); g=lambda n,c:mat(n,(c,),.0,trans=1,ior=1.75)
    brilliant(g('emerald','5cf0a4'),-.82,.6,.52,.92,(-14,-14,20)); brilliant(g('sapphire','6c9cff'),.84,.6,.48,.92,(-14,14,5)); brilliant(g('ruby','ff5a7c'),0,-.3,-.15,1.15)
ALL=dict(iron=iron,coal=coal,copper=copper,tin=tin,silver=silver,gold=gold,gems=gems,diamonds=diamonds)
SEED=dict(iron=3,coal=5,copper=4,tin=2,silver=6,gold=8,gems=1,diamonds=1)
if __name__=='__main__':
    out=os.path.abspath(sys.argv[1])
    for n in sys.argv[2:] or ALL:
        reset(); ALL[n](random.Random(SEED[n])); bpy.context.scene.render.filepath=f'{out}/{n}.png'; bpy.ops.render.render(write_still=True)
