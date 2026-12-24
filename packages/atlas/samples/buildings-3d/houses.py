# Домики ресурсов: по одному маленькому на ресурс. На карте домик шириной 30–40 пикселей, поэтому в рецепте только крупное:
# стены, крыша своего цвета, одна примета ресурса. Мелочь (окна, черепица, трубы) не рисуем — она превращается в шум.
# Вид с угла: стена −x слева на свету, стена −y справа в полутени. Середина пола — в начале координат.
import math
# имя: (тёмный, светлый, масштаб шума, кладка: tile thatch plank log stone fire gem или None)
MATS=dict(
 foot=('5a4a38','7c6a52',2,'stone'),eave=('2e2016','4a3420',2,None),dark=('1a130e','2a2018',1,None),glass=('2a3036','444c52',1,None),
 plaster=('cfc2a2','f4ecd6',1.2,None),stone=('948a74','d6ccb2',2.2,'stone'),log=('64452a','94704a',2.5,'log'),plank=('5a3e28','86623e',2.5,'plank'),board=('8a6a46','bc9662',2.5,'plank'),
 tile=('8e3c22','c4643c',3,'tile'),honey=('b07a2c','e2ae54',3,'tile'),night=('2c323a','505a66',2,'tile'),plum=('52285a','8e5090',3,'tile'),teal=('1e6a66','4aa69c',3,'tile'),blue=('26497c','4c7fb4',3,'tile'),
 green=('2c5a36','54905a',3,'tile'),rust=('8a3c1a','c0622c',3,'tile'),thatch=('9c7632','d6ac56',4,'thatch'),snow=('ccd6de','f8fbff',2,None),
 barnred=('7c2016','b23c2a',2.5,'plank'),white=('d8d2c4','f8f4e8',2,None),pink=('c48c7c','ecbca8',1.2,None),brick=('7e3c26','b4603e',2.5,'stone'),tobacco=('5e3616','9c602c',4,'plank'),
 cut=('dcb474','f6dea4',3,None),bark=('543a24','80603c',4,'plank'),water=('2c6c8e','5ea8c6',2,None),cotton=('dedad0','fcf9f2',4,None),
 red=('8e1e16','c43c2c',2,None),paprika=('a0240e','d85020',5,None),turmeric=('c08a10','f0c030',5,None),clove=('4a7a24','8eb844',5,None),
 fire=('b8481a','e8842c',2,'fire'),gem=('2e90c0','a0e6f6',2,'gem'))
BOX=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def walls(k,m,w,d,h,taper=1): # стены от самой земли, без цоколя: он отрезал дом от земли; кверху стена темнее — тень под карнизом
    a,b,t,h=w/2,d/2,taper,h-.09 # чуть ниже ската, иначе стена проступает сквозь крышу
    k.add(m,[(-a,-b,0),(a,-b,0),(a,b,0),(-a,b,0),(-a*t,-b*t,h),(a*t,-b*t,h),(a*t,b*t,h),(-a*t,b*t,h)],BOX,[1.06]*4+[.84]*4)
def door(k,w,dw=.6,dh=1,m='dark',y=0): k.box(m,-w/2-.02,y,.06,.08,dw,dh)
def windows(k,d,xs,z=.85,m='glass'): # окна на правой стене, без света
    for x in xs: k.box(m,x,-d/2-.02,z,.42,.08,.55)
def shell(k,m,pts,a,t=.24,edge='eave'): # скаты по ломаной (y,z) вдоль оси x: сверху цвет крыши, торец и низ — тёмный край
    n=len(pts); xs=[-a+2*a*i/4 for i in range(5)]; top=max(z for y,z in pts); low=min(z for y,z in pts)
    # конёк и карниз чуть неровные, у конька крыша светлее
    P=[[(y,z+(k.r.uniform(-.03,.03) if 0<j<4 else 0)) for y,z in pts] for j in range(5)]; T=[.88+.24*(z-low)/(top-low) for y,z in pts]
    for j in range(4):
        for i in range(n-1):
            (y0,z0),(y1,z1),(y2,z2),(y3,z3)=P[j][i],P[j+1][i],P[j+1][i+1],P[j][i+1]
            k.add(m,[(xs[j],y0,z0),(xs[j+1],y1,z1),(xs[j+1],y2,z2),(xs[j],y3,z3)],[(0,1,2,3)],[T[i],T[i],T[i+1],T[i+1]])
            k.add(edge,[(xs[j],y0,z0-t),(xs[j+1],y1,z1-t),(xs[j+1],y2,z2-t),(xs[j],y3,z3-t)],[(3,2,1,0)],1)
    for i in range(n-1):
        for x in(-a,a): (y0,z0),(y1,z1)=pts[i],pts[i+1]; k.add(edge,[(x,y0,z0),(x,y1,z1),(x,y1,z1-t),(x,y0,z0-t)],[(0,1,2,3)],1)
    for i in(0,n-1): y,z=pts[i]; k.add(edge,[(-a,y,z),(a,y,z),(a,y,z-t),(-a,y,z-t)],[(0,1,2,3)],1)
