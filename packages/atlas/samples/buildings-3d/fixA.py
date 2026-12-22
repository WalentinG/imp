# Лес, мясо, шерсть, руда: на уровне N ровно N строений, каждое новое выше прежних.
from recipes import *
R=(0,3.0,4.0,5.0,6.2)
MAT=dict(plum=('4a1c4c','a0528e',4,'noise',.55),verd=('1b4830','4b8c58',4,'noise',.55),azure=('1d4872','4c88ba',4,'noise',.5),madder=('741b12','b43c28',3,'cloth',.85),woad=('1d3a62','3d6ca4',3,'cloth',.85),weld=('ab7616','dbab3a',3,'cloth',.85),herb=('33532a','688a42',3,'cloth',.85),linen=('d3c9b0','f7efdc',3,'cloth',.85),blade=('b3bdc5','e4eaee',.9,'noise',.35))
DYE=('madder','weld','woad','linen','herb')
def wallcloth(k,side,w,d,h,cols,ln,L=None): # полотна с карниза вдоль стены
    L=L or (w if side=='y' else d); q=L/len(cols)
    with k.face(side,w,d):
        k.box('beam',0,.35,h-.12,L+.3,.16,.16)
        for i,c in enumerate(cols):
            a=-L/2+(i+.5)*q; n=8; vs=[(a+s*q*.4,.42+.06*math.sin(b*1.4+i),h-ln*b/n) for b in range(n+1) for s in(-1,1)]
            k.add(c,vs,[(2*b,2*b+1,2*b+3,2*b+2) for b in range(n)],1)
def F1(k,n):
    k.pad(R[n],'padwood')
    if n>=4:
        with k.at(1.5,4.2):
            k.shed(8,4.6,5.2,3.2,'honey','gold',4); k.push(0,.5,0); biglogs(k,4,.42,7); k.M.pop(); k.push(0,0,8.2); k.cupola(0,.8); k.M.pop()
    if n>=3:
        with k.at(-3.7,1.4): k.tower(2.3,6,2.3,'log','honey',crown=False,sh=False); k.push(0,-2,0); k.watermill(1.9); k.M.pop()
    if n>=2:
        with k.at(3 if n>3 else 2.1,.6 if n>3 else 2): k.shed(4,2.9,2.8,1.8,'honey','gold',2); [(k.push(0,y,0),k.boards(3.2,1.1,9),k.M.pop()) for y in(-.65,.65)]
    with k.at(*((0,0),(.5,.5),(-1.7,.6),(-.7,-1),(-.7,-1.2))[n]): k.cabin(3,2.5,1.9,1.7,'honey','log','gold')
    with k.at(*((0,0),(-1.7,-.9),(.1,-2.1),(2.2,-1.8),(2.3,-2.4))[n],45): biglogs(k,(0,3,4,4,5)[n],.33,2.4)
def F2(k,n):
    k.pad(R[n],'padwood')
    if n>=4:
        with k.at(-.9,4.4): k.hall(8,4.2,5.4,2.8,'brick','night',2,6,'iron','gable',False,False,dorm=False)
        with k.at(4.3,3.6): k.brickstack(10.5,1.05)
    if n>=3:
        with k.at(-3.8,.8,sc=1.2): headcrane2(k)
    if n>=2:
        with k.at(*((0,0),(0,0),(2,1.6),(2.5,1.9),(3.2,.9))[n]): k.barn(3.4,2.8,2.4,1.9,'brick','night','hay','iron')
    s=(0,1.25,1.4,1.55,1.75)[n]
    with k.at(*((0,0),(.2,.6),(-1.6,.3),(-.3,.2),(0,-.5))[n]): # пила под навесом
        k.push(-.3,.3,0); k.shed(3.4,2.6,3,1.4,'night','iron',2); k.M.pop()
        k.push(-1.45,-1.45,0,-45); k.box('beam',0,.3,0,s*2.5,.32,.6); k.box('beam',0,-.3,0,s*2.5,.32,.6); k.push(0,0,s*.95); k.saw(s,'blade'); k.M.pop(); k.M.pop()
    with k.at(*((0,0),(.2,-2.2),(-1.6,-2.5),(-.2,-2.8),(-.6,-3.5))[n],-45): k.rod('bark',(-1.5,0,.42),(1.5,0,.42),.42,n=16,cap='cut')
    if n>=2:
        with k.at(*((0,0),(0,0),(1.9,-1.3),(2.7,-1.5),(3.4,-2))[n],45): biglogs(k,4,.32,2.2)
