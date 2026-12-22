# Олово, сахар, табак, кони, кустарник: уровень N — N крупных строений.
from recipes import *
R=(0,3.0,4.0,5.0,6.2)
MAT=dict(silver=('7f8e9c','e4ecf2',4,'noise',.3),slateb=('3a5a6c','7ba3b5',3,'grain',.7),tarred=('4a3524','8a6844',3,'grain',.8),leafb=('c9780c','ffce4e',4,'noise',.7))
def bars(k,n,s=1):
    for z in range(n):
        for a in range(n-z):
            for b in range(2): k.box('silver',((a-(n-z-1)/2)*1.05)*s,(b-.5)*1.35*s,z*.5*s,.94*s,1.22*s,.47*s,None,0,.78)
def dredge(k,q):
    with k.push(sc=q):
        k.box('plank',0,0,.05,5,2.4,.7); k.box('beam',0,0,.72,5.1,2.5,.12); k.box('teal',.35,0,.8,3.1,1.9,1.9,1)
        with k.push(.35,0,2.7): k.gable(3.1,1.9,0,1.1,'ochre')
        with k.push(1.5,.35,0): k.brickstack(4.9,.34,'iron')
        for y in(-.5,.5): k.beam('beam',(-1.2,y,3),(-4.1,y,.2),.24)
        for i in range(8): t=i/7; k.box('silver',-1.2-2.9*t,0,2.9-2.7*t,.52,.8,.5)
        with k.push(-1.2,0,3): k.wheel(.85,.7,'red',False,10)
        with k.push(.35,0,.8):
            with k.face('y',3.1,1.9): [k.window(a,.5,.55,.8,False,False,trim='white') for a in(-.95,0,.95)]
def W1(k,n):
    k.pad(R[n],'padwet'); q=R[n]*.66; k.lathe('water',[(q,.03),(q,.06)],30,1)
    if n>=4:
        with k.at(.6,4): k.hall(6.2,3.6,5,2.4,'teal','ochre',2,5,'gold','hip',False,False,dorm=False,quoin=False)
        with k.at(4.9,3): k.brickstack(8.8,.9)
    if n>=3:
        with k.at(-4,2): k.round(1.5,5.2,2.2,'wattle','ochre')
    if n>=2:
        a=((-1.3,2.3),(1.9,2.9),(4,.3))[n-2]; z=1.7 if n<4 else .9
        with k.at(*a): k.stilts(3,2.5,z)
        with k.at(*a,0,z+.15): k.cabin(2.8,2.3,2,1.6,'night','log','gold',stack=False)
    with k.at((0,.35,-.2,-.1,-.7)[n],(0,.1,-.9,-1,-1.1)[n]): dredge(k,(0,.98,1.05,1.12,1.15)[n])
    with k.at((0,1.4,2.3,2.7,2.6)[n],(0,-1.5,-1.7,-2.2,-3)[n]): bars(k,2 if n<3 else 3,.72 if n<2 else .85)
def mill(k,h,r,c,cap='thatch',f=.6):
    k.lathe('stone',[(r*1.12,0),(r*1.1,.45)],8,1); k.lathe(c,[(r,.45),(r*.62,h)],8,1); k.lathe('white',[(r*.72,h),(r*.74,h+.16)],8,1); k.lathe(cap,[(r*.76,h+.16),(r*.68,h+r*.5),(r*.3,h+r*.9),(.05,h+r*1.0)],14,1); k.finial(0,0,h+r*.95,1)
    for z in(.35,.62): q=r*(1-.38*z)+.03; k.lathe('white',[(q,h*z),(q,h*z+.12)],8,1)
    with k.push(0,0,0,-45):
        with k.push(0,-r*.85,h+.15): k.sail4(h*f,'white',.5+h*.055)
        with k.push(0,-r*.98,0): k.box('white',0,0,.3,.95,.14,1.6,1); k.box('door',0,-.06,.3,.65,.15,1.4)
        with k.push(0,-r*.86,h*.42): k.box('white',0,0,0,.6,.12,.75,1); k.box('glow',0,-.05,.1,.4,.1,.55,1)