def gable(k,m,wall,w,d,z,rh,o=.3,edge='eave',knee=None): # knee — ломаная амбарная крыша
    b=d/2+o; e=z-rh*o/(d/2); pts=[(-b,e),(0,z+rh),(b,e)]; top=[(-d/2,z),(0,z+rh),(d/2,z)]
    if knee: pts=[(-b,e),(-d*.3,z+rh*knee),(0,z+rh),(d*.3,z+rh*knee),(b,e)]; top=[(-d/2,z),(-d*.3,z+rh*knee),(0,z+rh),(d*.3,z+rh*knee),(d/2,z)]
    shell(k,m,pts,w/2+o,edge=edge)
    if wall:
        for x in(-w/2,w/2): k.add(wall,[(x,y,q-.02) for y,q in top],[tuple(range(len(top)))],.86)
def hip(k,m,w,d,z,rh,o=.32,top=0): # четыре ската к вершине или короткому коньку
    a,b=w/2+o,d/2+o; k.box('eave',0,0,z-.22,2*a,2*b,.22)
    k.add(m,[(-a,-b,z),(a,-b,z),(a,b,z),(-a,b,z),(-top,0,z+rh),(top,0,z+rh)],[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)],[.88]*4+[1.12]*2)
def cone(k,m,u,v,r,h): k.push(*uv(u,v)); k.lathe(m,[(r,0),(r*.9,h*.25),(.04,h)],14,1); k.M.pop()
def uv(u,v): return ((u+v)/math.sqrt(2),(v-u)/math.sqrt(2)) # u вправо по экрану, v вглубь
def grain(k): walls(k,'plaster',2.8,2.2,2.1); gable(k,'tile','plaster',2.8,2.2,2.1,1.5); door(k,2.8,.6,1.1); windows(k,2.2,(-.7,.6))
def timber(k):
    with k.at(.35,.5): walls(k,'board',2.8,2.2,1.8); gable(k,'honey','board',2.8,2.2,1.8,1.5,o=.4); windows(k,2.2,(.5,))
    with k.at(-.75,-1.5):
        for y,z in((-.5,.46),(.5,.46),(0,1.28)): k.rod('bark',(-1.5,y,z),(.3,y,z),.5,n=14,cap='cut',tint=1)
# Руда: крыша шахты, глыбы и вторая краска глыб — те же цвета, что у значков товаров; без руды — серая дранка и пустая порода.
ORES=dict(
 iron=(('46525e','8c9cac'),('6e2618','a8482e'),('8a5a48','b88a74')),coal=(('121216','3c3c46'),('101014','34343c'),('26262e','5a5a66')),
 copper=(('a84a18','f08e4c'),('94421e','d47a44'),('3a705a','6ca48a')),silver=(('a4b0bc','f6faff'),('80888e','dce2e6'),('a4acb2','fafcff')),
 gold=(('bc860c','ffdc4e'),('94620c','e8b43c'),('b8841c','fce088')),gems=(('7e1238','cc4074'),('7c1028','cc3c58'),('1c6840','48ac74')),
 tin=(('6e7674','b4bcb6'),('74756e','b8b8ae'),('8e8f86','d4d4c8')),diamonds=(('5a9cc4','c4ecfa'),('8cc4e0','eefaff'),('5aa8d4','b8ecff')),
 none=(('5e564a','948a78'),('4e4a42','847e74'),('6a655a','9c968a')))
for n,(roof,a,b) in ORES.items(): MATS.update({'roof-'+n:(*roof,.8,'tile' if n in('coal','gems','none') else 'plank'),'lump-'+n:(*a,3,'stone'),'vein-'+n:(*b,3,'stone')})
MATS.update(steel=('5a626a','c4ccd2',1,None),haft=('8a5c2c','d8a860',2,None))
ICO=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
def lump(k,m,u,v,z,r,shade=1): # гранёная глыба
    p=(1+5**.5)/2; P=[(-1,p,0),(1,p,0),(-1,-p,0),(1,-p,0),(0,-1,p),(0,1,p),(0,-1,-p),(0,1,-p),(p,0,-1),(p,0,1),(-p,0,-1),(-p,0,1)]
    x,y=uv(u,v); J=[k.r.uniform(.78,1.18)*r/1.9 for _ in P]; k.push(x,y,z,k.r.uniform(0,360))
    for f in ICO: k.add(m,[(a*j,b*j,c*j*.85) for (a,b,c),j in((P[i],J[i]) for i in f)],[(0,1,2)],shade*k.r.uniform(.72,1.12))
    k.M.pop()
