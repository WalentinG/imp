# Домики ресурсов: по одному маленькому на ресурс. На карте домик шириной 30–40 пикселей, поэтому в рецепте только крупное:
# стены, крыша своего цвета, одна примета ресурса. Мелочь (окна, черепица, трубы) не рисуем — она превращается в шум.
# Вид с угла: стена −x слева на свету, стена −y справа в полутени. Середина пола — в начале координат.
import math
# имя: (тёмный, светлый, масштаб шума, свечение)
MATS=dict(
 foot=('1a120c','2c2018',2,0),eave=('2a1c12','46301e',2,0),dark=('0e0a07','1c140e',1,0),
 plaster=('d2c6a6','f6eed8',1.2,0),stone=('948a74','d6ccb2',2.2,0),log=('5c3e24','8c6640',2.5,0),plank=('4c3422','7a583a',2.5,0),
 tile=('8e3c22','c4643c',3,0),honey=('b07a2c','e2ae54',3,0),night=('2c323a','505a66',2,0),plum=('52285a','8e5090',3,0),teal=('1e6a66','4aa69c',3,0),blue=('26497c','4c7fb4',3,0),
 green=('2c5a36','54905a',3,0),thatch=('9c7632','d6ac56',4,0),snow=('ccd6de','f8fbff',2,0),
 barnred=('7c2016','b23c2a',2.5,0),white=('d8d2c4','f8f4e8',2,0),pink=('c48c7c','ecbca8',1.2,0),brick=('7e3c26','b4603e',2.5,0),tobacco=('5e3616','9c602c',4,0),
 cut=('d4a862','f2d494',3,0),bark=('3c2818','6a4a2e',4,0),water=('2c6c8e','5ea8c6',2,0),cotton=('dedad0','fcf9f2',4,0),
 red=('8e1e16','c43c2c',2,0),paprika=('a0240e','d85020',5,0),turmeric=('c08a10','f0c030',5,0),clove=('4a7a24','8eb844',5,0),
 fire=('c8501a','f08a2c',2,.5),gem=('2e90c0','a0e6f6',2,.12))
def walls(k,m,w,d,h,taper=1): k.box('foot',0,0,0,w+.14,d+.14,.3); k.box(m,0,0,.25,w,d,h-.25,taper=taper)
def door(k,w,dw=.7,dh=1,m='dark',y=0): k.box(m,-w/2-.02,y,.06,.08,dw,dh)
def shell(k,m,pts,a,t=.24,edge='eave'): # скаты по ломаной (y,z) вдоль оси x: сверху цвет крыши, торец и низ — тёмный край
    lo=[(y,z-t) for y,z in pts]; n=len(pts)
    for i in range(n-1):
        (y0,z0),(y1,z1)=pts[i],pts[i+1]; (u0,v0),(u1,v1)=lo[i],lo[i+1]
        k.add(m,[(-a,y0,z0),(a,y0,z0),(a,y1,z1),(-a,y1,z1)],[(0,1,2,3)],1)
        k.add(edge,[(-a,u0,v0),(a,u0,v0),(a,u1,v1),(-a,u1,v1)],[(3,2,1,0)],1)
        for x in(-a,a): k.add(edge,[(x,y0,z0),(x,y1,z1),(x,u1,v1),(x,u0,v0)],[(0,1,2,3)],1)
    for i in(0,n-1): k.add(edge,[(-a,*pts[i]),(a,*pts[i]),(a,*lo[i]),(-a,*lo[i])],[(0,1,2,3)],1)
def gable(k,m,wall,w,d,z,rh,o=.3,edge='eave',knee=None): # knee — ломаная амбарная крыша
    b=d/2+o; e=z-rh*o/(d/2); pts=[(-b,e),(0,z+rh),(b,e)]; top=[(-d/2,z),(0,z+rh),(d/2,z)]
    if knee: pts=[(-b,e),(-d*.3,z+rh*knee),(0,z+rh),(d*.3,z+rh*knee),(b,e)]; top=[(-d/2,z),(-d*.3,z+rh*knee),(0,z+rh),(d*.3,z+rh*knee),(d/2,z)]
    shell(k,m,pts,w/2+o,edge=edge)
    if wall:
        for x in(-w/2,w/2): k.add(wall,[(x,y,q-.02) for y,q in top],[tuple(range(len(top)))],1)
def hip(k,m,w,d,z,rh,o=.32,top=0): # четыре ската к вершине или короткому коньку
    a,b=w/2+o,d/2+o; k.box('eave',0,0,z-.22,2*a,2*b,.22)
    k.add(m,[(-a,-b,z),(a,-b,z),(a,b,z),(-a,b,z),(-top,0,z+rh),(top,0,z+rh)],[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)],1)
