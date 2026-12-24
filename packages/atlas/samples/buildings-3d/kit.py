# Набор деталей: сетка собирается по материалам, у каждой вершины свой оттенок и местные координаты.
import math, random
import numpy as np
from collections import defaultdict
R2=math.sqrt(2)
class Kit:
    def __init__(s,seed=1):
        s.r=random.Random(seed); s.v=defaultdict(list); s.f=defaultdict(list); s.c=defaultdict(list); s.l=defaultdict(list)
        s.M=[np.eye(4)]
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
        s.v[m].extend(map(tuple,w)); s.l[m].extend(map(tuple,a if loc is None else loc)); s.c[m].extend(t if isinstance(t,(list,tuple)) else [t]*len(a))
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