def pile(k,ore,u,v,r,rows): # куча глыб: rows — сколько глыб в каждом слое
    for j,n in enumerate(rows):
        R=r*(1-j/len(rows))*.72
        for i in range(n):
            a=2*math.pi*(i+.5*j)/n+.4; lump(k,('vein-' if (i+j)%3==1 else 'lump-')+ore,u+(R*math.cos(a) if n>1 else 0),v+(R*math.sin(a) if n>1 else 0),.2*r+j*.27*r,k.r.uniform(.3,.42)*r,.7+.42*j/len(rows)) # низ кучи темнее
def mine(k,ore='none'): # каменный дом с трубой под крышей цвета руды, перед ним большая куча самой руды
    with k.at(.65,.75):
        k.push(*uv(.75,.7)); k.box('stone',0,0,0,.85,.85,4.1,taper=.8); k.box('foot',0,0,4,.95,.95,.26); k.M.pop()
        walls(k,'stone',2.6,2.1,1.5); gable(k,'roof-'+ore,'stone',2.6,2.1,1.5,1.55,o=.4)
    pile(k,ore,-.75,-1.35,1.3,(9,6,3,1))
def find(k,ore): # находка: глыбы на земле и кирка поперёк
    pile(k,ore,0,0,1.75,(12,9,5,2))
    P=lambda u,z,v=-1.75:(*uv(u,v),z)
    k.rod('haft',P(1.75,2.5),P(-.95,.95),.15,n=8,tint=1)
    H=[P(-1.75,2.05),P(-1.3,1.6),P(-.9,.95),P(-.72,.3),P(-.75,-.35)]
    for i,(p,q) in enumerate(zip(H,H[1:])): k.rod('steel',p,q,(.07,.17,.2,.15)[i],(.17,.2,.15,.05)[i],n=8,tint=1.1)
def meat(k): walls(k,'barnred',2.6,2.6,2.0); gable(k,'night','barnred',2.6,2.6,2.0,1.45,o=.22,edge='white',knee=.62); door(k,2.6,1.05,1.3,'white'); door(k,2.66,.7,1.1)
def wool(k): walls(k,'plaster',2.4,2.4,2.2); hip(k,'plum',2.4,2.4,2.2,2.1); door(k,2.4,.6,1.1); windows(k,2.4,(-.55,.55),1)
def tin(k):
    with k.at(.5,.4): walls(k,'stone',2.5,2.2,1.9); gable(k,'teal','stone',2.5,2.2,1.9,1.45); windows(k,2.2,(.3,)); k.rod('plank',(-1.7,0,.9),(-1.3,0,.9),1.05,n=18,cap='eave',tint=1)
    with k.at(-1.2,-.9): k.box('stone',0,0,0,2.1,2.1,.3); k.box('water',0,0,.24,1.7,1.7,.1)
def horses(k): walls(k,'plaster',3.5,2,1.75); gable(k,'blue','plaster',3.5,2,1.75,1.25); k.box('dark',0,-1.02,.06,1.5,.08,1.25)
def scrub(k): k.lathe('brick',[(1.62,0),(1.62,.3),(1.5,.32),(1.42,.9),(1.05,1.55),(.45,1.95),(.3,2.1),(.02,2.1)],24,1); k.box('foot',-1.45,0,0,.5,1.1,1.05); k.box('fire',-1.68,0,.08,.1,.65,.6)
def sugar(k):
    with k.at(.45,.3): walls(k,'pink',2.6,2.2,1.4); gable(k,'green','pink',2.6,2.2,1.4,1.4); windows(k,2.2,(.4,),.6)
    cone(k,'white',-1.35,-1.2,.62,1.7); cone(k,'white',-.25,-1.75,.5,1.35)
def tobacco(k): walls(k,'tobacco',2.3,2.3,2.5); hip(k,'thatch',2.3,2.3,2.5,1.8,o=.4); door(k,2.3,.65,1.3)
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
def furs(k): walls(k,'log',2.5,2.5,2.0); hip(k,'snow',2.5,2.5,2.0,1.9,o=.35); door(k,2.5,.6,1.1); windows(k,2.5,(.3,))
def diamonds(k):
    for x in(-1.25,1.25):
        for y in(-1.25,1.25): k.beam('plank',(x,y,0),(x*.12,y*.12,3.1),.3,tint=1)
    k.box('plank',0,0,3,.7,.7,.3)
    for u,v,r,h in((0,-.2,.75,2.1),(-.85,-.6,.5,1.2),(.8,-.75,.45,1.0)): k.push(*uv(u,v)); k.lathe('gem',[(r*.75,0),(r,h*.55),(.03,h)],6,1); k.M.pop()
ALL=dict(grain=grain,timber=timber,mine=mine,meat=meat,wool=wool,tin=tin,horses=horses,scrub=scrub,sugar=sugar,tobacco=tobacco,cotton=cotton,spices=spices,furs=furs,diamonds=diamonds)
ALL.update({'mine-'+n:(lambda k,n=n:mine(k,n)) for n in ORES if n not in('tin','diamonds','none')},**{'find-'+n:(lambda k,n=n:find(k,n)) for n in ORES if n!='none'})