def cone(k,m,u,v,r,h): k.push(*uv(u,v)); k.lathe(m,[(r,0),(r*.9,h*.25),(.04,h)],14,1); k.M.pop()
def uv(u,v): return ((u+v)/math.sqrt(2),(v-u)/math.sqrt(2)) # u вправо по экрану, v вглубь
def grain(k): walls(k,'plaster',2.8,2.2,2.1); gable(k,'tile','plaster',2.8,2.2,2.1,1.5); door(k,2.8,.75,1.25)
def timber(k):
    with k.at(.35,.5): walls(k,'plank',2.8,2.2,1.8); gable(k,'honey','plank',2.8,2.2,1.8,1.5,o=.4)
    with k.at(-.75,-1.5):
        for y,z in((-.5,.46),(.5,.46),(0,1.28)): k.rod('bark',(-1.5,y,z),(.3,y,z),.5,n=14,cap='cut',tint=1)
def mine(k):
    walls(k,'stone',2.7,2.7,2.6,.68); k.box('foot',0,0,2.55,2.05,2.05,.3); k.box('dark',0,0,2.82,1.3,1.3,.05); k.box('fire',0,0,2.84,.85,.85,.05)
    k.box('foot',-1.3,0,.1,.5,1.3,1.3); k.box('dark',-1.52,0,.12,.12,.9,1); k.box('fire',-1.55,0,.12,.12,.75,.75)
def meat(k): walls(k,'barnred',2.6,2.6,2.0); gable(k,'night','barnred',2.6,2.6,2.0,1.45,o=.22,edge='white',knee=.62); door(k,2.6,1.2,1.35,'white'); door(k,2.66,.8,1.15)
def wool(k): walls(k,'plaster',2.4,2.4,2.2); hip(k,'plum',2.4,2.4,2.2,2.1); door(k,2.4,.75,1.25)
def tin(k):
    with k.at(.5,.4): walls(k,'stone',2.5,2.2,1.9); gable(k,'teal','stone',2.5,2.2,1.9,1.45); k.rod('plank',(-1.7,0,.9),(-1.3,0,.9),1.05,n=18,cap='eave',tint=1)
    with k.at(-1.2,-.9): k.box('stone',0,0,0,2.1,2.1,.3); k.box('water',0,0,.24,1.7,1.7,.1)
def horses(k): walls(k,'plaster',3.5,2,1.75); gable(k,'blue','plaster',3.5,2,1.75,1.25); k.box('dark',0,-1.02,.06,1.5,.08,1.25)
def scrub(k): k.lathe('brick',[(1.62,0),(1.62,.3),(1.5,.32),(1.42,.9),(1.05,1.55),(.45,1.95),(.3,2.1),(.02,2.1)],24,1); k.box('foot',-1.45,0,0,.5,1.1,1.05); k.box('fire',-1.68,0,.08,.1,.65,.6)
def sugar(k):
    with k.at(.45,.3): walls(k,'pink',2.6,2.2,1.4); gable(k,'green','pink',2.6,2.2,1.4,1.4)
    cone(k,'white',-1.35,-1.2,.62,1.7); cone(k,'white',-.25,-1.75,.5,1.35)
def tobacco(k): walls(k,'tobacco',2.3,2.3,2.5); hip(k,'thatch',2.3,2.3,2.5,1.8,o=.4); door(k,2.3,.8,1.4)
def cotton(k):
    for x in(-1.4,1.4):
        for y in(-1,1): k.box('plank',x,y,0,.26,.26,1.7)
    gable(k,'blue',None,3,2.2,1.7,1.2)
    k.box('cotton',-.55,-.55,0,1.7,1.5,.8); k.box('cotton',-.4,-.35,.8,1.2,1.1,.65); k.box('cotton',-1.75,-.2,0,.9,1.2,.7)
def spices(k):
    for x,h in((-1.5,2.3),(1.5,2.3)):
        for y in(-1.1,1.1): k.box('plank',x,y,0,.2,.2,h-(y<0)*.9)
    for i in range(6): x0=-1.8+i*.6; k.add('red' if i%2 else 'white',[(x0,-1.5,1.25),(x0+.6,-1.5,1.25),(x0+.6,1.3,2.45),(x0,1.3,2.45)],[(0,1,2,3)],1)
    k.add('eave',[(-1.8,-1.5,1.2),(1.8,-1.5,1.2),(1.8,1.3,2.4),(-1.8,1.3,2.4)],[(3,2,1,0)],1)
    for m,u,v in(('paprika',-1.3,-1.3),('turmeric',0,-1.75),('clove',1.3,-1.3)): cone(k,m,u,v,.68,.95)
def furs(k): walls(k,'log',2.5,2.5,2.0); hip(k,'snow',2.5,2.5,2.0,1.9,o=.35); door(k,2.5,.75,1.25)
def diamonds(k):
    for x in(-1.25,1.25):
        for y in(-1.25,1.25): k.beam('plank',(x,y,0),(x*.12,y*.12,3.1),.3,tint=1)
    k.box('plank',0,0,3,.7,.7,.3)
    for u,v,r,h in((0,-.2,.75,2.1),(-.85,-.6,.5,1.2),(.8,-.75,.45,1.0)): k.push(*uv(u,v)); k.lathe('gem',[(r*.75,0),(r,h*.55),(.03,h)],6,1); k.M.pop()
ALL=dict(grain=grain,timber=timber,mine=mine,meat=meat,wool=wool,tin=tin,horses=horses,scrub=scrub,sugar=sugar,tobacco=tobacco,cotton=cotton,spices=spices,furs=furs,diamonds=diamonds)
