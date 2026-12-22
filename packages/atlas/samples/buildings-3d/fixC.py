from recipes import *
R=(0,3.0,4.0,5.0,6.2)
def fluff(k,r,h): # гора хлопка россыпью
    k.lathe('cotton',[(r*.98,.0),(r*.92,h*.3),(r*.68,h*.62),(r*.35,h*.84),(.05,h*.93)],20,1)
    for i in range(int(90*r)):
        a=k.r.uniform(0,6.283); q=math.sqrt(k.r.random()); g=k.r.uniform(.15,.27); k.ball('cotton',math.cos(a)*q*r,math.sin(a)*q*r,max(g*.8,h*(1-q**1.6)*.93),g,n=8,rough=.12,tint=k.r.uniform(.9,1.08))
def bshed(k,w,d,h,rh):
    k.shed(w,d,h,rh,'azure','gold')
    for x in range(int((w-.5)//1.25)):
        for y in(-.45,.45): 
            for z in(0,.78): k.bale((x-((w-.5)//1.25-1)/2)*1.25,y,z,'cotton',1.15,.84,.76)
def C1(k,n):
    k.pad(R[n],'padred')
    if n>=4:
        with k.at(.6,4): k.hall(7.4,4,5.8,2.4,'white','azure',2,5,'gold','hip',False,False,dorm=False,quoin=False); k.face('y',7.4,4); k.portico(6.6,5.2,6); k.M.pop(); k.push(0,0,8); k.cupola(0,1,dome='gold'); k.M.pop()
    if n>=3:
        with k.at(-3.7,1): k.push(sc=1.5); k.press(4.4); k.M.pop()
    if n>=2:
        with k.at(-1.2 if n<3 else -.9,1.8 if n<4 else -1.2,sc=1 if n<4 else .9): k.barn(3.6,3,2.8,2.2,'white','azure','cotton') 
    with k.at(.3 if n<2 else 1.7 if n<4 else 2.4,.4 if n<2 else -.6): bshed(k,3.6,2.7,2.3,1.7)
    with k.at(-1.3 if n<2 else .1 if n<4 else .6,-1.2 if n<2 else -2.4 if n<4 else -3.4): bales(k,(0,2,2,3,3)[n],2)
def ginhouse(k,w=3.6,d=3,h=2.6,r=1.6): # хлопкоочистка: колесо на торце, лицом к зрителю слева
    k.barn(w,d,h,1.9,'brick','night',None,'gold',gate='y')
    with k.push(-w/2-.6,.1,r+.1,90): k.wheel(r,.4,'red',False,14)
    k.box('stone',-w/2-.6,.1,0,.5,.9,r*.75); k.rod('iron',(-w/2-1,.1,r+.1),(-w/2+.2,.1,r+.1),.17)
def C2(k,n):
    k.pad(R[n],'padred')
    if n>=4:
        with k.at(-.8,4.1): k.hall(7.8,3.8,6.6,2,'brick','night',3,6,'gold','gable',False,False,dorm=False)
        with k.at(4.7,3): k.brickstack(10,1.05)
    if n>=3:
        with k.at(-3.9,1.4): k.tower(2.3,5.8 if n<4 else 6.4,2.2,'brick','night',sh=False)
    if n>=2:
        with k.at(2.4 if n<4 else 3.4,1.6 if n<4 else .1): k.barn(3.2,2.8,3.3,2,'brick','night','cotton')
    with k.at(.5 if n<2 else -.5,.5 if n<2 else .3 if n<4 else -.4): ginhouse(k)
    with k.at(.3 if n<2 else 1,-1.9 if n<2 else -2.4 if n<4 else -3): fluff(k,(0,1.05,1.3,1.6,1.8)[n],(0,1.1,1.4,1.8,2.1)[n])
    if n>=3:
        with k.at(-2.2,-2.6): fluff(k,1.1,1.2)
def market(k,w,d,h,rh,roof,wall):
    k.box(wall,0,0,0,w,d,h,1); k.box('white',0,0,h-.25,w+.25,d+.25,.25,1); k.hip(w,d,h,rh,roof)
    for sd,L in(('x',d),('y',w)):
        m=max(2,round(L/1.5))
        with k.face(sd,w,d):
            for i in range(m):
                a=-L/2+L*(i+.5)/m; ww=L/m*.62; hh=h*.62
                k.box('white',a,.02,0,ww+.26,.14,hh+.1,1); k.rod('white',(a,-.05,hh),(a,.09,hh),ww/2+.13,n=20,tint=1)
                k.box('dark',a,.07,0,ww,.12,hh,1); k.rod('dark',(a,0,hh),(a,.14,hh),ww/2,n=20,tint=1); k.box('glow',a,.11,.9,ww*.8,.1,hh*.6,1)
def I1(k,n): # колониальный рынок
    k.pad(R[n])
    if n>=4:
        with k.at(1,3.8): 
            market(k,7,4.2,4,2.2,'tile','plastery')
        with k.at(-2.9,4,0): # часовая башня
            w=2.5; k.box('plastery',0,0,0,w,w,9,1); [k.box('white',0,0,z,w+.3,w+.3,.28,1) for z in(4,6.3,8.9)]
            for sd in 'xy':
                with k.face(sd,w,w): k.clock(7.6,.85); k.window(0,4.8,.7,1,False,False,trim='white'); k.window(0,2,.7,1.1,False,False,trim='white')
            k.hip(w,w,9.2,2.4,'green',top=0,o=.35)
    if n>=3:
        with k.at(-3.7,.9 if n<4 else .4): k.stall(3,2.6,3.3 if n<4 else 2.8,('teal','white'),6,1.1)
    if n>=2:
        with k.at(2.5 if n<4 else 3.3,.8 if n<4 else -.1): k.stall(3.2,2.6,2.6,('yellow','white'),6,1.1)
    with k.at(.4 if n<2 else -.7,1 if n<2 else 1.4 if n<4 else -.1): k.stall(3.2,2.5,2.2,('red','white'),6,1)
    with k.at(-.3 if n<2 else -.5,-1.1 if n<2 else -1.9 if n<4 else -2.7): cones(k,(0,3,3,5,6)[n],.8 if n<2 else .95)
def tree(k,q,c):
    with k.push(sc=q):
        k.rod('bark',(0,0,0),(.1,.05,1.6),.2,.14); [k.ball('leaf',x,y,z,r,r,r*.85,n=11,rough=.12) for x,y,z,r in((0,0,2.4,1),(.65,.2,2,.7),(-.6,-.3,2.1,.75),(.1,-.65,2,.7),(-.1,.4,3,.65))]
        for i in range(30): a=k.r.uniform(0,6.28); p=k.r.uniform(-.5,1); r=1.22*math.sqrt(1-p*p*.8); k.ball(c,r*math.cos(a),r*math.sin(a),2.35+p*1.1,.17,n=6)
def I2(k,n): # пряный сад и белая асьенда
    k.pad(R[n])
    if n>=4:
        with k.at(.5,3.9):
            market(k,7.8,4.2,5.6,2,'tile','white')
            with k.push(-1.6,0,6.4): k.box('white',0,0,0,2.2,2.2,3.2,1); [(k.face(sd,2.2,2.2),k.window(0,1.5,.9,1.2,False,False,trim='stone'),k.M.pop()) for sd in 'xy']; k.hip(2.2,2.2,3.2,1.5,'tile',top=0)
    if n>=3:
        with k.at(-3.8,1.2): k.tower(2.2,5.2,1.8,'white','tile',crown=False,sh=False)
        with k.at(4.2 if n>3 else 3.6,-1.2 if n>3 else -.9): tree(k,1.3 if n<4 else 1.1,'orange')
    if n>=2:
        with k.at(1.9,1.4 if n<4 else .3): k.shed(3.8,3,2.6,1.8,'tile','gold'); [k.dish(S5[i],(i-1)*1.1,-.4,.55) for i in range(3)]
    with k.at(.7 if n<2 else -1.1,.9 if n<2 else .8 if n<4 else -.5): k.cabin(2.8,2.4,1.9,1.9,'thatch','fresh',stack=False)
    with k.at(-1.6 if n<2 else -3,.5 if n<2 else -.9): tree(k,1.25,'orange')
    if n>=2:
        with k.at(.9 if n<4 else 1.6,-1.7 if n<4 else -2.3): tree(k,1,'red')
    with k.at(-.3 if n<2 else -1.1,-1.8 if n<2 else -2.5 if n<4 else -3.3): cones(k,3,.55 if n<2 else .7)
def rackL(k,u,v):
    with k.at(u,v,-45,sc=1.35): k.rack('furl',2)
def N1(k,n):
    k.pad(R[n],'padsnow')
    if n>=4:
        with k.at(.4,3.7): k.tipi(3.4,8,('madder','oat','hide','umber'))
    if n>=3:
        with k.at(-3.8,1.2): k.tipi(2,5.4,('umber','oat','hide','madder'))
    if n>=2:
        with k.at(-.9 if n<3 else 3.9 if n>3 else -.4,1.5 if n<4 else .5): k.tipi(1.8,4.6,('indigo','oat','hide','umber'))
    with k.at(.2 if n<2 else 1.6 if n<4 else 1.2,.3 if n<2 else -.5): k.tipi(1.7 if n>1 else 1.8,4,('madder','oat','hide','indigo'))
    u,v=((0,0),(-1.6,-1.2),(-.4,-2),(-.2,-2.4),(-.6,-3))[n]
    with k.at(u,v): k.fire(0,0,.1,.5); [k.rod('bark',(math.cos(a)*.5,math.sin(a)*.5,.1),(0,0,.2),.1) for a in(0,1.2,2.5,3.8,5)]
    if n>=2: rackL(k,-2.4 if n>2 else -2.5,-1.3)
def N2(k,n):
    k.pad(R[n],'padsnow')
    def bh(h,w,f=None):
        k.box('dark',0,0,0,w-.2,w-.2,h,1); m=int(h/.4)
        for j in range(m):
            z=.2+j*.4; e=w/2+(.45 if z>h*.55 else 0)
            for q in(-1,1): k.rod('log',(-e-.25,q*e,z),(e+.25,q*e,z),.21,cap='cut'); k.rod('log',(q*e,-e-.25,z+.2),(q*e,e+.25,z+.2),.21,cap='cut')
        e=w+.9
        for sd in 'xy':
            with k.face(sd,e+.3,e+.3): k.window(0,h*.68,.7,.7,False,False,trim='red')
        with k.face('x',w+.5,w+.5): k.door(0,.75,1.3,trim='beam')
        k.hip(e,e,h+.1,w*.8,'snow',top=0,o=.45)
        if f: k.push(0,0,h+w*.8); k.flag(2.6,f,2); k.M.pop()
    if n>=4:
        with k.at(.4,3.9,sc=1.5): bh(5.2,2.8,'red')
        for a,b in((-5,-1.2),(1.2,5)):
            with k.at(0,-3.6,-45): k.palisade([(a,0),(b,0)],1.9)
    if n>=3:
        with k.at(-3.8,1.2): bh(5.4,1.9,'indigo')
    if n>=2: # длинный склад мехов
        with k.at(-.9 if n<3 else -.6 if n<4 else 3.9,1.7 if n<4 else .6,sc=1 if n<4 else .85): k.cabin(3.8,2.8,2.6,2.2,'snow',gate='fur',stack=True)
    with k.at(.1 if n<2 else 2 if n<4 else .7,.2 if n<2 else -.4 if n<4 else -.6): bh(3 if n<3 else 3.2,2)
    if n>=2:
        with k.at(-1.6,-1.9): [k.bale((i%2)*1.2-.6,(i//2%2)*.9-.45,(i//4)*.75,'furl' if i%2 else 'fur',1.1,.8,.72) for i in range(5)]
    else:
        with k.at(-1.6,-1): k.bale(0,0,0,'fur'); k.bale(0,0,.65,'furl')
def tripod(k,h,r): # тренога с блоком над кристаллом
    for a in(45,165,285): a=math.radians(a); k.beam('beam',(r*math.cos(a),r*math.sin(a),0),(0,0,h),.24)
    for t in(.45,):
        P=[(r*(1-t)*math.cos(math.radians(a)),r*(1-t)*math.sin(math.radians(a)),h*t) for a in(45,165,285)]; [k.beam('beam',P[i],P[(i+1)%3],.13) for i in(0,1,2)]
    with k.push(0,0,h-.1,-45): k.wheel(.5,.2,'iron',False,10)
def scaffold(k,w,h): # леса вокруг: стойки, настилы, лестницы
    L=int(h//2)
    for x in(-1,0,1):
        for y in(-1,0,1):
            if (x,y)==(0,0): continue
            k.box('beam',x*w/2,y*w/2,0,.2,.2,h if not(x<0 or y<0) or x*y<0 else h*.72)
    for j in range(1,L+1):
        z=j*2-.4
        for q in(-1,1):
            if q<0 and z>h*.72: continue
            k.box('fresh',0,q*w/2,z,w+.5,.7,.14); k.box('fresh',q*w/2,0,z,.7,w+.5,.14); 
        a,b=(-w/2,0) if j%2 else(0,-w/2)
        if z<h*.72: k.beam('fresh',(a,-w/2-.2,z-1.9),(b,-w/2-.2,z),.12)
def cryst(k,q,n=6):
    k.druse(q,n=n)
def D1(k,n):
    k.pad(R[n],'padred')
    if n>=4:
        with k.at(.4,3.8): k.druse(3.6,n=7); scaffold(k,5.4,6.2)
    if n>=3:
        with k.at(-3.7 if n<4 else -4.5,1.4 if n<4 else 0): k.headframe(6,2,wr=1.2)
    if n>=2:
        with k.at(-1.5 if n<3 else -.3 if n<4 else 3.9,1.7 if n<4 else .5): k.barn(3.2,2.7,2.3,1.8,'adobel','tile','gem')
    with k.at(0 if n<2 else 1.8 if n<4 else 1.1,.1 if n<2 else -.5 if n<4 else -1.5): k.druse(1.35,n=6); tripod(k,4.4,2.1)
    if n>=2:
        with k.at(-1.6 if n<4 else -2.2,-1.7 if n<4 else -2.1,sc=1.4): k.cart('gem') if n>2 else k.crate(0,0,0,1.1,'gem',10)
def D2(k,n):
    k.pad(R[n],'padred')
    def bl(w,d,h,z=0,m='adobe',c='teal'):
        k.push(0,0,z); k.box(m,0,0,0,w,d,h,1,taper=.93); k.box(c,0,0,h,w*.97,d*.97,.22,1)
        for i in range(int(w/.8)+1): k.box(m,-w*.45+i*w*.9/int(w/.8),-d*.45,h+.2,.4,.4,.4)
        for i in range(1,int(d/.8)+1): k.box(m,-w*.45,-d*.45+i*d*.9/int(d/.8),h+.2,.38,.4,.41)
        for sd,L in(('x',d),('y',w)):
            with k.face(sd,w*.96,d*.96): [(k.box(c,a,.02,h*.35,.72,.12,1.1,1),k.box('glow',a,.06,h*.35+.1,.46,.12,.85,1)) for a in((0,) if L<2.4 else(-L*.25,L*.25))]
        k.M.pop()
    if n>=4:
        with k.at(.4,3.8): bl(6.6,5.2,3.2); bl(4.6,3.6,2.7,3.4,'adobel'); bl(2.7,2.2,2.2,6.3); k.push(0,0,8.7); k.crystal(2.8,.85,z=0); k.M.pop()
    if n>=3:
        with k.at(-3.8,1.2): bl(2,2,6); k.push(0,0,6.2); k.crystal(1.7,.52,z=0); k.M.pop()
    if n>=2:
        with k.at(-.9 if n<3 else -.4 if n<4 else 4,1.7 if n<4 else .5): bl(3,2.5,3.4 if n<4 else 3,0,'adobel')
    with k.at(.1 if n<2 else 1.9 if n<4 else .9,.3 if n<2 else -.4): bl(3,2.6,2.3); k.push(0,0,2.5); k.crystal(1.8,.52,z=0); k.M.pop()
    if n>=2:
        with k.at(-1.6,-1.9): k.druse(.95,n=6)
NEW=dict(c=(C1,C2),i=(I1,I2),n=(N1,N2),d=(D1,D2))

MAT=dict(gem=('2f9fd8','b4f2ff',.5,'noise',.12),madder=('74241a','a8472e',3,'cloth',.85),indigo=('24405e','44688a',3,'cloth',.85),umber=('4a3120','7a5636',3,'cloth',.85),oat=('b8a27c','e2d2ae',3,'cloth',.9),red=('8c1a10','c23a24',3,'cloth',.8),teal=('1a5a5c','3a9a94',3,'cloth',.8),yellow=('b8801a','e8b440',3,'cloth',.8),orange=('b8560e','ea8a2a',3,'cloth',.8))