def P1(k,n):
    k.pad(R[n])
    if n>=4:
        with k.at(1.2,4): k.bigbarn(7.4,5.2,3.9,4.4); k.push(0,0,8.1); k.cupola(0,.85); k.M.pop()
    if n>=3:
        with k.at(-3.6,2.2): k.silo(1.35,7)
    if n>=2:
        with k.at(*((0,0),(0,0),(-2.4,.9),(-2.5,-.3),(-2.9,-.6))[n]): k.silo(1.15,4.7)
    with k.at(*((0,0),(.2,.1),(1.1,-.2),(1.4,-.1),(1.8,-1))[n]): k.bigbarn(4.1,3.2,2.1,2.5)
    if n>=2:
        with k.at(*((0,0),(0,0),(-.9,-1.9),(-.6,-2.8),(-.8,-3.4))[n],sc=1.25): churns(k,(0,0,3,4,6)[n])
def rnd(k,r,h,t):
    k.lathe('white',[(r,0),(r,h)],28,1)
    for i in range(14): a=6.283*i/14; k.push(r*math.cos(a),r*math.sin(a),0,math.degrees(a)); k.box('beam',0,0,0,.2,.2,h); k.M.pop()
    k.lathe('beam',[(r+.06,h*.5),(r+.06,h*.5+.18)],28,1); k.lathe('thatch',[(r+.55,h-.5),(r+.5,h-.1),(r*.72,h+t*.4),(r*.34,h+t*.77),(.1,h+t)],28,1); k.lathe('madder',[(r*.36,h+t*.74),(r*.3,h+t*.84),(.1,h+t*1.03)],20,1); k.finial(0,0,h+t-.1,1.6)
    k.push(0,0,0,-45); k.push(0,-r+.02,0); k.face('y',.2,0); k.gate(0,min(1.9,r*.8),min(2.4,h*.74),True,'hay'); k.M.pop(); k.M.pop(); k.M.pop()
def P2(k,n):
    k.pad(R[n])
    if n>=4:
        with k.at(.6,4): rnd(k,3.3,4.6,4.8)
    if n>=3:
        with k.at(-3.7,1.4): rnd(k,1.6,5,2.8)
    if n>=2:
        with k.at(*((0,0),(0,0),(-1.9,.9),(3,1.4),(3.9,.6))[n]): rnd(k,1.5,3.1,2.6)
    with k.at(*((0,0),(.1,.2),(1.5,-.4),(-.1,-.5),(-.2,-1))[n]): rnd(k,1.75,2.1,2.4)
    with k.at(*((0,0),(-1.7,-1.5),(-1,-1.9),(2.2,-2),(2.6,-2.6))[n],sc=(0,.7,.85,.9,1)[n]): cheese(k,2 if n<3 else 3)
def H1(k,n):
    k.pad(R[n],'padstone')
    if n>=4:
        with k.at(.8,4.4): k.hall(8.4,4,6.4,2.8,'white','plum',2,6,'gold','hip',False,False,dorm=False,quoin=False); wallcloth(k,'y',8.4,4,6.1,('madder','linen','weld','woad','linen','herb','madder','weld'),4.4); wallcloth(k,'x',8.4,4,6.1,('woad','weld','madder'),4.4); k.push(0,0,9.1); k.cupola(0,.85,dome='gold'); k.M.pop()
    if n>=3:
        with k.at(-3.6,1.3): k.tower(2.2,6.4,2.2,'white','plum',crown=False,sh=False); wallcloth(k,'x',2.2,2.2,6.1,('madder','weld'),4.2); wallcloth(k,'y',2.2,2.2,6.1,('woad','linen'),4.2)
    if n>=2:
        with k.at(*((0,0),(0,0),(1.9,1.6),(2.4,1.7),(3.5,.7))[n]): k.shed(3.8,2.8,2.7,1.7,'plum','gold',2); [k.lathe(m,p,16,1,x,y,0) for x,y,c in((-1,-.4,'woad'),(.2,-.4,'madder'),(1.3,-.4,'weld')) for m,p in(('plank',[(.52,0),(.58,.75)]),(c,[(.5,.75),(.5,.78)]))]
    with k.at(*((0,0),(.7,.3),(-1.7,.1),(-.6,-.6),(-.5,-1.1))[n]): k.cottage(2.9,2.5,1.9,1.7,'white','plum',False,False,'gold','woad')
    with k.at(*((0,0),(-1.6,-.7),(.6,-1.6),(1.9,-1.7),(2.3,-2.6))[n],-45): k.banner(DYE[:3] if n<3 else DYE[:4],2.9,.66 if n<2 else .8)