def W2(k,n):
    k.pad(R[n],'padwet')
    if n>=4:
        with k.at(.7,4.2): mill(k,9,2.6,'slateb')
    if n>=3:
        with k.at(*((.2,3.2) if n<4 else (-4.4,1.6))): mill(k,6.4,1.8,'tarred')
    if n>=2:
        with k.at(*((0,0),(0,0),(-2,.9),(-3,-.5),(-1.7,-2))[n]): mill(k,(0,0,4.9,4.5,4)[n],1.5,'slateb' if n<4 else 'white','ochre',.56)
    with k.at(*((0,0),(0,.3),(1.9,-.4),(2.7,-.7),(3.4,-.6))[n]): mill(k,3.7 if n<2 else 3.9,1.4,'white' if n<4 else 'slateb','ochre',.56)
    with k.at(*((0,0),(1.6,-1.4),(-.3,-2.2),(-.1,-2.6),(1,-3.8))[n]): bars(k,2 if n<3 else 3,.62 if n<2 else .8)
def smill(k,h,r):
    k.lathe('pink',[(r*1.1,0),(r*.78,h)],24,1); k.lathe('white',[(r*.86,h-.2),(r*.9,h)],24,1); k.lathe('verd',[(r*.98,h),(r*.5,h+r*.8),(.05,h+r*1.15)],20,1)
    with k.push(0,0,0,-45):
        with k.push(0,-r*.95,h-.1): k.sail4(h*.66,'white',.9)
        with k.push(0,-r,0): k.box('white',0,.03,0,1.15,.3,1.95,1); k.box('verd',0,-.02,0,.85,.3,1.75,1)
def kettles(k,n):
    for i in range(n):
        x=(i-(n-1)/2)*1.35
        with k.push(x,-.2,0): k.box('brick',0,0,0,1.15,1.3,.8,1); k.box('fire',0,-.66,.1,.55,.06,.4,1); k.lathe('copperp',[(.36,.8),(.62,1.05),(.66,1.4),(.6,1.42)],18,1); k.lathe('sugar',[(.58,1.35),(.3,1.5),(.02,1.55)],14,1)
