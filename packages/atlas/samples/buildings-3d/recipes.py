# Уровень N: N крупных предметов. У каждого ресурса свой цвет и своя форма; общих домиков нет.
import math
from kit import Kit
R=(0,3.3,4.3,5.2,6.3)
def biglogs(k,b,r=.36,L=3): k.logs(L,r,b)
def F1(k,n): # водяная пила: медовое дерево
    k.pad(R[n],'padwood')
    if n>=4:
        with k.at(1.6,3.6): 
            k.shed(6.6,4,4.6,2.6,'honey','gold',3)
            with k.push(0,0,0): biglogs(k,4,.4,5.6)
    if n>=2:
        with k.at(-2.6,2.2,sc=1.0 if n<3 else 1.2):
            k.cabin(3.4,3,3.4,2.2,'honey','log','gold',stack=False)
    if n>=3:
        with k.at(-3.6,-1.1): k.watermill(2.3)
    with k.at(1.2 if n>1 else 0,-.6 if n>1 else 0,45): biglogs(k,(0,4,4,5,5)[n],.4,3)
    if n>=4:
        with k.at(4.6,-.4,45): biglogs(k,5,.4,3)
    if n>=2:
        with k.at(3.4 if n<4 else .2,.9 if n<4 else -3.6): k.boards(2.4,1.5,7)
def F2(k,n): # паровая лесопилка: стальной диск
    k.pad(R[n],'padwood')
    if n>=4:
        with k.at(-2.2,4.2): k.hall(6.6,3.6,4.4,2.4,'fresh','night',2,5,'iron','gable',False,False,dorm=False)
        with k.at(3.4,4.4): k.brickstack(9.5,1)
    if n>=3:
        with k.at(-4,.6): k.push(sc=1.15); headcrane2(k); k.M.pop()
    s=(0,1.5,1.7,2,2.5)[n]
    with k.at(.6 if n>1 else 0,.9): k.box('beam',0,.35,0,s*2.7,.4,.5); k.box('beam',0,-.35,0,s*2.7,.4,.5); k.push(0,0,s*.95,-22); k.saw(s); k.M.pop()
    if n>=2:
        with k.at(3.9,.4,45): biglogs(k,4 if n<4 else 5,.36,2.8)
    with k.at(.2 if n>1 else -.2,-1.9,-45): k.rod('bark',(-1.9,0,.5),(1.9,0,.5),.5,n=16,cap='cut')
    if n>=3:
        with k.at(-2,-2.9): k.boards(2.6,1.5,6)
def headcrane2(k):
    from recipes_old import headcrane; headcrane(k)
def P1(k,n): # большой красный амбар и белые башни
    k.pad(R[n])
    if n>=4:
        with k.at(.6,3.9): k.bigbarn(7.2,5,3.6,4.2); k.push(0,0,7.6); k.cupola(0,.75); k.M.pop()
        with k.at(5,1.2): k.silo(1.15,5.6)
    if n>=3:
        with k.at(-3.9,2.2): k.silo(1.25,6.4)
    if n>=2:
        with k.at(-3.1,-.4 if n>2 else .8): k.silo(1.05,4.2)
    with k.at(.4 if n<2 else 1.1,-.5 if n>3 else .2): k.bigbarn(4.4,3.3,2.1,2.5)
    if n>=3:
        with k.at(-.9,-3): k.push(sc=1.3); churns(k,6); k.M.pop()
def churns(k,n):
    from recipes_old import churns as c; c(k,n)
def P2(k,n): # сыроварня: круглые соломенные амбары
    k.pad(R[n])
    def rnd(r,h,t):
        k.lathe('white',[(r,0),(r,h)],28,1)
        for i in range(12): a=6.283*i/12; k.box('beam',r*math.cos(a),r*math.sin(a),0,.2,.2,h)
        k.lathe('beam',[(r+.06,h*.5),(r+.06,h*.5+.18)],28,1); k.lathe('thatch',[(r+.55,h-.45),(r+.5,h-.1),(r*.7,h+t*.42),(r*.32,h+t*.78),(.1,h+t)],28,1); k.finial(0,0,h+t-.1,1.6)
        with k.push(0,0,0,-45): k.push(0,-r+.02,0); k.face('y',.2,0); k.gate(0,r*.75,h*.72,True,'hay'); k.M.pop(); k.M.pop()
    if n>=4:
        with k.at(.4,3.9): rnd(3.1,3.8,4.4)
        with k.at(4.6,.9): cheese(k,4)
    if n>=3:
        with k.at(-3.9,1): rnd(1.7,3,2.9)
    with k.at(.9 if n>1 else .3,-.6 if n>1 else 0): rnd(1.75,2.1,2.4)
    if n>=2:
        with k.at(-1.9,-1.9): cheese(k,3)