def H2(k,n):
    k.pad(R[n],'padstone')
    def pile(q,w):
        for z in range(q):
            for a in range(q-z):
                for b in range(w): k.bale((a-(q-z-1)/2)*1.05,(b-(w-1)/2)*.75,z*.68,'wool',1,.7,.66)
    if n>=4:
        with k.at(.8,4.3): k.hall(8.4,4.2,6.4,2.8,'white','azure',3,6,'gold','hip',False,False,dorm=False,quoin=False); k.push(0,0,9.1); k.cupola(0,.95,dome='gold'); k.M.pop()
    if n>=3:
        with k.at(-3.6,1.3): k.tower(2.2,6.4,2.6,'white','azure',crown=False,sh=False)
    if n>=2:
        with k.at(*((0,0),(0,0),(1.9,1.6),(2.4,1.7),(3.5,.7))[n]): k.barn(3.9,2.9,2.4,2,'white','azure','wool','gold')
    with k.at(*((0,0),(.7,.4),(-1.7,.1),(-.6,-.6),(-.5,-1.1))[n]): k.cottage(2.9,2.5,1.9,1.7,'white','azure',False,False,'gold','woad')
    with k.at(*((0,0),(-1.7,-.8),(.4,-1.8),(1.7,-1.9),(2.4,-2.6))[n]): pile((0,2,3,3,4)[n],2)
def mineA(k,n):
    k.pad(R[n],'padcoal')
    if n>=4:
        with k.at(.7,4): k.furnace(4.3,8.4)
    if n>=3:
        with k.at(3.2 if n<4 else 4.6,1.9): k.brickstack(7.4,.9)
    if n>=2:
        with k.at(*((0,0),(0,0),(-2.1,1.1),(-3.2,1.3),(-3.9,1.3))[n],sc=1.1): k.headframe(4.8,1.6,wr=1.0)
    with k.at(*((0,0),(.1,.3),(1.4,.2),(.6,.3),(1.1,-1))[n]): k.furnace(2.35,3.5)
    with k.at(*((0,0),(-1.6,-.9),(-.8,-1.7),(-1.9,-1.6),(-1.8,-2.2))[n]): k.heap('orei',0,0,.75 if n<2 else 1.2,.9 if n<2 else 1.4,sz=.22)
    if n>=3:
        with k.at(2.4,-2.1,sc=1.4): k.minecart('coal')
def fr(k,h,w,r): # копёр буквой «А», лицом к зрителю
    k.push(0,0,0,-45); k.box('dark',0,0,0,w*1.1,1,.12); P=lambda x,y,t:(x*w*(1-.72*t),y*(1-.2*t),h*t)
    for y in(-.7,.7):
        for x in(-1,1): k.beam('madder',P(x,y,0),P(x,y,1),.32)
        for t in(.33,.66): k.beam('madder',P(-1,y,t),P(1,y,t),.22)
        for a,b in((0,.33),(.33,.66),(.66,1)): k.beam('madder',P(-1,y,a),P(1,y,b),.15); k.beam('madder',P(1,y,a),P(-1,y,b),.15)
    for x in(-1,1): 
        for t in(.33,.66): k.beam('madder',P(x,-.7,t),P(x,.7,t),.18)
    k.box('iron',0,0,h,w*.85,1.5,.2)
    for y in(-.4,.4):
        for x in(-1,1): k.beam('iron',(x*w*.35,y,h+.1),(0,y,h+r+.15),.18)
    k.push(0,0,h+r+.15); k.wheel(r,.3,'gold',False,14); k.M.pop(); k.rod('rope',(-r,0,h+r),(-.2,0,.1),.05); k.M.pop()
def mineB(k,n):
    k.pad(R[n],'padore')
    if n>=4:
        with k.at(.3,4): fr(k,8.8,3.1,2)
    if n>=3:
        with k.at(3.3 if n<4 else 4.5,1.9): k.brickstack(7.6,.9)
    if n>=2:
        with k.at(*((0,0),(0,0),(-1.9,1.3),(-3,1.4),(-3.6,1.3))[n]): k.hall(3.6,2.8,3.6,1.8,'brick','night',2,3,'iron','gable',False,False,dorm=False)
    with k.at(*((0,0),(.3,.3),(1.6,.1),(.7,.1),(1,-.9))[n]): fr(k,3.7,1.6,1.05)
    with k.at(*((0,0),(-1.6,-.9),(-.6,-1.8),(-1.6,-1.9),(-1.7,-2.4))[n]): k.heap('coal',0,0,.75 if n<2 else 1.2,.95 if n<2 else 1.4,sz=.22)
    if n>=3:
        with k.at(2.5,-1.9,sc=1.35): k.minecart('coal')
NEW=dict(F=(F1,F2),p=(P1,P2),h=(H1,H2),b=(mineA,mineB))