def U1(k,n):
    k.pad(R[n])
    if n>=4:
        with k.at(2,4.2): k.hall(6.4,3.6,4.8,2.4,'pink','verd',2,5,'gold','hip',False,False,dorm=False,quoin=False); k.face('y',6.4,3.6); k.portico(4.6,4.4,5); k.M.pop()
        palmx(k,5.9,1.4,5.2)
    if n>=3:
        with k.at(-3.5,2): smill(k,5.8 if n<4 else 6.8,1.75)
    if n>=2:
        with k.at(*((0,0),(0,0),(-1.6,1.4),(-.3,2.6),(3.7,-.4))[n],sc=1 if n<4 else .95): k.shed(4,2.6,2.6,1.6,'verd','gold'); kettles(k,2)
    with k.at(*((0,0),(.35,.35),(1.7,-.5),(2.2,-.6),(.4,.1))[n],sc=1.05): k.cottage(3.2,2.6,2,1.9,'pink','verd',True,False,shutter='white')
    m=(0,2,3,4,5)[n]; u,v=((0,0),(-1.7,-.9),(-.7,-2.5),(-1.2,-2.2),(-1.2,-2.7))[n]
    with k.at(u,v):
        for i in range(m): j=i%3; x=(j-(min(m,3)-1)/2)*.9; k.loaf(x-(i//3)*.7,-x-(i//3)*.7,1.9 if i<3 else 1.6,.56)
def hut(k,r,h,t,m='adobel'):
    k.lathe(m,[(r*1.04,0),(r,.3),(r*.97,h)],26,1); k.lathe('thatch',[(r+.5,h-.4),(r+.46,h-.08),(r*.7,h+t*.42),(r*.32,h+t*.78),(.1,h+t)],26,1); k.finial(0,0,h+t-.1,1.3)
    with k.push(0,0,0,-45):
        with k.push(0,-r,0): k.box('blue',0,.03,0,1.05,.2,min(1.75,h*.75),1); k.box('dark',0,-.02,0,.75,.2,min(1.55,h*.66),1)
    if h>3:
        for a in(-90,180):
            with k.push(0,0,0,a+90):
                with k.push(0,-r*.97,h*.6): k.box('blue',0,0,0,.75,.16,.9,1); k.box('glow',0,-.05,.12,.5,.14,.66,1)
def U2(k,n):
    k.pad(R[n])
    def wall(q,w):
        for i in range(w):
            x=(i-(w-1)/2)*.95
            with k.push(x,-x,0,sc=q): k.cane(26,2)
    if n>=4:
        with k.at(.6,4.1): hut(k,2.9,4.6,4)
        with k.at(5,2.8): k.brickstack(8.4,.95,'adobe')
        palmx(k,-4.9,3.6,6)
    if n>=3:
        with k.at(-3.5,1.4): hut(k,1.5,4.6,2.6)
    if n>=2:
        with k.at(*((0,0),(0,0),(-1.7,.9),(-.4,2.4),(4,-.2))[n]): hut(k,1.45,2,2.2)
    with k.at(*((0,0),(.5,.4),(1.9,.1),(2.5,0),(1.3,-.5))[n]): k.shed(3.4 if n>1 else 3.2,2.7,2.3,1.9,'thatch'); [k.rod('fresh',(x,0,0),(x,0,1.8),.52) for x in(-.55,.55)]; k.beam('fresh',(0,0,1.95),(0,-2.2,1.3),.16)
    with k.at(*((0,0),(-1.5,-.7),(-1,-1.9),(-1.4,-2),(-2,-2.4))[n]): wall(1.15,(0,2,3,4,5)[n])
def T1(k,n):
    k.pad(R[n])
    def lf(w,z,c,y): k.hang('leafb',w,z,c,y,1.25)
    def b(w,h,rh):
        k.shed(w,3,h,rh,'verd','gold',2); k.box('dark',.1,.25,.1,w-.5,2,h-.4,1); t=int(h//1.35)
        for j in range(t): lf(w-.3,h-.1-j*1.35,int(w*2.6),-1.2); k.push(-w/2+.12,0,0,90); lf(2.6,h-.1-j*1.35,7,0); k.M.pop()
    if n>=4:
        with k.at(1,4.2): b(7,6.8,2.8)
    if n>=3:
        with k.at(*((-2.6,2.7) if n<4 else (-3.7,1.8))): b(2.8,5.6,1.8)
    if n>=2:
        with k.at(*((0,0),(0,0),(-1.5,1.2),(.7,1.8),(4.3,.3))[n]): b(3.2 if n<4 else 2.9,4.1,1.6)
    with k.at(*((0,0),(.1,.2),(1.4,-.8),(1.9,-1),(.6,-1))[n]): b(3.6,2.8,1.7)
    with k.at(*((0,0),(-1.5,-1.3),(-1.9,-1.6),(-2,-1.9),(-2.6,-2.3))[n]): [k.barrel(x*.95,y*.95,0,1.25) for x in range(1 if n<2 else 2) for y in range(1 if n<3 else 2)]
def T2(k,n):
    k.pad(R[n],'padred')
    def tw(w,h):
        k.box('door',0,0,0,w,w,h,1); q=int(w/.42)
        for i in range(q):
            for sd in 'xy':
                with k.face(sd,w+.06,w+.06): k.box('bark' if i%2 else 'door',-w/2+(i+.5)*w/q,.02,0,w/q*.8,.12,h)
        for sd in 'xy':
            with k.face(sd,w+.12,w+.12):
                k.box('beam',0,.06,h*.08,w*.86,.14,h*.84)
                with k.push(0,.22,0): [k.hang('leafb',w*.8,z*h,max(5,int(w*2.4)),0,h*.38) for z in(.9,.49)]
        k.hip(w,w,h,w*.8,'ochre',top=0,o=.5); k.smoke.append((*k.world((0,0,h+w*.95)),w*.35))
    if n>=4:
        with k.at(.6,4): tw(4,7.6)
    if n>=3:
        with k.at(*((.2,3) if n<4 else (-3.8,1.7))): tw(2.6,6)
    if n>=2:
        with k.at(*((0,0),(0,0),(-1.7,.6),(-2.6,.2),(4.2,.7))[n]): tw(2.2,4.4)
    with k.at(*((0,0),(.2,.4),(1.6,-.2),(2.2,-.2),(1.1,-1))[n]): tw(2.4,3.1)
    if n>=2:
        with k.at(*((0,0),(0,0),(-.8,-2.1),(-.6,-2.4),(-2,-2.5))[n],sc=1.35): k.cart('leafb')
class Quiet: # прежний рисунок без лошадей и крупнее
    def __init__(s,f,q): s.f,s.q=f,q
    def __call__(s,k,n):
        with k.push(sc=s.q): s.f(k,n)
        k.animals.clear()
import recipes as _o
def S1(k,n):
    k.pad(3.4,'padcoal')
    with k.at(.5,.7): k.kiln(2.15,3.7,'brick')
    with k.at(-1.9,-1,45): k.logs(1.7,.25,3)
    with k.at(1.6,-1.6): k.heap('coal',0,0,.7,.8,sz=.17)
NEW=dict(w=(W1,W2),u=(U1,U2),t=(T1,T2),r=(Quiet(_o.R1,1.18),Quiet(_o.R2,1.18)),s=(S1,Quiet(_o.S2,1.1)))