def cheese(k,n):
    for i in range(n): 
        for x,y in((-.6,.6),(.6,-.6))[:2 if i<n-1 else 1]: k.lathe('yellow' if (i+(x>0))%2 else 'orange',[(.62,0),(.72,.12),(.72,.42),(.62,.54)],18,1,x*(1 if i<n-1 else 0),y*(1 if i<n-1 else 0),i*.55)
C=('red','yellow','blue','greenc','orange','teal','purple','white')
def H1(k,n): # красильня: высокие полотна всех цветов
    k.pad(R[n],'padstone')
    if n>=4:
        with k.at(.2,4,-45): k.banner(C[:7],8.6,1.15)
        with k.at(4.5,.9,-45): k.banner(('blue','yellow','red'),5.2,.85)
    if n>=3:
        with k.at(-3.6,1.2,-45): k.banner(('purple','orange','teal'),6,.9)
    with k.at(0 if n<2 else 1,1.2,-45): k.banner(C[:3] if n<3 else C[:4],4.4 if n<4 else 4.8,.95)
    if n>=2:
        with k.at(-.9,-1.6): vats(k,3 if n<4 else 5)
    if n>=3:
        with k.at(2.6,-2): [k.bale((i%2)*1-.5,(i//2%2)*.8-.4,(i//4)*.62,'wool') for i in range(5)]
def vats(k,n):
    for i in range(n):
        x=(i-(n-1)/2)*1.02; k.lathe('plank',[(.62,0),(.7,.7)],18,1,x,-x,0); k.lathe('iron',[(.7,.45),(.7,.55)],18,1,x,-x,0); k.lathe(('blue','red','yellow','greenc','purple')[i],[(.6,.7),(.6,.72)],18,1,x,-x,0)
def H2(k,n): # горы белой шерсти и синяя фабрика
    k.pad(R[n],'padstone')
    if n>=4:
        with k.at(-.4,4): k.hall(7.6,3.8,5.8,2.6,'white','azure',3,6,'gold','hip',False,False,dorm=False,quoin=False); k.push(0,0,8.2); k.cupola(0,.9,dome='gold'); k.M.pop()
    if n>=3:
        with k.at(-4,1): k.tower(2.1,5.8,2.6,'white','azure',crown=False,sh=False)
    def pile(q,w):
        for z in range(q):
            for a in range(q-z):
                for b in range(w): k.bale((a-(q-z-1)/2)*1.2,(b-(w-1)/2)*.85,z*.78,'wool',1.15,.8,.76)
    with k.at(0 if n<2 else 1.2,-.4,0): pile((0,3,3,4,4)[n],2 if n<3 else 3)
    if n>=2:
        with k.at(-1.9,-1.4 if n>2 else .6,-45): k.cloth(('blue','white','blue'),3,2.6)
    if n>=4:
        with k.at(5,.4): pile(3,2)
def mineA(k,n): # домна: огонь
    k.pad(R[n],'padcoal')
    if n>=4:
        with k.at(.6,3.8): k.furnace(4,7.4)
        with k.at(5,2.2): k.brickstack(7.6,.85)
    if n>=3:
        with k.at(-3.9,1.6): k.push(sc=1.1); k.headframe(5.6,1.9,wr=1.1); k.M.pop()
    with k.at(0 if n<2 else 1.4,.4 if n<4 else -.6): k.furnace(2.3,(0,3.4,3.8,4.6,3.6)[n])
    if n>=2:
        with k.at(-2,-1.1): k.heap('orei',0,0,1.3,1.6,sz=.24)
    if n>=3:
        with k.at(.4,-3.2): k.push(sc=1.4); k.minecart('orei'); k.M.pop()
    if n>=4:
        with k.at(-4.2,-1.8): k.heap('coal',0,0,1.4,1.7,sz=.25)
def mineB(k,n): # железный копёр с большим колесом
    k.pad(R[n],'padore')
    def fr(h,w,r):
        k.push(0,0,0,45); 
        for x in(-1,1):
            for y in(-.5,.5): k.beam('red',(x*w,y,0),(x*w*.28,y,h),.3); 
        for t in(.3,.6,.9): q=w*(1-.72*t); [k.beam('red',(-q,y,h*t),(q,y,h*t),.2) for y in(-.5,.5)]
        for y in(-.5,.5): 
            for a,b in((0,.3),(.3,.6),(.6,.9)): k.beam('red',(-w*(1-.72*a),y,h*a),(w*(1-.72*b),y,h*b),.14); k.beam('red',(w*(1-.72*a),y,h*a),(-w*(1-.72*b),y,h*b),.14)
        k.box('iron',0,0,h,w*.9,1.5,.2); k.push(0,0,h+r*.85); k.wheel(r,.3,'gold',False,14); k.M.pop()
        for x in(-.9,.9): k.beam('iron',(x*r,0,h),(0,0,h+r*.85),.18)
        k.box('dark',0,0,0,w*.9,1,.12); k.M.pop()
    if n>=4:
        with k.at(-.4,3.8): fr(8.2,2.8,1.9)
        with k.at(4.6,2.6): k.brickstack(8,.9)
    if n>=3:
        with k.at(3.4 if n<4 else -4.6,1.6): k.push(sc=1); k.barn(3.4,3,2.6,2.2,'brick','night',None,'iron'); k.M.pop()
    with k.at(0 if n<2 else 1 if n>3 else -.6,-.6 if n>3 else .7): fr((0,3.6,4.6,5.8,3.6)[n],(0,1.5,1.8,2.1,1.5)[n],(0,.95,1.15,1.4,.95)[n])
    with k.at(-1.5 if n<2 else -2.5,-1.6): k.heap('coal',0,0,.9 if n<2 else 1.3,1.1 if n<2 else 1.6,sz=.24)
    if n>=2:
        with k.at(.8,-2.7): k.push(sc=1.35); k.minecart('coal'); k.M.pop()
def ingots(k,n): 
    for z in range(n):
        for a in range(n-z): 
            for b in range(2): k.box('steel',(a-(n-z-1)/2)*.95,(b-.5)*1.25,z*.42,.86,1.15,.4,None,0,.8)
def W1(k,n): # драга с черпаками на воде
    k.pad(R[n],'padwet')
    r=(0,1.5,1.7,2,2.4)[n]
    k.lathe('water',[(R[n]*.62,.03),(R[n]*.62,.06)],30,1,0,0,0)
    def dredge(q):
        with k.push(sc=q):
            k.box('plank',0,0,.05,5,2.4,.6); k.box('teal',0,0,.6,2.8,1.8,1.7,1); k.push(0,0,2.3); k.gable(2.8,1.8,0,1,'ochre'); k.M.pop(); k.push(1.4,.3,0); k.brickstack(4.4,.3,'iron'); k.M.pop()
            for y in(-.45,.45): k.beam('beam',(-1.2,y,2.6),(-4,y,.2),.2)
            for i in range(7): t=i/6; k.box('steel',-1.2-2.8*t,0,2.6-2.4*t,.55,.75,.5)
            k.push(-1.2,0,2.7); k.wheel(.7,.6,'red',False,10); k.M.pop()
            with k.face('y',2.8,1.8): [k.window(a,1.1,.5,.7,False,False,trim='white') for a in(-.8,0,.8)]
    if n>=4:
        with k.at(-.2,3.9): k.hall(6.2,3.6,5,2.4,'teal','ochre',2,5,'gold','hip',False,False,dorm=False,quoin=False)
        with k.at(4.2,3): k.brickstack(8.6,.9)
    if n>=3:
        with k.at(-4,1.6): k.push(0,0,0); k.round(1.4,4.4,2,'wattle','ochre'); k.M.pop()
    with k.at(0,-.4 if n>1 else 0): dredge((0,.8,.95,1.05,1.1)[n])
    if n>=2:
        with k.at(2.4,-2.3): ingots(k,2 if n<4 else 3)
def W2(k,n): # водоподъёмные ветряки болот
    k.pad(R[n],'padwet')
    def mill(h,r,c='teal'):
        k.lathe('stone',[(r*1.1,0),(r*1.08,.4)],8,1); k.lathe(c,[(r,.4),(r*.62,h)],8,1); k.lathe('white',[(r*.7,h),(r*.72,h+.15)],8,1); k.lathe('ochre',[(r*.72,h+.15),(r*.6,h+r*.55),(r*.2,h+r*.85),(.05,h+r*.9)],14,1)
        k.push(0,0,0,-45+0); k.push(0,-r*.85,h+.2); k.sail4(h*.72,'white',.62+h*.05); k.M.pop(); k.M.pop()
        k.push(0,0,0,-45); k.push(0,-r*.97,0); k.box('door',0,0,.3,.6,.15,1.2); k.M.pop(); k.M.pop()
    if n>=4:
        with k.at(.4,3.6): mill(7.6,2.3,'teal')
        with k.at(4.8,1): mill(4.6,1.4,'red')
    if n>=3:
        with k.at(-4,1.4): mill(5,1.5,'yellow')
    with k.at(0 if n<2 else 1.2,-.2): mill(4,1.3,'teal' if n<4 else 'blue')
    if n>=2:
        with k.at(-1.7,-1.9): ingots(k,2 if n<3 else 3)
def R1(k,n): # манеж: круглый, белый с зелёным
    k.pad(4.4)
    with k.at(.6,1.4):
        k.lathe('white',[(2.5,0),(2.5,2.4)],16,1)
        for i in range(16): a=6.283*(i+.5)/16; k.push(2.46*math.cos(a),2.46*math.sin(a),0,math.degrees(a)+90); k.box('greenc',0,0,0,.18,.2,2.4,1); k.M.pop()
        for i in range(16):
            a=6.283*i/16; k.push(2.5*math.cos(a),2.5*math.sin(a),0,math.degrees(a)+90); k.box('dark',0,0,.0,.6,.2,1.6,1); k.M.pop()
        k.lathe('verd',[(2.95,2.3),(1.9,3.6),(.9,4.3)],16,1); k.lathe('white',[(.8,4.2),(.8,5)],12,1); k.lathe('gold',[(.95,5),(.8,5.5),(.3,5.9),(.05,6)],14,1); k.push(0,0,5.9); k.flag(1.8,'red',1.3); k.M.pop()
    with k.at(-.6,-2.4): k.fence([(-2.9,1.4),(-2.9,-1.4),(2.4,-1.4)],.95,'white')
    k.animal('horse',-1.7,-1.9,2); k.animal('horsew',.6,-2.8,2)
def R2(k,n): # призовая конюшня: синяя, с часами
    k.pad(4.4)
    with k.at(.7,1.2):
        k.hall(6,3,2.4,1.6,'white','azure',1,1,'gold','gable',False,False,dorm=False,quoin=False,portal=False) if 0 else None
        k.box('white',0,0,0,6,3,2.3,1); k.gwall('white',6,3,2.3,1.6); k.gable(6,3,2.3,1.6,'azure')
        with k.face('y',6,3): [ (k.box('stone',a,.03,0,1.15,.12,2,1),k.box('dark',a,.08,0,.85,.12,1.8,1),k.box('blue',a,.12,0,.85,.12,.95,1)) for a in(-2.3,-.75,.75,2.3)]
        k.push(0,0,3.6); k.box('white',0,0,0,1.6,1.6,1.8,1); [ (k.face(sd,1.6,1.6),k.clock(1.0,.55),k.M.pop()) for sd in 'xy']; k.hip(1.6,1.6,1.8,1.6,'azure',top=0); k.M.pop()
    with k.at(-.6,-2.4): k.fence([(-2.9,1.4),(-2.9,-1.4),(2.4,-1.4)],.95,'red')
    k.animal('horsew',-1.7,-1.9,2); k.animal('horse',.6,-2.8,2)
def S1(k,n): # углежоги: горящие печи
    k.pad(3.7,'padcoal')
    with k.at(.7,1): k.kiln(1.7,2.9,'brick')
    with k.at(-1.6,-.9,45): k.logs(1.8,.24,3)
def S2(k,n):
    k.pad(3.7,'padwood')
    with k.at(1,1): k.shed(3.2,2.6,2.2,1.6,'verd','gold')
    with k.at(1,1): k.logs(2.6,.22,4)
    with k.at(-1.5,-1): k.lathe('bark',[(.9,0),(.7,.3),(.66,.9)],14,1); k.lathe('cut',[(.66,.9),(.66,.93)],14,1); k.beam('fresh',(.1,0,1),(1.1,-.9,2.5),.14); k.push(.05,.05,.8,-40); k.box('steel',0,0,0,.95,.14,.5); k.M.pop()
def palmx(k,u,v,h): 
    with k.at(u,v,sc=1.25): k.palm(h/1.25)
def U1(k,n): # сахарные головы и розовая башня-мельница
    k.pad(R[n])
    def m(h,r):
        k.lathe('pink',[(r*1.1,0),(r*.78,h)],24,1); k.lathe('white',[(r*.86,h-.2),(r*.9,h)],24,1); k.lathe('verd',[(r*.98,h),(r*.5,h+r*.8),(.05,h+r*1.15)],20,1); k.push(0,0,0,-45); k.push(0,-r*.95,h-.1); k.sail4(h*.72,'white',.9); k.M.pop(); k.push(0,-r*1.0,0); k.box('verd',0,0,0,.9,.3,1.7,1); k.M.pop(); k.M.pop()
    if n>=4:
        with k.at(2,4): k.hall(6.4,3.6,4.6,2.4,'pink','verd',2,5,'gold','hip',False,False,dorm=False,quoin=False); k.face('y',6.4,3.6); k.portico(4.6,4.2,5); k.M.pop()
        palmx(k,5.6,.8,5.2)
    if n>=3:
        with k.at(-3.6,2): m(5.8 if n<4 else 7,1.8)
    if n>=2:
        with k.at(2.4,.6): k.push(sc=1.15); [ (k.push(x,-x,0),k.box('brick',0,0,0,1.1,1.1,.7,1),k.box('fire',-.57,0,.1,.06,.5,.35,1),k.box('fire',0,-.57,.1,.5,.06,.35,1),k.lathe('copperp',[(.35,.7),(.62,.95),(.66,1.3),(.6,1.32)],18,1),k.lathe('sugar',[(.58,1.25),(.3,1.4),(.02,1.45)],14,1),k.M.pop()) for x in((-.8,.8) if n<4 else (-.9,.0,.9))]; k.M.pop()
    a=(0,3,3,5,6)[n]; b=1.25 if n<2 else 1.1
    with k.at(0 if n<2 else -1,-.3 if n<2 else -1.8):
        for i in range(a): x=(i%3-1)*.95; k.loaf(x-(i//3)*.75,-x-(i//3)*.75,(2.7 if i<3 else 2)*b*(1.2 if i==1 else 1),.68*b)
def U2(k,n): # тростник стеной и солома
    k.pad(R[n])
    def wall(q,w):
        for i in range(w): 
            x=(i-(w-1)/2)*.95; k.push(x,-x,0,sc=q); k.cane(26,2); k.M.pop()
    if n>=4:
        with k.at(.4,4): k.round(2.8,4,3.6,'adobel','ochre',win=1); 
        with k.at(4.6,2.6): k.brickstack(8,.9,'adobe')
        palmx(k,-4.6,3.4,6)
    if n>=3:
        with k.at(-3.6,.8): k.round(1.6,3.2,2.4,'adobel','ochre',win=1)
    if n>=2:
        with k.at(2.4,.8): k.shed(3.6,2.8,2.2,2,'ochre','gold'); k.rod('fresh',(-.55,0,0),(-.55,0,1.7),.5); k.rod('fresh',(.55,0,0),(.55,0,1.7),.5)
    with k.at(0 if n<2 else -.6,-.2 if n<2 else -1.9): wall(1.45 if n<2 else 1.3,(0,3,3,4,5)[n])
def leafs(k,w,z,n,y,h): k.hang('leafgold',w,z,n,y,h)
def T1(k,n): # золотой лист под высокими навесами
    k.pad(R[n])
    def b(w,h,rh,roof='verd'):
        k.shed(w,3,h,rh,roof,'gold',3); t=int(h//1.3)
        for j in range(t):
            for y in(-1.25,0): leafs(k,w-.3,h-.1-j*1.3,int(w*2.2),y,1.2)
        for j in range(t): k.push(-w/2+.15,0,0,90); leafs(k,2.6,h-.1-j*1.3,6,0,1.2); k.M.pop()
    if n>=4:
        with k.at(.8,4): b(7,6.6,2.8)
        with k.at(5,.6): b(2.8,2.8,1.4)
    if n>=3:
        with k.at(-3.8,1.4): b(2.6,5.4,1.8)
    with k.at(0 if n<2 else 1,-.2): b(3.6,2.8,1.7)
    if n>=2:
        with k.at(-1.9,-2): [k.barrel(x*.95,y*.95,0,1.3) for x in range(2) for y in range(2 if n>2 else 1)]
def T2(k,n): # сушильные башни с дымом
    k.pad(R[n],'padred')
    def tw(w,h,c='ochre'):
        k.box('door',0,0,0,w,w,h,1); q=int(w/.42)
        for i in range(q):
            for sd in 'xy':
                with k.face(sd,w+.06,w+.06): k.box('bark' if i%2 else 'door',-w/2+(i+.5)*w/q,.02,0,w/q*.8,.12,h)
        for sd in 'xy':
            with k.face(sd,w+.12,w+.12): k.box('beam',0,.06,h*.1,w*.8,.14,h*.8); k.push(0,.2,0); leafs(k,w*.75,h*.88,5,0,h*.36); leafs(k,w*.75,h*.48,5,0,h*.36); k.M.pop()
        k.hip(w,w,h,w*.8,c,top=0,o=.5); k.smoke.append((*k.world((0,0,h+w*1.0)),w*.35))
    if n>=4:
        with k.at(.4,3.8): tw(4,7)
        with k.at(4.7,1.2): tw(2,4)
    if n>=3:
        with k.at(-3.8,1.4): tw(2.4,5)
    with k.at(0 if n<2 else 1,-.3): tw(2.2,3)
    if n>=2:
        with k.at(-1.9,-1.9): k.push(sc=1.4); k.cart('leafgold'); k.M.pop()
def bales(k,q,w):
    for z in range(q):
        for a in range(q-z):
            for b in range(w): k.bale((a-(q-z-1)/2)*1.25,(b-(w-1)/2)*.88,z*.8,'cotton',1.2,.84,.78)
def C1(k,n): # белый дворец и синие крыши
    k.pad(R[n],'padred')
    if n>=4:
        with k.at(.4,3.9): k.hall(7.6,4,5.6,2.4,'white','azure',2,5,'gold','hip',False,False,dorm=False,quoin=False); k.face('y',7.6,4); k.portico(6.8,5,6); k.M.pop(); k.push(0,0,7.8); k.cupola(0,.95,dome='gold'); k.M.pop()
    if n>=3:
        with k.at(-3.8,.7): k.push(sc=1.35); k.press(4.4); k.M.pop()
    if n>=2:
        with k.at(2.7,.5 if n<4 else -.2): k.push(sc=1); k.shed(3.4,2.8,2.4,1.7,'azure','gold'); [k.bale(x,y,z,'cotton',1.1,.8,.75) for x in(-.7,.7) for y in(-.5,.5) for z in(0,.78)]; k.M.pop()
    with k.at(0 if n<2 else -1,-.2 if n<2 else -1.7): bales(k,(0,3,3,3,4)[n],2)
def C2(k,n): # прядильня с большим колесом
    k.pad(R[n],'padred')
    if n>=4:
        with k.at(-.6,4): k.hall(7.6,3.8,6,2,'brick','azure',3,6,'gold','gable',False,False,dorm=False)
        with k.at(4.7,3): k.brickstack(9.6,1)
    if n>=3:
        with k.at(-4,.7,-45): k.watermill(2.2)
    r=(0,1.4,1.6,1.8,1.7)[n]
    with k.at(.2 if n<2 else 1.4,.8 if n<4 else -.2,-45): # прялка
        k.box('blue',0,0,.5,r*3,1,.3); [k.beam('blue',(x*r*1.3,y*.4,0),(x*r*1.2,y*.3,.6),.2) for x in(-1,1) for y in(-1,1)]; k.push(.5*r,0,r+.9); k.wheel(r,.22,'gold',False,14); k.M.pop(); k.beam('blue',(.5*r,.3,.7),(.5*r,.3,r+.9),.24); k.rod('beam',(-r*1.2,0,.7),(-r*1.2,0,2.3),.09); k.ball('cotton',-r*1.2,0,2.3,.6,.5,.75,n=14)
    with k.at(-1.3,-1.2 if n<3 else -2.2): bales(k,2 if n<3 else 3,2)
S5=('paprika','turmeric','clove','cinnamon','pepper')
def cones(k,n,q):
    for i in range(n):
        j=i%3; x=(j-1)*1.5*q-(i//3)*.95*q; y=-(j-1)*1.5*q-(i//3)*.95*q; r=q*(.95 if i!=1 else 1.1); k.lathe('gold',[(r,0),(r*1.08,.2)],20,1,x,y,0); k.lathe(S5[i%5],[(r*.97,.18),(r*.5,.18+r*.95),(.03,.18+r*1.75)],22,1,x,y,0)
def I1(k,n): # базар: полосатые навесы, горы пряностей, золотой купол
    k.pad(R[n])
    if n>=4:
        with k.at(.4,3.9): k.box('white',0,0,0,5,5,3.6,1); [ (k.face(sd,5,5),[ (k.box('purple',a,.03,0,1.2,.12,2.7,1),k.box('glow',a,.08,.0,.85,.12,2.3,1)) for a in(-1.55,0,1.55)],k.M.pop()) for sd in 'xy']; k.box('gold',0,0,3.6,5.3,5.3,.25,1); k.lathe('white',[(2,3.8),(2,4.6)],24,1); k.onion(2.1,'gold',4.6); [ (k.push(x*2.3,y*2.3,3.8),k.lathe('white',[(.45,0),(.45,1)],12,1),k.onion(.5,'purple',1),k.M.pop()) for x,y in((-1,-1),(-1,1),(1,-1))]
        with k.at(4.9,.4): k.stall(2.6,2.2,2.2,('blue','yellow'))
    if n>=3:
        with k.at(-3.8,1): k.stall(3,2.4,2.8,('purple','yellow'))
    if n>=2:
        with k.at(2.4 if n<4 else 1.9,.6 if n<4 else -.6): k.stall(3.2,2.4,2.4,('red','white'))
    with k.at(0 if n<2 else -1,-.1 if n<2 else -1.9): cones(k,(0,3,3,5,6)[n],1.12 if n<2 else 1)
def I2(k,n): # сад: деревья с яркими плодами и купол
    k.pad(R[n])
    def tree(q,c):
        with k.push(sc=q):
            k.rod('bark',(0,0,0),(.1,.05,1.5),.2,.14); [k.ball('leaf',x,y,z,r,r,r*.85,n=11,rough=.12) for x,y,z,r in((0,0,2.3,1),(.65,.2,1.9,.7),(-.6,-.3,2,.75),(.1,-.65,1.9,.7),(-.1,.4,2.9,.65))]
            for i in range(34): a=k.r.uniform(0,6.28); p=k.r.uniform(-.5,1); r=1.22*math.sqrt(1-p*p*.8); k.ball(c,r*math.cos(a),r*math.sin(a),2.25+p*1.1,.16,n=6)
    if n>=4:
        with k.at(.4,3.9): k.lathe('pink',[(2.7,0),(2.7,3)],24,1); [ (k.push(2.7*math.cos(a),2.7*math.sin(a),0,math.degrees(a)+90),k.box('white',0,0,0,1.1,.2,2.3,1),k.box('glow',0,.06,0,.8,.2,2,1),k.box('glow',0,-.06,0,.8,.2,2,1),k.M.pop()) for a in [6.283*i/12 for i in range(12)]]; k.lathe('gold',[(2.9,3),(2.9,3.25)],24,1); k.onion(2.5,'teal',3.25,.95)
        with k.at(4.7,1.2): tree(1.35,'orange')
    if n>=3:
        with k.at(-3.8,1.6): tree(1.6,'yellow')
    if n>=2:
        with k.at(2.2,-.4): tree(1.25,'red')
    with k.at(0 if n<2 else -.9,.3 if n<2 else -.9): tree(1.35,'orange')
    with k.at(-.2,-2 if n<3 else -3): cones(k,3,.62)
def N1(k,n): # стойбище: расписные шатры
    k.pad(R[n],'padsnow')
    if n>=4:
        with k.at(.3,3.8): k.tipi(3.3,7.6,('red','white','hide','blue'))
        with k.at(4.7,1): k.tipi(1.7,4,('blue','white','hide','red'))
    if n>=3:
        with k.at(-3.8,1.2): k.tipi(2,4.8,('blue','yellow','hide','red'))
    if n>=2:
        with k.at(-2.3,-1.6,-45): k.push(sc=1.35); k.rack('furl',2); k.M.pop()
    with k.at(0 if n<2 else 1.3,0 if n<2 else -.5): k.tipi(1.8,4,('red','yellow','hide','blue'))
    with k.at(-1.6 if n<2 else -.2,-1.6 if n<2 else -2.6): k.fire(0,0,.1,.5); [k.rod('bark',(math.cos(a)*.5,math.sin(a)*.5,.1),(0,0,.2),.1) for a in(0,1.2,2.5,3.8,5)]
def N2(k,n): # форт под снегом с большим флагом
    k.pad(R[n],'padsnow')
    from recipes_old import blockhouse
    def bh(h,w,f=None):
        k.box('dark',0,0,0,w-.2,w-.2,h,1); m=int(h/.4)
        for j in range(m):
            z=.2+j*.4; e=w/2+(.45 if z>h*.55 else 0)
            for q in(-1,1): k.rod('log',(-e-.25,q*e,z),(e+.25,q*e,z),.21,cap='cut'); k.rod('log',(q*e,-e-.25,z+.2),(q*e,e+.25,z+.2),.21,cap='cut')
        e=w+.9
        for sd in 'xy':
            with k.face(sd,e+.3,e+.3): k.window(0,h*.68,.7,.7,False,False,trim='red')
        k.hip(e,e,h+.1,w*.8,'snow',top=0,o=.45)
        if f: k.push(0,0,h+w*.8); k.flag(2.6,f,2); k.M.pop()
    if n>=4:
        with k.at(.4,3.8): k.push(sc=1.5); bh(4.8,2.8,'red'); k.M.pop()
        with k.at(4.6,1.4): bh(3.6,1.7)
        with k.at(0,-3.6,-45): k.palisade([(-5,0),(-1.2,0)],2); k.palisade([(1.2,0),(5,0)],2)
    if n>=3:
        with k.at(-3.8,1.2): bh(4.6,1.9,'blue')
    if n>=2:
        with k.at(-1.6,-1.7): [k.bale((i%2)*1.2-.6,(i//2%2)*.9-.45,(i//4)*.75,'furl' if i%2 else 'fur',1.1,.8,.72) for i in range(5)]
    with k.at(0 if n<2 else 1.4,.2 if n<2 else -.3): bh(3.2,2)
def D1(k,n): # гигантские кристаллы
    k.pad(R[n],'padred')
    if n>=4:
        with k.at(.4,3.7): k.druse(3.3,n=9)
        with k.at(4.6,1): k.druse(1.5)
    if n>=3:
        with k.at(-3.8,1.4): k.push(sc=1.1); k.headframe(5,1.8,wr=1.1); k.M.pop()
    with k.at(0 if n<2 else 1.2,.2 if n<2 else -.5): k.druse(1.55 if n<3 else 1.75)
    if n>=2:
        with k.at(-1.6,-1.8): k.push(sc=1.5); k.cart('gem') if n>2 else k.crate(0,0,0,1.1,'gem',10); k.M.pop()
def D2(k,n): # глиняная крепость с алмазом на вершине
    k.pad(R[n],'padred')
    def bl(w,d,h,z=0,m='adobe',c='teal'):
        k.push(0,0,z); k.box(m,0,0,0,w,d,h,1,taper=.93); k.box(c,0,0,h,w*.97,d*.97,.22,1)
        for i in range(int(w/.8)+1): k.box(m,-w*.45+i*w*.9/int(w/.8),-d*.45,h+.2,.4,.4,.4); 
        for i in range(int(d/.8)+1): k.box(m,-w*.45,-d*.45+i*d*.9/int(d/.8),h+.2,.38,.4,.41)
        for sd,L in(('x',d),('y',w)):
            with k.face(sd,w*.96,d*.96): [ (k.box(c,a,.02,h*.35,.72,.12,1.1,1),k.box('glow',a,.06,h*.35+.1,.46,.12,.85,1)) for a in ((0,) if L<2.4 else (-L*.25,L*.25))]
        k.M.pop()
    if n>=4:
        with k.at(.4,3.8): bl(6.4,5.2,3); bl(4.4,3.6,2.5,3.2); bl(2.6,2.2,2,5.9); k.push(0,0,8.1); k.crystal(2.6,.8,z=0); k.M.pop()
        with k.at(4.8,.6): k.druse(1.2)
    if n>=3:
        with k.at(-3.8,1.2): bl(1.9,1.9,5.6); k.push(0,0,5.8); k.crystal(1.6,.5,z=0); k.M.pop()
    with k.at(0 if n<2 else 1.3,.4 if n<2 else -.3): bl(2.9,2.5,2.3); k.push(0,0,2.5); k.crystal(1.7,.5,z=0); k.M.pop()
    if n>=2:
        with k.at(-1.6,-1.7): k.druse(1.05)
ALL=dict(F=(F1,F2),p=(P1,P2),h=(H1,H2),b=(mineA,mineB),w=(W1,W2),r=(R1,R2),s=(S1,S2),u=(U1,U2),t=(T1,T2),c=(C1,C2),i=(I1,I2),n=(N1,N2),d=(D1,D2))
