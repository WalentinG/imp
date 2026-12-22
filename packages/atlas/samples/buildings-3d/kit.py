# Набор деталей: сетка собирается по материалам, у каждой вершины свой оттенок и местные координаты.
import math, random
import numpy as np
from collections import defaultdict
R2=math.sqrt(2)
class Kit:
    def __init__(s,seed=1):
        s.r=random.Random(seed); s.v=defaultdict(list); s.f=defaultdict(list); s.c=defaultdict(list); s.l=defaultdict(list)
        s.M=[np.eye(4)]; s.animals=[]; s.smoke=[]
    # --- преобразования
    def push(s,x=0,y=0,z=0,rot=0,sc=1,mat=None):
        if mat is None:
            a=math.radians(rot); c,n=math.cos(a)*sc,math.sin(a)*sc
            mat=np.array([[c,-n,0,x],[n,c,0,y],[0,0,sc,z],[0,0,0,1.]])
        s.M.append(s.M[-1]@mat); return s
    def __enter__(s): return s
    def __exit__(s,*a): s.M.pop()
    def at(s,u,v,rot=0,z=0,sc=1): # u вправо по экрану, v вглубь
        return s.push((u+v)/R2,(v-u)/R2,z,rot,sc)
    def world(s,p): return (s.M[-1]@np.array([*p,1.]))[:3]
    def add(s,m,vs,fs,tint=None,loc=None):
        t=tint if tint is not None else s.r.uniform(.86,1.12)
        b=len(s.v[m]); T=s.M[-1]; flip=np.linalg.det(T[:3,:3])<0
        a=np.asarray(vs,float); w=a@T[:3,:3].T+T[:3,3]
        s.v[m].extend(map(tuple,w)); s.l[m].extend(map(tuple,a if loc is None else loc)); s.c[m].extend([t]*len(a))
        for f in fs: s.f[m].append(tuple(b+i for i in (reversed(f) if flip else f)))
    # --- простые тела
    def box(s,m,x,y,z,a,b,c,tint=None,rot=0,taper=1):
        with s.push(x,y,z,rot):
            a/=2;b/=2;k=taper
            s.add(m,[(-a,-b,0),(a,-b,0),(a,b,0),(-a,b,0),(-a*k,-b*k,c),(a*k,-b*k,c),(a*k,b*k,c),(-a*k,b*k,c)],
              [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],tint)
    def beam(s,m,p,q,a=.12,b=None,tint=None):
        p,q=np.array(p,float),np.array(q,float); d=q-p; L=np.linalg.norm(d); d/=L
        up=np.array([0,0,1.]) if abs(d[2])<.95 else np.array([1.,0,0]); x=np.cross(up,d); x/=np.linalg.norm(x); y=np.cross(d,x); b=b or a
        vs=[p+x*i*a/2+y*j*b/2+d*L*k for k in(0,1) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]
        s.add(m,vs,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],tint)
    def rod(s,m,p,q,r=.1,r2=None,n=10,tint=None,cap=None):
        p,q=np.array(p,float),np.array(q,float); d=q-p; L=np.linalg.norm(d); d/=L; r2=r if r2 is None else r2
        up=np.array([0,0,1.]) if abs(d[2])<.95 else np.array([1.,0,0]); x=np.cross(up,d); x/=np.linalg.norm(x); y=np.cross(d,x)
        A=[2*math.pi*i/n for i in range(n)]
        vs=[c+(x*math.cos(a)+y*math.sin(a))*k for c,k in((p,r),(q,r2)) for a in A]
        t=tint if tint is not None else s.r.uniform(.86,1.12)
        s.add(m,vs,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],t)
        s.add(cap or m,vs[:n],[tuple(reversed(range(n)))],t); s.add(cap or m,vs[n:],[tuple(range(n))],t)
    def lathe(s,m,prof,n=20,tint=None,x=0,y=0,z=0):
        vs=[(x+r*math.cos(2*math.pi*i/n),y+r*math.sin(2*math.pi*i/n),z+h) for r,h in prof for i in range(n)]
        fs=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(prof)-1) for i in range(n)]
        fs+=[tuple(reversed(range(n))),tuple(range((len(prof)-1)*n,len(prof)*n))]
        s.add(m,vs,fs,tint)
    def ball(s,m,x,y,z,a,b=None,c=None,tint=None,n=10,rough=0):
        b=b or a;c=c or a;vs=[];k=6
        for j in range(k+1):
            p=math.pi*j/k
            for i in range(n):
                q=2*math.pi*i/n;g=1+s.r.uniform(-rough,rough)
                vs.append((x+a*g*math.sin(p)*math.cos(q),y+b*g*math.sin(p)*math.sin(q),z-c*g*math.cos(p)))
        s.add(m,vs,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(k) for i in range(n)],tint)
    # --- кровля: скат из отдельных черепиц
    def slope(s,m,A,B,C,D,tw=.3,tl=.42,kind='tile'):
        A,B,C,D=[np.array(p,float) for p in(A,B,C,D)]
        nrm=np.cross(B-A,D-A); 
        if np.linalg.norm(nrm)<1e-6: nrm=np.cross(B-A,C-A)
        nrm/=np.linalg.norm(nrm)
        if nrm[2]<0:nrm=-nrm
        s.add('under',[A-nrm*.03,B-nrm*.03,C-nrm*.03,D-nrm*.03,A-nrm*.13,B-nrm*.13,C-nrm*.13,D-nrm*.13],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],1)
        L=np.linalg.norm((D+C)/2-(A+B)/2); rows=max(2,round(L/tl)); ax=(B-A)/np.linalg.norm(B-A)
        for j in range(rows):
            t0,t1=j/rows,min(1,(j+1.25)/rows)
            l0,r0=A+(D-A)*t0,B+(C-B)*t0; l1,r1=A+(D-A)*t1,B+(C-B)*t1
            W=np.linalg.norm(r0-l0); n=max(1,round(W/tw)); sh=s.r.uniform(.93,1.06)
            for i in range(n):
                a=l0+(r0-l0)*(i/n); b=l0+(r0-l0)*((i+1)/n); up=(l1+(r1-l1)*.5)-(l0+(r0-l0)*.5)
                w1=np.linalg.norm(r1-l1); c=(a+b)/2
                # верх черепицы не вылезает за ребро ската
                f=(i+.5)/n; top=l1+(r1-l1)*f if w1>1e-6 else l1; h=W/n/2; h1=min(h,max(w1/n/2,h*.35))
                t=sh*s.r.uniform(.72,1.2)
                if kind=='tile':
                    k=5; vs=[]
                    for q,hh,lift in((c,h,.075),(top,h1,.0)):
                        for e in range(k):
                            g=math.pi*e/(k-1); vs.append(q-ax*math.cos(g)*hh*1.02+nrm*(math.sin(g)*hh*.75+lift))
                    s.add(m,vs,[(e,e+1,k+e+1,k+e) for e in range(k-1)]+[tuple(range(k-1,-1,-1))],t)
                else:
                    o=nrm*(.075+s.r.uniform(0,.03)); g=.96
                    vs=[c-ax*h*g+o,c+ax*h*g+o,top+ax*h1*g,top-ax*h1*g,c-ax*h*g,c+ax*h*g]
                    s.add(m,vs,[(0,1,2,3),(4,5,1,0)],t)
    def ridge(s,m,p,q,r=.12): s.rod(m,p,q,r,n=8,tint=1)
    def finial(s,x,y,z,k=1,m='gold'):
        s.lathe(m,[(.07*k,0),(.05*k,.12*k),(.13*k,.22*k),(.13*k,.32*k),(.04*k,.42*k),(.07*k,.5*k),(.001,.66*k)],10,1,x,y,z)
    ROOF=dict(tile=('tile',.3,.42,'tile'),slate=('slate',.3,.3,'flat'),shake=('shake',.27,.42,'flat'),green=('copper',.4,.55,'flat'),azure=('azure',.4,.55,'tile'),verd=('verd',.4,.55,'tile'),plum=('plum',.4,.55,'tile'),ochre=('ochre',.4,.55,'tile'),honey=('fresh',.42,.6,'flat'),night=('night',.42,.6,'flat'),snow=('snow',.5,.7,'flat'))
    def skin(s,name,*q):
        if name=='thatch':
            A,B,C,D=[np.array(p,float) for p in q]; n=np.cross(B-A,D-A) if np.linalg.norm(np.cross(B-A,D-A))>1e-6 else np.cross(B-A,C-A); n/=np.linalg.norm(n); n=n if n[2]>0 else -n
            for j in range(6): # слои соломы
                t,u=j/6,min(1,(j+1.3)/6); a,b,c,d=A+(D-A)*t,B+(C-B)*t,B+(C-B)*u,A+(D-A)*u
                s.add('thatch',[a+n*(.17+s.r.uniform(-.02,.02)),b+n*(.17+s.r.uniform(-.02,.02)),c+n*.1,d+n*.1,a-n*.02,b-n*.02,c-n*.02,d-n*.02],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],s.r.uniform(.85,1.1))
            return
        m,w,l,k=s.ROOF[name]; s.slope(m,*q,w,l,k)
    def gable(s,w,d,z,rh,roof='tile',o=.32,trim='gold'):
        a,b=w/2+o,d/2+o; e=z-rh*o/(d/2)
        s.skin(roof,(-a,-b,e),(a,-b,e),(a,0,z+rh),(-a,0,z+rh)); s.skin(roof,(a,b,e),(-a,b,e),(-a,0,z+rh),(a,0,z+rh))
        for x in(-a+.03,a-.03):
            for y in(-b,b): s.beam('beam',(x,y,e-.08),(x,0,z+rh-.08),.1,.2)
        s.ridge({'gold':'gold'}.get(trim,trim),(-a,0,z+rh+.07),(a,0,z+rh+.07),.09)
        if trim=='gold': s.finial(-a+.06,0,z+rh+.1,1.1); s.finial(a-.06,0,z+rh+.1,1.1)
    def hip(s,w,d,z,rh,roof='tile',o=.35,trim='gold',top=None):
        a,b=w/2+o,d/2+o; t=top if top is not None else max(0,(w-d)/2); y=0
        s.skin(roof,(-a,-b,z-.1),(a,-b,z-.1),(t,0,z+rh),(-t,0,z+rh)); s.skin(roof,(a,b,z-.1),(-a,b,z-.1),(-t,0,z+rh),(t,0,z+rh))
        s.skin(roof,(-a,b,z-.1),(-a,-b,z-.1),(-t,0,z+rh),(-t,0,z+rh)); s.skin(roof,(a,-b,z-.1),(a,b,z-.1),(t,0,z+rh),(t,0,z+rh))
        for i in(-1,1):
            for j in(-1,1): s.ridge({'tile':'ridge','slate':'iron','thatch':'thatch','shake':'beam','azure':'azure','verd':'verd','plum':'plum','ochre':'ochre','night':'iron','honey':'fresh','green':'copper'}.get(roof,'beam'),(i*a,j*b,z-.05),(i*t,0,z+rh+.05),.09)
        if t: s.ridge(trim,(-t,0,z+rh+.07),(t,0,z+rh+.07),.09)
        if trim=='gold':
            for i in({-1,1} if t else {1}): s.finial(i*t,0,z+rh+.08,1.2)
    def gambrel(s,w,d,z,rh,roof='tile',o=.3,trim='gold'):
        a=w/2+o; b=d/2+.22; m=d*.32; zm=z+rh*.62
        for q in(-1,1):
            p=[(-a,q*b,z-.1),(a,q*b,z-.1),(a,q*m,zm),(-a,q*m,zm)]; s.skin(roof,*(p if q<0 else [p[1],p[0],p[3],p[2]]))
            p=[(-a,q*m,zm),(a,q*m,zm),(a,0,z+rh),(-a,0,z+rh)]; s.skin(roof,*(p if q<0 else [p[1],p[0],p[3],p[2]]))
            for x in(-a+.03,a-.03): s.beam('beam',(x,q*b,z-.15),(x,q*m,zm-.08),.1,.2); s.beam('beam',(x,q*m,zm-.08),(x,0,z+rh-.08),.1,.2)
        s.ridge(trim,(-a,0,z+rh+.07),(a,0,z+rh+.07),.09)
        if trim=='gold': s.finial(-a+.06,0,z+rh+.1,1.1); s.finial(a-.06,0,z+rh+.1,1.1)
    # --- стены
    def face(s,side,w,d): # местные оси: вдоль стены, наружу, вверх
        if side=='y': m=np.array([[1,0,0,0],[0,-1,0,-d/2],[0,0,1,0],[0,0,0,1.]])
        elif side=='x': m=np.array([[0,-1,0,-w/2],[-1,0,0,0],[0,0,1,0],[0,0,0,1.]])
        return s.push(mat=m)
    def window(s,a,z,w=.55,h=.8,sh=True,fl=True,arch=False,shutter='shutter',trim='stone'):
        s.box(trim,a,.02,z-.1,w+.26,.14,h+.22,1); s.box('glow',a,.075,z,w,.08,h,1)
        s.box('frame',a,.12,z,.06,.05,h,1); s.box('frame',a,.12,z+h*.55,w,.05,.06,1)
        s.box(trim,a,.08,z-.16,w+.4,.24,.1,1.05)
        if sh:
            for q in(-1,1): s.box(shutter,a+q*(w*.75+.1),.12,z-.04,w*.46,.08,h+.08)
        if fl:
            s.box('beam',a,.24,z-.2,w+.1,.24,.16)
            for i in range(9): s.ball('leaf' if i%3==0 else 'flower',a+s.r.uniform(-.5,.5)*w,.27+s.r.uniform(-.06,.1),z+s.r.uniform(-.08,.06),.09,n=6)
    def door(s,a,w=.7,h=1.35,z=0,trim='stone',m='door'):
        s.box(trim,a,.02,z,w+.36,.18,h+.2,1.02); s.box(m,a,.08,z,w,.14,h)
        for i in(-1,0,1): s.box('beam',a+i*w*.31,.16,z,.03,.02,h,.5)
        s.box(trim,a,.25,z,w+.3,.4,.1); s.ball('gold',a+w*.3,.19,z+h*.5,.05,n=6)
    def gate(s,a,w=1.6,h=1.9,open_=True,fill='hay',m='door',z=0):
        s.box('beam',a,.03,z,w+.3,.12,h+.18); s.box('dark',a,.06,z,w,.1,h,1)
        if fill:
            for i in range(4): s.ball(fill,a+s.r.uniform(-.33,.33)*w,.1,z+.25+.28*(i%3),w*.22,.1,.24,n=8)
        s.box('glow',a,.09,z+h*.72,w*.3,.06,h*.16,1)
        if open_:
            for q in(-1,1):
                with s.push(a+q*w/2,.1,z,q*62): 
                    s.box(m,q*w*.24,0,0,w*.48,.09,h); s.beam('beam',(q*.04,.07,.15),(q*w*.44,.07,h-.15),.09,.05); 
                    s.box('beam',q*w*.24,.06,h*.8,w*.48,.05,.1); s.box('beam',q*w*.24,.06,.12,w*.48,.05,.1)
    def timbers(s,L,h,n=5,z=0,x=True):
        for i in range(n+1): s.box('beam',-L/2+.08+(L-.16)*i/n,.02,z,.15,.12,h)
        for q in(0,.5,1): s.box('beam',0,.03,z+q*(h-.14),L,.12,.14)
        if x:
            for i in(0,n-1): 
                a=-L/2+(L)*i/n; b=a+L/n; s.beam('beam',(a,.03,z+.05) if i==0 else (b,.03,z+.05),(b,.03,z+h-.05) if i==0 else (a,.03,z+h-.05),.12,.1)
    def quoins(s,w,d,h,m='stone',z=0):
        k=int(h/.32)
        for x in(-1,1):
            for y in(-1,1):
                if x>0 and y>0: continue
                for j in range(k):
                    a,b=(.52,.32) if j%2 else(.32,.52)
                    s.box(m,x*(w/2-a/2+.05),y*(d/2-b/2+.05),z+j*h/k,a,b,h/k-.03)
    def gwall(s,m,w,d,z,rh,t=.0):
        for q in(-1,1):
            x=q*(w/2-.1); vs=[(x+i,y,zz) for i in(-.1,.1) for y,zz in((-d/2,z),(d/2,z),(0,z+rh))]
            s.add(m,vs,[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)],1)
    def body(s,m,w,d,h,z=0,base='stone'):
        s.box(m,0,0,z,w,d,h,1)
        if base: s.box(base,0,0,z-.05,w+.16,d+.16,.34,.92)
    def scroll(s,d,z,rh,m='plaster'): # барочный щипец на левом торце
        prof=[]
        for i in range(25): # половина ширины по высоте: два завитка и круглая макушка
            t=i/24*1.2; q=.6-.5*t
            q+=.05*math.sin(t*2*math.pi/.6)
            if t>.86: q=.17*math.sqrt(max(0,1-((t-.86)/.34)**2))+.0
            prof.append((max(q,.0),t))
        pts=[(-a,b) for a,b in prof]+[(a,b) for a,b in prof[-2::-1]]
        n=len(pts); vs=[(x,a*d,b*rh+z) for x in(-.1,.1) for a,b in pts]
        s.add(m,vs,[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)],1)
        for i in range(n-1): s.beam('stone',(-.02,pts[i][0]*d,pts[i][1]*rh+z),(-.02,pts[i+1][0]*d,pts[i+1][1]*rh+z),.1,.34,1)
        s.finial(-.02,0,z+rh*1.18,.9)
    def stack(s,x,y,z,h=1.2,a=.42,m='plaster'):
        s.box(m,x,y,z,a,a,h,1); s.box('stone',x,y,z+h,a+.16,a+.16,.12); s.box('tile',x,y,z+h+.12,a,a,.16,1); s.box('dark',x,y,z+h+.28,a*.6,a*.6,.02)
    # --- готовые дома
    def cottage(s,w=3.4,d=2.7,h=1.9,rh=1.7,wall='plaster',roof='tile',fancy=True,flowers=True,trim='gold',shutter='shutter'):
        s.body(wall,w,d,h); s.gwall(wall,w,d,h,rh); s.quoins(w,d,h); s.gable(w,d,h,rh,roof,trim=trim)
        with s.face('x',w,d):
            s.door(-.62 if d>2.4 else -.4); s.window(.55,.72,.5,.75,fl=flowers,sh=d>2.4,shutter=shutter); s.window(0,h+.3,.36,.5,False,False)
        with s.face('y',w,d):
            for a in((-w*.26,w*.26) if w>2.6 else (0,)): s.window(a,.72,.52,.78,fl=flowers,shutter=shutter)
        if fancy:
            with s.push(-w/2-.3,0,0): s.scroll(d,h-.02,rh,wall)
            with s.face('x',w,d): 
                with s.push(0,.4,0): s.window(0,h+.32,.36,.55,False,False)
        s.stack(w*.22,.35,h+rh*.45,1.35)
    def barn(s,w=4.6,d=3.2,h=2.1,rh=2.1,wall='wattle',roof='tile',fill='hay',trim='gold',gate='x',shape='gable',n=6):
        s.body(wall,w,d,h); 
        if shape=='gable': s.gwall(wall,w,d,h,rh)
        else:
            for q in(-1,1):
                x=q*(w/2-.1);P=[(-d/2,h),(d/2,h),(d*.32,h+rh*.62),(0,h+rh),(-d*.32,h+rh*.62)]
                s.add(wall,[(x+i,a,b) for i in(-.1,.1) for a,b in P],[(0,1,2,3,4),(9,8,7,6,5)],1)
        getattr(s,shape)(w,d,h,rh,roof,trim=trim)
        with s.face('y',w,d): s.timbers(w,h,n); 
        with s.face('x',w,d):
            s.timbers(d,h,4)
            for a in(-.28,.28): s.beam('beam',(a*d,.03,h),(a*d*.25,.03,h+rh*.72),.12,.1)
            s.box('beam',0,.03,h+rh*.36,d*.62,.12,.13); s.box('dark',0,.05,h+rh*.42,.55,.1,.6)
        if gate:
            with s.face(gate,w,d): s.gate(0,min(1.7,(d if gate=='x' else w)*.5),h*.88,fill=fill)
    def tower(s,w=1.7,h=5.2,rh=1.7,wall='plaster',roof='tile',holes=False,trim='gold',win=True,crown=True,sh=True):
        s.body(wall,w,w,h); s.quoins(w,w,h)
        if crown:
            for q in range(5):
                for sd in('x','y'):
                    with s.face(sd,w,w): s.box('stone',-w/2+.12+q*(w-.24)/4,.12,h*.6,.14,.24,.26)
            s.box(wall,0,0,h*.6+.24,w+.36,w+.36,h*.4-.24,1); s.box('stone',0,0,h*.6+.2,w+.44,w+.44,.12)
        s.hip(w+(.36 if crown else 0),w+(.36 if crown else 0),h,rh,roof,trim=trim,top=0,o=.25)
        if win:
            o=.18 if crown else 0
            for sd in('x','y'):
                with s.face(sd,w,w):
                    s.window(0,h*.3,.4,.62,False,False)
                    with s.push(0,o,0): s.window(0,h*.72,.5,.8,sh,False)
        with s.face('x',w,w): s.door(0,.6,1.2)
    def round(s,r=1.1,h=4.4,rh=1.7,wall='stonew',roof='tile',trim='gold',win=2,taper=.92):
        s.lathe(wall,[(r*1.05,0),(r*1.03,.3),(r,.32),(r*taper,h)],28,1); 
        k=20
        for j in range(k):
            a,b=2*math.pi*j/k,2*math.pi*(j+1)/k; q=r*taper+.28; m,w,l,kd=s.ROOF.get(roof,s.ROOF['tile'])
            A,B=[(q*math.cos(t),q*math.sin(t),h-.08) for t in(a,b)]; s.slope(m,A,B,(0,0,h+rh),(0,0,h+rh),w,l,kd)
        s.lathe('stone',[(r*taper+.1,h-.24),(r*taper+.18,h-.02)],28,1)
        if trim=='gold': s.finial(0,0,h+rh-.1,1.5)
        for i in range(win):
            for ang in(-90,180):
                with s.push(0,0,0,ang+90): 
                    with s.push(mat=np.array([[1,0,0,0],[0,-1,0,-r*.96],[0,0,1,0],[0,0,0,1.]])): s.window(0,h*(.3+.4*i),.4,.62,False,False)
    def brickstack(s,h=6,r=.55,m='brick'): # заводская труба
        s.box('stone',0,0,0,r*2.7,r*2.7,.9,1); s.box(m,0,0,.9,r*2.4,r*2.4,.7,1)
        s.lathe(m,[(r,1.6),(r*.62,h)],16,1); s.lathe('stone',[(r*.7,h-.5),(r*.82,h-.42),(r*.82,h-.3),(r*.7,h-.22)],16,1)
        s.lathe('stone',[(r*.62,h),(r*.86,h+.12),(r*.86,h+.34),(r*.7,h+.36)],16,1); s.lathe('dark',[(r*.5,h+.36),(r*.5,h+.38)],12,1)
        s.smoke.append(tuple(s.world((0,0,h+.4))))
    # --- машины
    def wheel(s,r=1.7,t=.5,m='beam',pad=True,n=12): # колесо в плоскости xz, центр в начале
        for y in(-t/2,t/2):
            k=n*2
            for i in range(k):
                a,b=2*math.pi*i/k,2*math.pi*(i+1)/k; s.beam(m,(r*math.cos(a),y,r*math.sin(a)),(r*math.cos(b),y,r*math.sin(b)),.12,.22)
            for i in range(n//2):
                a=2*math.pi*i/(n//2)+.2; s.beam(m,(0,y,0),(r*math.cos(a),y,r*math.sin(a)),.1,.12)
        if pad:
            for i in range(n+4):
                a=2*math.pi*i/(n+4); c,q=math.cos(a),math.sin(a); s.beam('plank',((r-.22)*c,0,(r-.22)*q),((r+.2)*c,0,(r+.2)*q),t,.07)
        s.rod('iron',(0,-t/2-.25,0),(0,t/2+.3,0),.13)
    def watermill(s,r=1.8): # колесо в каменном лотке
        s.box('stone',0,-.55,0,r*2.7,.22,.55); s.box('stone',0,.55,0,r*2.7,.22,.55); s.box('water',0,0,0,r*2.7,.9,.34,1)
        for i in range(12): s.ball('foam',s.r.uniform(-.7,.9),s.r.uniform(-.35,.35),.36,.16,.12,.08,n=7)
        with s.push(0,0,r+.18): s.wheel(r,.7)
    def headframe(s,h=5.2,w=1.7,m='beam',roof=None,wr=.8): # копёр: четыре ноги, шкив наверху, подкос назад
        t=w*.42
        for x in(-1,1):
            for y in(-1,1): s.beam(m,(x*w*.8,y*w*.6,0),(x*t,y*t*.8,h),.22,.22)
        for k in(.3,.62,.95):
            a=w*.8+(t-w*.8)*k; b=w*.6+(t*.8-w*.6)*k
            for y in(-b,b): s.beam(m,(-a,y,h*k),(a,y,h*k),.16)
            for x in(-a,a): s.beam(m,(x,-b,h*k),(x,b,h*k),.16)
        for k,l in((.0,.3),(.3,.62)):
            f=lambda q:(w*.8+(t-w*.8)*q,w*.6+(t*.8-w*.6)*q)
            a,b=f(k),f(l); s.beam(m,(-a[0],-a[1],h*k),(b[0],-b[1],h*l),.12); s.beam(m,(a[0],-a[1],h*k),(-b[0],-b[1],h*l),.12)
            s.beam(m,(-a[0],a[1],h*k),(-b[0],-b[1],h*l),.12); s.beam(m,(-a[0],-a[1],h*k),(-b[0],b[1],h*l),.12)
        for y in(-t*.8,t*.8): s.beam(m,(w*2.1,y,0),(t*.5,y,h*.94),.22)
        s.box('plank',0,0,h-.05,w*1.25,w*1.05,.12)
        with s.push(0,0,h+wr*.75): s.wheel(wr,.2,'iron',False,12)
        for y in(-.3,.3): s.beam(m,(-.3,y,h),(0,y,h+wr*.8),.13); s.beam(m,(.3,y,h),(0,y,h+wr*.8),.13)
        s.rod('rope',(-wr,0,h+wr*.7),(-wr*.6,0,.2),.035); s.rod('rope',(wr*.8,0,h+wr*1.1),(w*2.4,0,.8),.035)
        if roof:
            for x in(-1,1):
                for y in(-1,1): s.beam(m,(x*w*.6,y*w*.5,h),(x*w*.6,y*w*.5,h+wr*2),.12)
            with s.push(0,0,h+wr*2): s.gable(w*1.2,w,0,.7,roof,o=.2)
    def portal(s,w=1.9,h=2,rock=True,m='stone',roof='tile'): # устье штольни
        if rock:
            for i in range(26):
                a=s.r.uniform(0,math.pi); q=s.r.uniform(.6,1.9); s.ball('rock',math.cos(a)*q*1.15,.9+s.r.uniform(0,1.2),math.sin(a)*q*1.1+.1,s.r.uniform(.5,.9),n=7,rough=.22)
            for i in range(9): s.ball('rock',s.r.choice((-1,1))*s.r.uniform(1.2,2),.1+s.r.uniform(-.2,.5),.15,s.r.uniform(.25,.5),n=7,rough=.22)
        s.box('dark',0,.3,0,w,.6,h,1)
        for q in(-1,1): s.box('beam',q*w/2,-.15,0,.28,.4,h)
        s.box('beam',0,-.15,h,w+.8,.45,.32); s.box('beam',0,-.05,h+.34,w+.3,.3,.2)
        for q in(-1,1): s.beam('beam',(q*w/2,-.2,h*.62),(q*w*.2,-.2,h),.14)
        s.box('glow',.55*w/2,-.38,h*.66,.2,.16,.3,1); s.box('iron',.55*w/2,-.38,h*.66+.3,.26,.2,.07)
        for q in(-1,1): s.box('beam',q*1.25,-1.35,0,.2,.2,h+.35)
        with s.push(0,-.55,h+.35,90): s.gable(1.9,2.7,0,1.25,roof,o=.3,trim='gold' if roof=='tile' else 'iron'); s.gwall('plaster' if roof=='tile' else 'brick',1.7,2.6,0,1.15)
        for q in(-.28,.28): s.beam('iron',(q,.2,.05),(q,-2.1,.05),.07)
        for i in range(6): s.box('beam',0,-.2-i*.36,0,1,.16,.05)
    # --- мелочи достатка
    def cart(s,load='sack',k=1):
        with s.push(sc=k):
            s.box('plank',0,0,.55,1.7,.95,.1)
            for y in(-.48,.48): s.box('plank',0,y,.6,1.75,.07,.42)
            for x in(-.85,.85): s.box('plank',x,0,.6,.07,.95,.42)
            for x in(-.5,.5):
                for y in(-.62,.62):
                    with s.push(x,y,.42): s.wheel(.4,.07,'beam',False,12)
            s.beam('beam',(-.8,0,.5),(-1.9,0,.18),.09); s.load(load,0,0,1,1.4,.75,.42)
    def minecart(s,ore='coal'):
        s.box('iron',0,0,.3,1.25,.85,.62,taper=1.18); 
        for x in(-.38,.38):
            for y in(-.42,.42):
                with s.push(x,y,.2): s.rod('iron',(0,-.05,0),(0,.05,0),.2,n=12)
        s.heap(ore,0,0,.68,.35,z=.86)
    def load(s,m,x,y,z,a,b,h):
        if m in('sack','cotton'):
            for i in range(7): s.ball(m,x+s.r.uniform(-.4,.4)*a,y+s.r.uniform(-.35,.35)*b,z+s.r.uniform(-.05,.3),.27,.22,.24,n=9)
        else: s.heap(m,x,y,a*.5,h,z=z-.1,ry=b*.5)
    def heap(s,m,x,y,r,h,z=0,ry=None,n=None,sz=None): # куча кусками
        ry=ry or r; n=n or int(60*max(1,r)); s.lathe(m,[(r*.9,0),(r*.55,h*.55),(.05,h*.9)],12,.8,x,y,z) if ry==r else s.ball(m,x,y,z+h*.1,r*.85,ry*.85,h*.75,.8)
        for i in range(n):
            a=s.r.uniform(0,6.3); q=math.sqrt(s.r.random()); g=sz or s.r.uniform(.09,.17)*max(.8,min(1.4,r))
            s.ball(m,x+math.cos(a)*q*r,y+math.sin(a)*q*ry,z+h*(1-q)*.92+.04,g,n=6,rough=.25,tint=s.r.uniform(.6,1.4))
    def logs(s,L=2.6,r=.24,base=4,m='bark'):
        for j in range(base):
            for i in range(base-j):
                k=s.r.uniform(-.12,.12); s.rod(m,(-L/2+k,(i-(base-j-1)/2)*r*2.03,r+j*r*1.76),(L/2+k,(i-(base-j-1)/2)*r*2.03,r+j*r*1.76),r*s.r.uniform(.92,1.03),n=12,cap='cut')
        for x in(-L*.3,L*.3):
            for q in(-1,1): s.box('beam',x,q*(base*r+.08),0,.12,.12,r*3)
    def boards(s,L=2.4,w=1.1,n=6):
        for j in range(n):
            for i in range(4): s.box('fresh',s.r.uniform(-.06,.06),(i-1.5)*w/4,.12+j*.15,L,w/4-.03,.1)
            if j<n-1:
                for x in(-L*.35,L*.35): s.box('beam',x,0,.22+j*.15,.1,w,.05)
        for x in(-L*.35,L*.35): s.box('beam',x,0,0,.14,w,.12)
    def barrel(s,x=0,y=0,z=0,k=1,m='plank'):
        s.lathe(m,[(.26*k,0),(.33*k,.28*k),(.33*k,.48*k),(.26*k,.78*k)],14,None,x,y,z)
        for h in(.14,.58): s.lathe('iron',[(.315*k,h*k),(.33*k,(h+.07)*k)],14,1,x,y,z)
    def sacks(s,n=4,m='sack'):
        for i in range(n):
            x=(i-(n-1)/2)*.46; h=s.r.uniform(.55,.66); s.lathe(m,[(.2,0),(.27,.12),(.25,h*.6),(.1,h*.85),(.07,h*.9),(.14,h)],10,None,x,s.r.uniform(-.12,.12),0)
    def crate(s,x=0,y=0,z=0,a=.7,fill=None,rot=0):
        with s.push(x,y,z,rot):
            s.box('plank',0,0,0,a,a,a*.72)
            for q in(-1,1):
                for h in(.02,a*.58): s.box('fresh',0,q*a*.5,h,a+.06,.05,.12); s.box('fresh',q*a*.5,0,h,.05,a+.06,.12)
            if fill:
                for i in range(12): s.ball(fill,s.r.uniform(-.36,.36)*a,s.r.uniform(-.36,.36)*a,a*.74,.11,n=6,rough=.2)
    def fence(s,pts,h=.75,m='plank'):
        for g,(p,q) in enumerate(zip(pts,pts[1:])):
            p,q=np.array(p,float),np.array(q,float); L=np.linalg.norm(q-p); n=max(1,round(L/.95))
            for i in range(1 if g else 0,n+1): 
                c=p+(q-p)*i/n; s.box(m,c[0],c[1],0,.12,.12,h+.12)
            for z in(.32,h): s.beam(m,(*p,z),(*q,z),.06,.12)
    def bale(s,x,y,z=0,m='cotton',a=.95,b=.62,c=.6,rot=0):
        with s.push(x,y,z,rot):
            s.box(m,0,0,0,a,b,c,1); s.ball(m,0,0,c*.8,a*.42,b*.42,c*.32,1)
            for q in(-.28,.28): s.box('rope',q*a,0,-.005,.06,b+.05,c+.03)
    def cloth(s,cols,L=2.6,h=1.7): # сукно на сушильной раме
        for x in(-L/2,L/2): s.box('beam',x,0,0,.13,.13,h+.1)
        s.beam('beam',(-L/2,0,h),(L/2,0,h),.1); n=len(cols); w=L/n
        for i,c in enumerate(cols):
            k=6; vs=[(-L/2+(i+.06+.88*a/k)*w,.05*math.sin(a*1.7+i),z) for z in(h,.35) for a in range(k+1)]
            s.add(c,vs,[(a,a+1,k+2+a,k+1+a) for a in range(k)],1)
    def flag(s,h=2,c='red',w=1.1):
        s.rod('fresh',(0,0,0),(0,0,h),.045,n=6); s.ball('gold',0,0,h+.05,.09,n=8); k=8
        vs=[(w*.707*a/k,-w*.707*a/k+.09*math.sin(a*1.1)*(a/k),z-.05*a/k) for z in(h-.06,h-.7) for a in range(k+1)]
        s.add(c,vs,[(a,a+1,k+2+a,k+1+a) for a in range(k)],1)
    def clock(s,z,r=.4):
        for y,m,q in((.05,'gold',r),(.09,'plaster',r*.82)): s.rod(m,(0,0,z),(0,y+.02,z),q,n=20,tint=1)
        s.beam('dark',(0,.13,z),(0,.13,z+r*.6),.05); s.beam('dark',(0,.13,z),(r*.4,.13,z),.05)
    def cupola(s,z,r=.55,h=1.1,x=0,y=0,dome='copper'):
        with s.push(x,y,z):
            s.box('plaster',0,0,-.5,r*1.9,r*1.9,.5,1); s.box('stone',0,0,0,r*2.1,r*2.1,.1)
            for i in range(8):
                a=math.pi/4*i; s.rod('plaster',(r*.8*math.cos(a),r*.8*math.sin(a),.1),(r*.8*math.cos(a),r*.8*math.sin(a),h),.1,n=8,tint=1)
            s.lathe('dark',[(r*.5,.1),(r*.5,h)],10,1); s.lathe('stone',[(r*1.05,h),(r*1.12,h+.12)],16,1)
            s.lathe(dome,[(r*1.05,h+.12),(r*1.02,h+.4),(r*.72,h+.75),(r*.25,h+.98),(.05,h+1.1)],16,1); s.finial(0,0,h+1.05,1.1)
    def palm(s,h=3.2,x=0,y=0):
        p=np.array([x,y,0.]);
        for i in range(6): q=p+np.array([.07*i*.4,.03,h/6]); s.rod('bark',p,q,.15-.012*i,.14-.012*i,n=8); p=q
        for i in range(11):
            a=i*2*math.pi/11+s.r.uniform(-.15,.15); L=s.r.uniform(1.2,1.6); d=np.array([math.cos(a),math.sin(a),0]); n=np.array([-d[1],d[0],0]); vs=[];k=6
            for j in range(k+1):
                t=j/k; c=p+d*L*t+np.array([0,0,.5*math.sin(t*2.2)-.95*t*t]); w=.24*math.sin(math.pi*min(1,t*.9+.12)); vs+=[c-n*w-np.array([0,0,w*.6]),c,c+n*w-np.array([0,0,w*.6])]
            s.add('palm',vs,[q for j in range(k) for q in((j*3,j*3+1,j*3+4,j*3+3),(j*3+1,j*3+2,j*3+5,j*3+4))])
    def fir(s,x,y,h=3,m='fir'):
        s.rod('bark',(x,y,0),(x,y,h*.3),.12)
        for i in range(5):
            r=h*.3*(1-i*.17); z=h*(.14+.165*i); n=13; vs=[(x+r*s.r.uniform(.78,1.1)*math.cos(6.283*k/n),y+r*s.r.uniform(.78,1.1)*math.sin(6.283*k/n),z-s.r.uniform(0,.15)) for k in range(n)]+[(x,y,z+h*.3)]
            s.add(m,vs,[(k,(k+1)%n,n) for k in range(n)],s.r.uniform(.7,1.2))
    def animal(s,name,u,v,h): s.animals.append((name,(u+v)/R2,(v-u)/R2,h))

    # --- срубы, навесы, большие дома
    def cabin(s,w=3.2,d=2.6,h=1.9,rh=1.4,roof='shake',m='log',trim='beam',gate=False,stack=True,win=True,z=0):
        with s.push(0,0,z):
            s.box('dark',0,0,0,w-.2,d-.2,h,1); n=round(h/.27); r=h/n/2
            for j in range(n):
                for q in(-1,1):
                    e=.22; s.rod(m,(-w/2-e,q*(d/2-(.06 if j==n-1 else 0)),r+j*2*r),(w/2+e,q*(d/2-(.06 if j==n-1 else 0)),r+j*2*r-(.05 if j==n-1 else 0)),r*1.0,cap='cut'); e=.22 if j<n-1 else -.05; s.rod(m,(q*w/2,-d/2-e,2*r+j*2*r),(q*w/2,d/2+e,2*r+j*2*r),r*1.08,cap='cut')
            k=round(rh/.27)
            for j in range(k):
                y=d/2*(1-(j+1)/k)+.02
                for q in(-1,1): s.rod(m,(q*w/2,-y,h+r+j*2*r),(q*w/2,y,h+r+j*2*r),r*1.05,cap='cut')
            s.gable(w,d,h,rh,roof,o=.42,trim=trim)
            with s.face('x',w,d):
                with s.push(0,.14,0):
                    if gate: s.gate(0,d*.5,h*.86,fill=gate if isinstance(gate,str) else None)
                    else: s.door(-.5,trim='beam'); s.window(.6,.75,.45,.6,False,False,trim='beam')
            if win:
                with s.face('y',w,d):
                    with s.push(0,.14,0):
                        for a in(-w*.24,w*.24): s.window(a,.75,.5,.65,True,False,trim='beam')
            if stack: s.box('stonew',w*.2,.3,h+rh*.4,.55,.55,1.35,1); s.box('stone',w*.2,.3,h+rh*.4+1.35,.7,.7,.13)
    def shed(s,w=3.6,d=2.4,h=1.9,rh=1,roof='shake',trim='beam',n=3,floor=False):
        for i in range(n+1):
            for q in(-1,1):
                x=-w/2+.1+(w-.2)*i/n; s.box('beam',x,q*(d/2-.1),0,.17,.17,h); s.beam('beam',(x,q*(d/2-.1),h-.5),(x+(.4 if i<n else -.4),q*(d/2-.1),h),.1)
        for q in(-1,1): s.box('beam',0,q*(d/2-.1),h-.1,w,.16,.16)
        if floor: s.box('plank',0,0,0,w+.2,d+.2,.2)
        s.gable(w,d,h,rh,roof,o=.35,trim=trim)
    def hall(s,w=6,d=3.4,h=3.8,rh=2.2,wall='plaster',roof='tile',floors=2,n=5,trim='gold',kind='hip',fl=True,sh=False,quoin=True,portal=True,dorm=True,wm='stone',arch=False):
        s.body(wall,w,d,h); 
        if quoin: s.quoins(w,d,h,wm)
        s.box(wm,0,0,h-(.2 if kind=='hip' else .42),w+(.3 if kind=='hip' else .12),d+(.3 if kind=='hip' else .12),.2)
        if floors>1: s.box(wm,0,0,h/floors-.12,w+.14,d+.14,.14)
        if kind=='gable': s.gwall(wall,w,d,h,rh)
        getattr(s,kind)(w,d,h+.05,rh,roof,trim=trim) if kind!='hip' else s.hip(w,d,h+.05,rh,roof,trim=trim)
        fh=h/floors
        for side,L,k in(('y',w,n),('x',d,max(2,round(n*d/w)))):
            with s.face(side,w,d):
                for f in range(floors):
                    for i in range(k):
                        a=-L/2+L*(i+.5)/k
                        if f==0 and portal and ((side=='y' and i==k//2 and k%2) or (side=='x' and k==3 and i==1)): s.door(a,min(.9,L/k*.55),fh*.7,trim=wm); continue
                        s.window(a,f*fh+fh*.26,min(.55,L/k*.5),fh*(.5 if floors>1 else .42),sh,fl and f==1,trim=wm)
        if dorm:
            for i in range(2):
                with s.push((i-.5)*w*.45,-d*.33,h+.1):
                    s.box(wall,0,0,0,.8,.9,.9,1); s.face('y',.8,.9); s.window(0,.2,.4,.6,False,False); s.M.pop()
                    with s.push(0,0,.9,90): s.gable(.9,.8,0,.45,roof,o=.14,trim='beam')
    def portico(s,w=3,h=2.8,n=4,m='plaster'): # колоннада по местной грани
        s.box('stone',0,.6,-.02,w+.4,1.3,.25)
        for i in range(n): 
            with s.push(-w/2+.2+(w-.4)*i/(n-1),.98,.2): s.lathe(m,[(.2,0),(.2,.12),(.15,.16),(.13,h-.5),(.21,h-.42),(.21,h-.3)],14,1)
        s.box(m,0,.62,h-.12,w+.3,1.1,.34); vs=[(x,y,z) for y in(.1,1.2) for x,z in((-w/2-.25,h+.22),(w/2+.25,h+.22),(0,h+1.05))]
        s.add(m,vs,[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)],1); s.rod('gold',(0,1.18,h+.52),(0,1.26,h+.52),.2,n=16,tint=1)
    def palisade(s,pts,h=1.5):
        for p,q in zip(pts,pts[1:]):
            p,q=np.array(p,float),np.array(q,float); L=np.linalg.norm(q-p); n=round(L/.24)
            for i in range(n):
                c=p+(q-p)*(i+.5)/n; hh=h*s.r.uniform(.94,1.05); s.rod('log',(*c,0),(*c,hh),.13,n=7); s.rod('cut',(*c,hh),(*c,hh+.24),.13,.01,n=7)
    def stilts(s,w,d,h):
        for x in(-1,0,1):
            for y in(-1,1): s.box('beam',x*w*.45,y*d*.42,0,.2,.2,h)
        for x in(-1,0): s.beam('beam',(x*w*.45,-d*.42,.1),((x+1)*w*.45,-d*.42,h),.1)
        s.box('plank',0,0,h,w+.5,d+.5,.16)
    def rack(s,m='hide',n=2): # шкуры на рамах
        for i in range(n):
            with s.push(i*1.15-(n-1)*.57,0,0):
                for x in(-.48,.48): s.rod('fresh',(x,0,0),(x,.12,1.5),.05,n=6)
                for z in(.2,1.4): s.rod('fresh',(-.56,.05,z),(.56,.05,z),.05,n=6)
                P=[(-.3,.3),(0,.38),(.3,.3),(.25,.6),(.36,.85),(.2,1.2),(.08,1.3),(-.08,1.3),(-.2,1.2),(-.36,.85),(-.25,.6)]
                s.add(m,[(x,.02,z) for x,z in P],[tuple(range(len(P)))])
    def press(s,h=4.4): # винтовой хлопковый пресс с длинными рычагами
        for x in(-.7,.7): s.beam('beam',(x*1.25,0,0),(x,0,h*.8),.26)
        s.box('beam',0,0,h*.8,1.9,.36,.32); s.box('plank',0,0,0,1.15,1,1.25); s.box('cotton',0,0,1.2,1,.85,.2,1)
        s.rod('fresh',(0,0,1.3),(0,0,h),.17); 
        for i in range(9): s.rod('beam',(0,0,1.6+i*.3),(0,0,1.68+i*.3),.23)
        with s.push(0,0,h,0): s.gable(1.5,1.3,0,.7,'shake',o=.1,trim='beam')
        for q in(-1,1): s.beam('fresh',(0,0,h-.05),(q*2.7,-q*.5,.5),.16)
    def hang(s,m='tobacco',w=3,z=1.7,n=12,y=0,h=.9): # связки под крышей
        s.rod('beam',(-w/2,y,z),(w/2,y,z),.05,n=6)
        for i in range(n):
            x=-w/2+(i+.5)*w/n; s.lathe(m,[(.03,0),(.13,.15),(.15,h*.55),(.05,h)],7,None,x,y,z-h)
    def dish(s,m,x=0,y=0,r=.55): s.lathe('plank',[(r,0),(r*1.12,.18)],14,None,x,y,0); s.lathe(m,[(r*.98,.16),(r*.6,.45),(.03,.72)],14,1,x,y,0)
    def cane(s,n=16,h=1.6):
        for i in range(n):
            a=s.r.uniform(0,6.3); q=s.r.uniform(0,.3); s.rod('cane',(math.cos(a)*q,math.sin(a)*q,0),(math.cos(a)*q*1.9,math.sin(a)*q*1.9,h*s.r.uniform(.85,1.1)),.055,n=6)
            s.beam('palm',(math.cos(a)*q*1.9,math.sin(a)*q*1.9,h),(math.cos(a)*q*3.2,math.sin(a)*q*3.2,h+.35),.1,.03)
        s.lathe('rope',[(.4,h*.42),(.4,h*.52)],10,1)
    def tent(s,w=2.6,d=2.2,h=2,m='white'):
        s.add(m,[(-w/2,-d/2,0),(w/2,-d/2,0),(w/2,d/2,0),(-w/2,d/2,0),(-w/2,0,h),(w/2,0,h)],[(0,1,5,4),(2,3,4,5),(1,2,5)],1)
        s.add('dark',[(-w/2+.05,-d*.3,0),(-w/2+.05,d*.3,0),(-w/2+.05,0,h*.8)],[(0,1,2)],1)
        for q in(-1,1): s.add(m,[(-w/2,q*d/2,0),(-w/2,q*d*.16,0),(-w/2,0,h)],[(0,1,2)],.95); s.rod('rope',(-w/2,q*d*.4,h*.2),(-w/2-.7,q*d*.7,0),.025,n=5)
        s.rod('fresh',(-w/2-.05,0,0),(-w/2-.05,0,h+.3),.06); s.rod('fresh',(-w/2-.3,0,h),(w/2+.2,0,h),.05)

    # --- крупные предметы
    def pad(s,r,m='padsand',u=0,v=0): # двор с рваным мягким краем
        n=40; s.add(m,[((u+v)/R2,(v-u)/R2,.02)]+[((u+v)/R2+r*1.25*math.cos(6.2832*i/n),(v-u)/R2+r*1.25*math.sin(6.2832*i/n),.02) for i in range(n)],[(0,1+i,1+(i+1)%n) for i in range(n)],1,[(0,0,0)]+[(1.25*math.cos(6.2832*i/n),1.25*math.sin(6.2832*i/n),0) for i in range(n)])
    def saw(s,r,m='steel'): # пильный диск в плоскости xz, лицом к зрителю
        n=28; vs=[(0,y,0) for y in(-.06,.06)]
        for y in(-.06,.06):
            for i in range(n*2): a=math.pi*i/n; q=r*(1.1 if i%2 else .93); vs.append((q*math.cos(a),y,q*math.sin(a)))
        k=n*2; s.add(m,vs,[(0,2+i,2+(i+1)%k) for i in range(k)]+[(1,2+k+(i+1)%k,2+k+i) for i in range(k)]+[(2+i,2+k+i,2+k+(i+1)%k,2+(i+1)%k) for i in range(k)],1)
        s.rod('gold',(0,-.2,0),(0,.2,0),r*.2,n=16,tint=1); s.rod('red',(0,-.09,0),(0,.09,0),r*.42,n=20,tint=1)
    def crystal(s,h,r=.4,dx=0,dy=0,m='gem',x=0,y=0,z=-.1):
        n=6; ax=np.array([dx,dy,1.]); ax/=np.linalg.norm(ax); a=np.cross(ax,[1,0,.01]); a/=np.linalg.norm(a); b=np.cross(ax,a); o=np.array([x,y,z]); off=s.r.uniform(0,1)
        ring=lambda t,q:[o+ax*t+(a*math.cos(off+6.283*i/n)+b*math.sin(off+6.283*i/n))*q for i in range(n)]
        for i in range(n): # каждая грань своего тона
            R=[ring(0,r*.8),ring(h*.72,r),]; T=o+ax*h; j=(i+1)%n; t=s.r.uniform(.7,1.35)
            s.add(m,[R[0][i],R[0][j],R[1][j],R[1][i],T],[(0,1,2,3),(3,2,4)],t)
    def druse(s,k,m='gem',n=7): # друза
        for i in range(n):
            a=6.283*i/n+s.r.uniform(-.3,.3); q=.0 if i==0 else s.r.uniform(.35,.7)*k; h=(2.3 if i==0 else s.r.uniform(.9,1.6))*k
            s.crystal(h,(.42 if i==0 else s.r.uniform(.2,.32))*k,math.cos(a)*(.05 if i==0 else .5),math.sin(a)*(.05 if i==0 else .5),m,math.cos(a)*q,math.sin(a)*q)
        for i in range(7): a=6.283*i/7; s.ball('rock',math.cos(a)*.8*k,math.sin(a)*.8*k,.05,.42*k,.38*k,.3*k,n=7,rough=.25)
    def loaf(s,x,y,h=1.6,r=.5,z=0): # сахарная голова
        s.lathe('sugar',[(r,0),(r,.08*h),(r*.72,.45*h),(r*.42,.8*h),(r*.22,.95*h),(.02,h)],18,1,x,y,z); s.lathe('blue',[(r*1.03,0),(r*1.0,.16*h)],18,1,x,y,z)
    def tipi(s,r=1.6,h=3.6,cols=('hide','red','hide','dark')):
        n=18; z=[0,.16,.28,.72,1]; 
        for j in range(4):
            a,b=z[j],z[j+1]; vs=[(r*(1-t*.94)*math.cos(6.283*i/n),r*(1-t*.94)*math.sin(6.283*i/n),h*t) for t in(a,b) for i in range(n)]
            s.add(cols[j] if j<3 else cols[3],vs,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],1)
        for i in range(8): a=6.283*i/8+.2; s.rod('fresh',(r*.1*math.cos(a),r*.1*math.sin(a),h*.9),(-r*.28*math.cos(a),-r*.28*math.sin(a),h*1.24),.055,n=6)
        A=math.radians(225); P=lambda t,o:((r*(1-t*.94)+.04)*math.cos(A+o),(r*(1-t*.94)+.04)*math.sin(A+o),h*t); s.add('dark',[P(0,-.3),P(0,.3),P(.42,0)],[(0,1,2)],1)
        for i in range(n):
            if i%2: a=6.283*i/n; q=r*(1-.5*.94)+.03; s.ball('yellow',q*math.cos(a),q*math.sin(a),h*.5,.13,n=6)
    def stall(s,w=3,d=2.2,h=2,cols=('red','white'),n=8,rh=.9): # торговый навес в полоску
        for x in(-1,1):
            for y in(-1,1): s.rod('fresh',(x*w/2,y*d/2,0),(x*w/2,y*d/2,h),.09,n=8)
        for i in range(n):
            a,b=-w/2-.2+(w+.4)*i/n,-w/2-.2+(w+.4)*(i+1)/n; c=cols[i%len(cols)]
            for q in(-1,1):
                s.add(c,[(a,q*(d/2+.35),h-.12),(b,q*(d/2+.35),h-.12),(b,0,h+rh),(a,0,h+rh)],[(0,1,2,3)],1)
                s.add(c,[(a,q*(d/2+.35),h-.12),(b,q*(d/2+.35),h-.12),((a+b)/2,q*(d/2+.38),h-.5)],[(0,1,2)],1)
            if i==0: s.add('white',[(a,-d/2-.35,h-.12),(a,d/2+.35,h-.12),(a,0,h+rh)],[(0,1,2)],1)
        for x in(-w/2-.2,w/2+.2): s.ball('gold',x,0,h+rh+.08,.14,n=8)
    def onion(s,r=1.4,m='gold',z=0,h=1): s.lathe(m,[(r*.92,0),(r*1.1,.32*r*h),(r*1.12,.62*r*h),(r*.95,1.0*r*h),(r*.6,1.4*r*h),(r*.25,1.75*r*h),(.05,2.2*r*h)],28,1,0,0,z); s.finial(0,0,z+2.1*r*h,1.3)
    def kiln(s,r=1.3,h=2,m='brick',fire=True): # печь-улей с огнём
        s.lathe(m,[(r*1.06,0),(r*1.06,.3),(r,.32),(r*.97,h*.45),(r*.75,h*.78),(r*.36,h*.98),(r*.3,h*1.12)],24,1); s.lathe('dark',[(r*.24,h*1.12),(r*.24,h*1.13)],10,1)
        s.smoke.append((*s.world((0,0,h*1.2)),r*.8))
        for ang in((225,) if fire else ()):
            with s.push(0,0,0,ang+90):
                s.box('stone',0,-r*.9,0,r*.85,.6,h*.5); s.box('fire',0,-r*.9-.27,0,r*.5,.1,h*.34,1); s.fire(0,-r*.9-.36,0,r*.3)
    def fire(s,x,y,z,k=.4):
        for i in range(7): s.lathe('fire' if i%2 else 'fire2',[(k*.3,0),(k*.34,k*.3),(.02,k*s.r.uniform(.9,1.8))],7,1,x+s.r.uniform(-.5,.5)*k,y+s.r.uniform(-.3,.1)*k,z)
    def furnace(s,w=2.8,h=5,m='stonew'): # домна: пламя в устье и над колошником
        s.box(m,0,0,0,w*1.15,w*1.15,.5,1); s.box(m,0,0,.4,w,w,h,1,taper=.66); 
        for z in(.33,.66): 
            q=w*(1-.34*z)+.1; s.box('iron',0,0,.4+h*z,q,q,.2)
        q=w*.66; s.box('brick',0,0,h+.4,q+.35,q+.35,.5,1); s.lathe('fire',[(q*.33,h+.7),(q*.33,h+.95)],14,1); s.fire(0,0,h+.9,q*.5)
        for sd in 'xy':
            with s.face(sd,w,w): s.box('brick',0,.05,.3,w*.62,.3,w*.62); s.box('fire',0,.14,.3,w*.42,.18,w*.46,1); s.fire(0,.25,.3,w*.16)
        with s.face('x',w,w): s.box('fire',0,1.1,.03,.34,1.9,.12,1)
        s.smoke.append((*s.world((0,0,h+1.7)),w*.5))
    def banner(s,cols,h=5,w=.75): # длинные полотна на высокой раме
        L=len(cols)*w; 
        for x in(-L/2-.1,L/2+.1): s.box('beam',x,0,0,.24,.24,h+.3); s.finial(x,0,h+.3,1)
        for z in(h,.75*h): s.beam('beam',(-L/2-.35,.05 if z<h else 0,z),(L/2+.35,.05 if z<h else 0,z),.18)
        for i,c in enumerate(cols):
            k=10; x0=-L/2+(i+.06)*w; ln=h-.45-s.r.uniform(0,.5); vs=[(x0+.88*w*a,-.13-.07*math.sin(b*1.3+i*2),h+.08-ln*b/k) for b in range(k+1) for a in(0,1)]
            s.add(c,vs,[(2*b,2*b+1,2*b+3,2*b+2) for b in range(k)],1)
    def bigbarn(s,w=5.4,d=3.8,h=2.5,rh=3,wall='barnred',roof='night',trim='white'): # большой амбар с белой каймой
        s.box(wall,0,0,0,w,d,h,1)
        for q in(-1,1):
            x=q*(w/2-.1);P=[(-d/2,h),(d/2,h),(d*.32,h+rh*.62),(0,h+rh),(-d*.32,h+rh*.62)]; s.add(wall,[(x+i,a,b) for i in(-.1,.1) for a,b in P],[(0,1,2,3,4),(9,8,7,6,5)],1)
        s.gambrel(w,d,h,rh,roof,trim='iron')
        x=-w/2-.36; b=d/2+.2; m=d*.32
        for q in(-1,1): s.beam(trim,(x,q*b,h-.12),(x,q*m,h+rh*.6),.16,.3,1); s.beam(trim,(x,q*m,h+rh*.6),(x,0,h+rh),.16,.3,1)
        with s.face('x',w,d):
            g=d*.52
            for a in(-d/2+.12,d/2-.12): s.box(trim,a,.03,0,.24,.12,h,1)
            s.box(trim,0,.03,0,g+.4,.14,h*.95,1); s.box('barnred',0,.08,0,g,.14,h*.86,1)
            for a,b_ in((0,1),(-1,0)): 
                s.beam(trim,(a*g/2,.18,.05),(b_*g/2,.18,h*.84),.15,.1,1); s.beam(trim,(b_*g/2,.18,.05),(a*g/2,.18,h*.84),.15,.1,1)
            s.box(trim,0,.16,0,.14,.08,h*.86,1); s.box(trim,0,.04,h+rh*.3,1.05,.12,1.05,1); s.box('glow',0,.08,h+rh*.3+.14,.76,.12,.76,1); s.box(trim,0,.13,h+rh*.3+.14,.08,.1,.76,1)
        with s.face('y',w,d):
            for a in(-w/2+.12,w/2-.12): s.box(trim,a,.03,0,.24,.12,h,1)
            for a in(-w*.28,0,w*.28): s.box(trim,a,.03,.7,.9,.12,1.15,1); s.box('glow',a,.08,.84,.62,.1,.86,1); s.box(trim,a,.13,.84,.08,.08,.86,1)
    def silo(s,r=1,h=5,m='white',roof='tile',band='iron'):
        s.lathe(m,[(r,0),(r,h)],24,1); [s.lathe(band,[(r+.03,h*z),(r+.05,h*z+.02),(r+.05,h*z+.12),(r+.03,h*z+.14)],24,1) for z in(.1,.32,.54,.76)]
        s.lathe(dict(tile='barnred',azure='azure',green='copper',night='night').get(roof,roof),[(r+.16,h),(r*1.02,h+r*.45),(r*.62,h+r*.85),(.1,h+r*1.08)],24,1); s.finial(0,0,h+r*1.02,1.2)
    def sail4(s,r,m='white',w=.8): # крылья лицом к зрителю, плоскость xz
        s.rod('beam',(0,-.5,0),(0,1.4,0),.18); s.ball('gold',0,-.5,0,.26)
        for i in range(4):
            a=math.radians(38)+i*math.pi/2; c,q=math.cos(a),math.sin(a); P=lambda t,o:(c*r*t-q*o,-.3,q*r*t+c*o)
            s.beam('beam',(0,-.3,0),P(1,0),.16); s.add(m,[P(.2,.06),P(1,.06),P(1,w),P(.2,w)],[(0,1,2,3)],1)
            for t in(.2,.4,.6,.8,1): s.beam('beam',P(t,0),P(t,w+.03),.07)
            s.beam('beam',P(.2,w),P(1,w),.08)
