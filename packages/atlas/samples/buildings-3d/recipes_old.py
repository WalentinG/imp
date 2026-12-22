# Уровень N: N строений. Второй проект каждого типа — другая эпоха и другой силуэт.
from kit import Kit
def F1(k,n): # лесной двор: сруб, навес, водяная пила, лесопильный дом
    if n>=4:
        with k.at(1.6,4.6): k.hall(6.6,3.4,5.4,2.5,roof='tile',n=5); k.cupola(7.9,.7)
        with k.at(-2.7,-3.9,45): k.logs(2.4,.25,5)
    if n>=3:
        with k.at(-4.3,.9):
            k.tower(2.1,4.9,1.9,roof='tile')
            with k.push(0,-1.75,0): k.watermill(1.5)
    if n>=2:
        with k.at(-.9,2.1 if n>2 else 1.9):
            k.shed(4.2,2.6,2.3,1.5,'tile','gold'); 
            for y in(-.6,.6):
                with k.push(0,y,0): k.boards(3.4,1,8)
    with k.at(1.9,-.5): k.cabin(3.3,2.7,2,1.7,'tile',trim='gold')
    with k.at(-1.3 if n<4 else -.2,-1.7 if n<4 else -3.2,45): k.logs(2.2,.25,4 if n>1 else 3)
    if n>=3:
        with k.at(3.1,-3,0): k.boards(2,1,5)
def F2(k,n): # паровая лесопилка: кирпич, сланец, труба
    if n>=4:
        with k.at(-1.5,4.2): k.hall(7.4,3.6,4.4,2.1,'brick','slate',2,6,'iron','gable',False,dorm=False)
        with k.at(3.9,4.6): k.brickstack(9,.75)
        with k.at(3.4,-2.6,45): k.logs(2.4,.25,5)
        with k.at(.4,-4,45): k.logs(2.4,.25,4)
    if n>=3:
        with k.at(-4.6,.3): k.headcrane()
    if n>=2:
        with k.at(-1.4,1.7): k.shed(4.6,2.6,2.2,1.4,'slate','iron',4); 
        with k.at(-1.4,1.7):
            for y in(-.6,.6):
                with k.push(0,y,0): k.boards(3.8,1,8)
    with k.at(1.9,-.2): k.cabin(3.4,2.7,2,1.7,'slate',trim='beam')
    with k.at(-1.5,-1.8,45): k.logs(2.3,.25,3 if n<2 else 4)
def P1(k,n): # мясо: молочная усадьба
    with k.at(-1.5,-1.8): churns(k,(0,3,4,6,8)[n])
    if n<3:
        with k.at(-3,-1.3): stackhay(k,1)
    if n>=3:
        with k.at(-4.3,-2.4): stackhay(k,1.15)
    if n>=4:
        with k.at(.6,4.9): k.hall(7,3.6,5.2,2.5,n=5); 
        with k.at(.6,4.9): k.cupola(7.7,.8)
        with k.at(5.2,1.6,sc=.9): k.barn(3.6,2.8,2,2,shape='gambrel')
    if n>=3:
        with k.at(-4.2,1): k.round(1.35,4.9,2)
    if n>=2:
        with k.at(-.9,2): k.barn(4.8,3.3,2,2.5,'plaster',shape='gambrel')
    with k.at(1.9,-.6): k.cottage()
    if n>2:
        with k.at(3.5,-3,20): k.cart('hay')
def P2(k,n): # скотный двор: камень, сланец, башня-сенник
    with k.at(-1.5,-1.8): churns(k,(0,3,4,6,8)[n])
    if n<3:
        with k.at(-3,-1.3): stackhay(k,1)
    if n>=3:
        with k.at(-4.3,-2.4): stackhay(k,1.15)
    if n>=4:
        with k.at(-1.2,5): k.hall(7.6,3.6,3.7,2.5,'brick','slate',2,6,'iron','gable',False,dorm=False); 
        with k.at(3.7,4): k.tower(2.2,8.2,2.6,'brick','slate',trim='gold',win=False)
        with k.at(3.7,4):
            for sd in 'xy':
                with k.face(sd,2.56,2.56): k.clock(6.6,.75); k.window(0,2,.5,.8,False,False)
    if n>=3:
        with k.at(-4.5,.8): k.round(1.5,4.6,1.7,'stonew','slate','iron')
    if n>=2:
        with k.at(-.9,1.9): k.barn(5,3.2,2.1,2.4,'stonew','slate',trim='iron',shape='gambrel')
    with k.at(2.1,-.5): k.cottage(3.2,2.7,1.9,1.7,'stonew','slate',False,False,'iron','red')
    with k.at(.3,-2.9): k.fence([(-2,0),(0,0)] if n<3 else [(-2.6,0),(1.6,0)])
C=('red','blue','yellow','white','greenc')
def H1(k,n): # шерсть: суконный двор
    if n>=4:
        with k.at(1,4.8): k.hall(6.8,3.5,5.2,2.3,floors=3,n=6,dorm=False); k.cupola(7.4,.75)
        with k.at(-3.7,-2.6,-45): k.cloth(('greenc','red','yellow'),3,1.9)
    if n>=3:
        with k.at(-4.2,1): k.tower(1.9,5.6,2)
        with k.at(-1.3,-1.9,-45): k.cloth(('yellow','blue','red'),3,1.9)
    if n>=2:
        with k.at(-.9,2.1): k.barn(4.6,3.1,2.1,2.2,'plaster',fill='wool')
        with k.at(3.4,-3): 
            for i in range(3 if n<4 else 5): k.bale(i*.55-.6,(i%2)*.7,0 if i<3 else .6,'wool')
    with k.at(1.9,-.5): k.cottage(shutter='blue')
    if n<3:
        with k.at(-1.2,-1.6,-45): k.cloth(('red','blue')[:n],1.2*n,1.7)
def H2(k,n): # суконная фабрика
    if n>=4:
        with k.at(-.6,4.8): k.hall(8,3.6,5.6,1.8,'brick','slate',3,7,'iron','gable',False,dorm=False)
        with k.at(4.7,3.4): k.brickstack(9.4,.75)
        with k.at(-3.9,-2.7,-45): k.cloth(('blue','white','red'),3,1.9)
    if n>=3:
        with k.at(-4.6,.9):
            k.tower(2.1,5.4,1.9,'brick','slate',trim='iron')
            with k.push(0,-1.75,0): k.watermill(1.4)
    if n>=2:
        with k.at(-.8,2): k.barn(4.8,3,2.2,1.9,'brick','slate','wool','iron')
        with k.at(3.6,-2.8):
            for i in range(3 if n<4 else 5): k.bale(i*.55-.6,(i%2)*.7,0 if i<3 else .6,'wool')
    with k.at(2,-.4): k.cottage(3.2,2.7,1.9,1.7,'brick','slate',False,False,'iron','white')
    with k.at(-1.2,-1.9,-45): k.cloth(('blue','white','red')[:max(1,n)],1.15*min(3,n)+.1,1.8)
def mine(ore):
    def M1(k,n): # горняцкий посёлок: деревянный копёр
        if n>=4:
            with k.at(1.4,4.9): k.hall(6,3.4,5,2.4,'stonew',n=5)
            with k.at(4.6,3): k.brickstack(8.2,.7)
            with k.at(3.5,-3.4,0,sc=1.1): k.heap(ore,0,0,1.3,1.4)
        if n>=3:
            with k.at(-4.2,1.6): k.headframe(6.2 if n>3 else 5.6,1.9,roof='tile')
        if n>=2:
            with k.at(.8,2): k.barn(4,2.9,2.1,2,'stonew',fill=ore)
        with k.at(-1,-.2): k.portal()
        with k.at(-2.5,-2.2,0): k.minecart(ore)
        with k.at(1.1,-1.8): k.heap(ore,0,0,.9 if n<3 else 1.15,1 if n<3 else 1.25)
        if n>=2:
            with k.at(-.3,-3.2): k.minecart(ore)
        if n>=3:
            with k.at(3.3,-1.1): k.cart(ore)
    return M1
def mine2(ore):
    def M2(k,n): # паровая шахта
        if n>=4:
            with k.at(-4,3.6): k.headframe(8,2.2,'iron',wr=1.15)
            with k.at(4.9,2.6): k.brickstack(9.6,.8)
            with k.at(4.4,-2.2,0): k.heap(ore,0,0,1.5,1.6)
        if n>=3:
            with k.at(2.2,3.9): k.hall(4,3,5.4,1.8,'brick','slate',3,3,'iron','gable',False,dorm=False); k.beam('iron',(-3.6,0,4.7),(-1.4,0,5.1),.3,.5); k.rod('iron',(-3.5,0,0),(-3.5,0,4.7),.09)
        if n>=2:
            with k.at(2.2,0): k.barn(3.4,2.6,2,1.6,'brick','slate',ore,'iron')
        with k.at(-1.4,0): k.portal(roof='slate')
        with k.at(-3.1,-1.7): k.minecart(ore)
        with k.at(.2,-2.2): k.heap(ore,0,0,.95 if n<3 else 1.2,1.05 if n<3 else 1.3)
        if n>=2:
            with k.at(-1.3,-3): k.minecart(ore)
        if n>=3:
            with k.at(2.4,-3.2): k.cart(ore)
    return M2
def W1(k,n): # олово на болоте: свайный промысел
    if n>=4:
        with k.at(1.4,5.2): k.stilts(6.4,3.6,.7)
        with k.at(1.4,5.2,0,.8): k.hall(6,3.2,4.8,2.3,n=5)
        with k.at(5.3,2.8): k.brickstack(8,.65)
    if n>=3:
        with k.at(-4.2,1.7): k.tower(2,5.6,2,'wattle')
        with k.at(-4.2,1.7,0,2.2):
            with k.push(0,-1.35,0): k.wheel(1.5,.4)
    if n>=2:
        with k.at(-.6,2.5): k.stilts(4.4,3,.7)
        with k.at(-.6,2.5,0,.8): k.barn(4.2,2.8,1.9,1.9,fill='tin')
    with k.at(1.7,-.5): k.stilts(3.3,2.7,.7)
    with k.at(1.7,-.5,0,.8): k.cottage(3,2.4,1.7,1.5)
    with k.at(-1.5,-1.6): k.box('water',0,0,0,2.4,1.8,.06,1); k.fence([(-1.3,-1),(1.3,-1)],.4); k.heap('tin',.2,.1,.7,.8)
    if n>=2:
        with k.at(-3.6,-1.5): k.heap('tin',0,0,.75,.85)
    if n>=3:
        with k.at(.6,-3.3): k.cart('tin')
    if n>=4:
        with k.at(3.6,-3.2): k.heap('tin',0,0,1.2,1.3)
def W2(k,n): # драга и плавильня
    if n>=4:
        with k.at(-.2,5): k.hall(6.8,3.4,4.2,1.9,'brick','slate',2,5,'iron','gable',False,dorm=False)
        with k.at(4.6,3.6): k.brickstack(9,.75)
        with k.at(-5,3.8): k.brickstack(7,.6)
    if n>=3:
        with k.at(-3.9,.6): k.stilts(2.4,2,.5); 
        with k.at(-3.9,.6,0,.6): k.headframe(5,1.6)
    if n>=2:
        with k.at(-.4,2.2): k.shed(4.4,2.8,2.3,1.5,'slate','iron',floor=True); k.heap('tin',0,0,1.1,1.3,z=.2)
    with k.at(1.8,-.4): k.stilts(3.2,2.6,.6)
    with k.at(1.8,-.4,0,.75): k.cabin(3,2.4,1.8,1.5,'slate')
    with k.at(-1.4,-1.9): k.barrel(-.6,0); k.barrel(.1,.3); k.heap('tin',.2,-1.1,.7,.8)
    if n>=3:
        with k.at(1.2,-3.4): k.minecart('tin')
    if n>=4:
        with k.at(3.7,-3): k.heap('tin',0,0,1.3,1.4)
def R1(k,n):
    with k.at(.6,1): k.barn(4.8,2.8,2.1,2,'plaster',gate='x'); k.face('y',4.8,2.8); [k.gate(a,1,1.7,True,None) for a in(-1.4,1.3)]; k.M.pop()
    with k.at(0,-2.6): k.fence([(-2.6,1.2),(-2.6,-1),(1.7,-1)])
def R2(k,n):
    with k.at(.4,1.2): k.hall(5,2.8,2.6,1.8,'brick','slate',1,4,'iron','gable',False,dorm=False,portal=False); k.cupola(4.2,.55); k.face('x',5,2.8); k.gate(0,1.4,1.9,True,'hay'); k.M.pop()
    with k.at(0,-2.6): k.fence([(-2.6,1.2),(-2.6,-1),(1.7,-1)],m='white')
def S1(k,n):
    with k.at(.8,.4): k.cabin(2.9,2.4,1.8,1.5,'tile',trim='gold')
    with k.at(-1.6,-1.2,45): k.logs(1.6,.17,4)
    with k.at(.9,-2.4): k.lathe('cut',[(.32,0),(.3,.55)],12,1); k.beam('fresh',(.1,0,.55),(.6,-.3,1.2),.07); k.box('iron',.08,0,.5,.3,.08,.2)
def S2(k,n):
    with k.at(.8,.6): k.shed(3,2.2,2,1.3,'thatch'); k.push(0,.2,0); k.logs(2.4,.16,5); k.M.pop()
    with k.at(-1.7,-.7): k.lathe('thatch',[(1.05,0),(1.0,.5),(.7,1.2),(.2,1.75),(.05,1.8)],18,1); k.box('dark',-.95,0,0,.2,.6,.7)
    with k.at(.4,-2,45): k.logs(1.4,.17,3)
def U1(k,n): # сахар: плантация
    if n>=4:
        with k.at(1.6,5): k.hall(6.6,3.4,5.2,2.3,'plastery',n=5); k.face('y',6.6,3.4); k.portico(3,4.4); k.M.pop()
        with k.at(5.6,1.4): k.palm(4.6)
        with k.at(-3.8,4.6): k.brickstack(7.6,.65)
    if n>=3:
        with k.at(-4.2,1): k.round(1.6,3.9,1.9,'plaster','tile'); 
        with k.at(-4.2,1,0,4.6): sails(k,-1.9,2.6)
    if n>=2:
        with k.at(-.8,2.1): k.shed(4.2,2.8,2.4,1.5,'tile','gold'); k.rod('iron',(-.4,0,.3),(-.4,0,1.7),.42); k.rod('iron',(.45,0,.3),(.45,0,1.7),.42); k.box('plank',0,0,0,2,1.6,.3)
    with k.at(1.9,-.5): k.cottage(wall='plastery',shutter='greenc')
    with k.at(-1.3,-1.5,sc=1.25): k.cane(22,1.7)
    if n>=2:
        with k.at(-2.8,-1.9,sc=1.25): k.cane(22,1.7)
    if n>=3:
        with k.at(.2,-3): k.cart('cane'); [k.barrel(x,1.4) for x in(1,1.75)]
    if n>=4:
        with k.at(3.4,-2.8): [k.barrel(x*.72,y*.72) for x in range(3) for y in range(2)]; k.barrel(.4,.36,.78); k.barrel(1.1,.36,.78)
def sails(k,x,r):
    import math
    with k.push(x,0,0):
        k.rod('beam',(-.35,0,0),(1.8,0,.1),.16); k.ball('gold',-.4,0,0,.2)
        for i in range(4):
            a=math.pi/4+i*math.pi/2; c,q=math.cos(a),math.sin(a); k.beam('beam',(-.2,0,0),(-.2,c*r,q*r),.12)
            p=lambda t,o:(-.2,c*r*t-q*o,q*r*t+c*o); k.add('white',[p(.22,.05),p(1,.05),p(1,.72),p(.22,.72)],[(0,1,2,3)],1)
            for t in(.25,.5,.75,1): k.beam('beam',p(t,0),p(t,.75),.06)
            k.beam('beam',p(.22,.74),p(1,.74),.06)
def U2(k,n): # местная сахароварня: солома и глина
    if n>=4:
        with k.at(.6,5): k.hall(6.6,3.6,3.8,2.7,'adobel','thatch',2,5,'beam',dorm=False,fl=False)
        with k.at(4.8,3): k.brickstack(8,.7,'adobe')
        with k.at(-3.6,4): k.palm(5.4)
    if n>=3:
        with k.at(-4.1,1): k.round(1.5,4,2.2,'adobel','shake','iron')
    if n>=2:
        with k.at(-.8,2.1): k.shed(4,2.8,2.2,1.8,'thatch'); k.rod('fresh',(0,0,0),(0,0,1.7),.5); k.beam('fresh',(0,0,1.8),(-3,-1.6,1.1),.16)
    with k.at(1.8,-.5): k.cottage(3.1,2.6,1.8,1.8,'adobel','thatch',False,False,'beam','blue')
    with k.at(-1.3,-1.6,sc=1.25): k.cane(22,1.7)
    if n>=2:
        with k.at(-2.9,-1.9,sc=1.25): k.cane(22,1.7)
    if n>=3:
        with k.at(.3,-3): k.cart('cane')
    if n>=4:
        with k.at(3.4,-2.8): [k.barrel(x*.72,y*.72) for x in range(3) for y in range(2)]
def T1(k,n): # табак
    if n>=4:
        with k.at(1.4,5): k.hall(6.6,3.4,5.4,2.3,n=5); k.face('y',6.6,3.4); k.portico(6,4.7,6); k.M.pop()
        with k.at(5.1,1.6,sc=.85): dry(k)
    if n>=3:
        with k.at(-4.2,1.2): k.tower(2,5.6,2,'plaster')
    if n>=2:
        with k.at(-.8,2.2): dry(k)
    with k.at(1.9,-.6): k.cottage(roof='shake',trim='gold')
    with k.at(-1.4,-1.6,-45,sc=1.2): k.shedrack()
    if n>=2:
        with k.at(-3.7,-1.9,-45,sc=1.2): k.shedrack()
    if n>=3:
        with k.at(.9,-3.2): k.cart('tobacco')
    if n>=4:
        with k.at(3.6,-3): [k.barrel(x*.72,y*.72) for x in range(3) for y in range(2)]
def dry(k,roof='tile',trim='gold',h=2.6,m='tobacco'):
    k.shed(4.6,2.8,h,1.9,roof,trim,4); [k.hang(m,4.1,z,11,y,.95) for y in(-1.1,0,1.1) for z in(h-.15,h-1.25)]
def shedrack(k):
    for x in(-.8,.8): k.beam('fresh',(x,-.35,0),(x,0,1.7),.09); k.beam('fresh',(x,.35,0),(x,0,1.7),.09)
    k.hang('tobaccog',1.7,1.65,7,0,1)
Kit.shedrack=shedrack
def headcrane(k): # лебёдка для брёвен
    import math
    k.box('beam',0,0,0,2.2,2.2,.3); k.beam('beam',(0,0,0),(0,0,5.6),.34); k.beam('beam',(-1.2,-1.2,.2),(0,0,3.6),.2); k.beam('beam',(1.2,1.2,.2),(0,0,3.6),.2); k.beam('beam',(-1.2,1.2,.2),(0,0,3.6),.2); k.beam('beam',(1.2,-1.2,.2),(0,0,3.6),.2)
    k.beam('beam',(-1.1,1.1,5.1),(1.9,-1.9,6.6),.28); k.beam('beam',(0,0,3.8),(1.1,-1.1,6.1),.18); k.rod('rope',(1.8,-1.8,6.5),(1.8,-1.8,3.9),.05)
    with k.push(1.8,-1.8,3.5,45): k.rod('bark',(-1.2,0,0),(1.2,0,.1),.3,cap='cut')
    with k.push(-.3,.3,1.3,45): k.rod('bark',(0,-.6,0),(0,.6,0),.27,cap='cut')
Kit.headcrane=headcrane
def T2(k,n):
    if n>=4:
        with k.at(-.4,5.1): k.hall(7,3.4,4.4,2,'brick','slate',2,6,'iron','gable',False,dorm=False)
        with k.at(4.6,3.4): k.brickstack(8.6,.7)
    if n>=3:
        with k.at(-4.3,1.2): dry2(k)
    if n>=2:
        with k.at(-.6,2.2): dry(k,'shake','beam',2.7)
    with k.at(1.9,-.6): k.cabin(3.2,2.6,1.9,1.6,'shake')
    with k.at(-1.4,-1.6,-45,sc=1.2): k.shedrack()
    if n>=2:
        with k.at(-3.7,-1.9,-45,sc=1.2): k.shedrack()
    if n>=3:
        with k.at(.9,-3.2): k.cart('tobacco')
    if n>=4:
        with k.at(3.6,-3): [k.barrel(x*.72,y*.72) for x in range(3) for y in range(2)]
def dry2(k): # высокая сушильня с дощатыми рёбрами
    k.box('dark',0,0,0,2.1,2.1,5.2,1)
    for i in range(8):
        for sd in 'xy':
            with k.face(sd,2.2,2.2): k.box('log',-1+i*.285,.03,0,.2,.1,5.3)
    for z in(0,1.7,3.4,5.1): k.box('beam',0,0,z,2.4,2.4,.16)
    k.hip(2.2,2.2,5.3,1.8,'shake',trim='iron',top=0); k.box('beam',0,0,6.7,.8,.8,.7); k.hip(.8,.8,7.4,.6,'shake',trim='iron',top=0,o=.2)
def C1(k,n): # хлопок
    if n>=4:
        with k.at(1.4,5.1): k.hall(6.8,3.4,5.4,2.1,'plaster','slate',n=5); k.face('y',6.8,3.4); k.portico(6.2,4.8,6); k.M.pop(); k.cupola(7.2,.75)
        with k.at(4.2,-2.8): [k.bale(x*1.02,y*.7,z*.62) for z in range(3) for x in range(2) for y in range(2 if z<2 else 1)]
    if n>=3:
        with k.at(-4.3,1): k.press(5)
        with k.at(.7,-3.3): k.cart('cotton')
    if n>=2:
        with k.at(-.6,2.1): k.barn(4.6,3.1,2.2,2.1,'plaster','slate',fill='cotton')
    with k.at(1.9,-.5): k.cottage(3.4,2.7,1.9,1.7,'plaster','slate',False,shutter='greenc')
    with k.at(-1.6,-1.5):
        for i in range(3 if n<2 else 6): k.bale((i%3-1)*.4-(i//3)*.2,(i%3-1)*-.75,0 if i<3 else .62)
def C2(k,n):
    if n>=4:
        with k.at(-.4,5): k.hall(7.8,3.6,5.6,1.8,'brick','tile',3,7,'iron','gable',False,dorm=False)
        with k.at(4.9,3.4): k.brickstack(9.4,.75)
        with k.at(4.2,-2.8): [k.bale(x*1.02,y*.7,z*.62) for z in range(3) for x in range(2) for y in range(2 if z<2 else 1)]
    if n>=3:
        with k.at(-4.4,1): k.tower(2,5.4,2,'brick','tile',trim='gold')
        with k.at(.7,-3.3): k.cart('cotton')
    if n>=2:
        with k.at(-.6,2.1): k.barn(4.6,3.1,2.2,2.1,'brick','tile',fill='cotton')
    with k.at(1.9,-.5): k.cabin(3.2,2.6,1.9,1.6,'tile',trim='beam')
    with k.at(-1.6,-1.5):
        for i in range(3 if n<2 else 6): k.bale((i%3-1)*.4-(i//3)*.2,(i%3-1)*-.75,0 if i<3 else .62)
SP=('paprika','turmeric','cinnamon','clove','pepper')
def spices(k,n):
    for i in range(n): k.dish(SP[i%5],((i%3)-1)*.9-(i//3)*.65,-((i%3)-1)*.9-(i//3)*.65,.52)
def I1(k,n): # пряности: торговая фактория
    if n>=4:
        with k.at(1.2,5): k.hall(6.6,3.5,5.2,2.2,'plasterp',n=5); k.push(0,0,6.8); k.lathe('plaster',[(1.25,-.6),(1.25,1.1)],20,1); k.lathe('gold',[(1.4,1.1),(1.42,1.4),(1.15,2.1),(.6,2.6),(.1,2.85)],20,1); k.finial(0,0,2.8,1.7); k.M.pop()
        with k.at(5.3,1.8): k.palm(4.8)
    if n>=3:
        with k.at(-4.2,1.1): k.tower(1.9,5.6,2,'plasterp')
    if n>=2:
        with k.at(-.7,2.1): k.shed(4.4,2.8,2.4,1.6,'tile','gold'); [k.dish(SP[i%5],(i%4-1.5)*1,-.6+1.2*(i//4),.45) for i in range(8)]
    with k.at(1.9,-.4): k.cottage(wall='plasterp',shutter='blue')
    with k.at(-1.5,-1.7,sc=1.2): spices(k,(0,3,3,5,6)[n])
    if n>=3:
        with k.at(2,-3.1): k.sacks(4)
    if n>=4:
        with k.at(4,-1.9): spices(k,3)
def I2(k,n): # пагоды и бамбук
    def pag(w,h,t):
        k.body('adobel',w,w,h)
        for i in range(t):
            q=w*(1-.2*i); z=h+i*1.45
            with k.face('x',q,q): k.window(0,z-1.05,.42,.62,False,False,trim='red')
            with k.face('y',q,q): k.window(0,z-1.05,.42,.62,False,False,trim='red')
            k.hip(q,q,z,.8,'tile',o=.5,trim='gold' if i==t-1 else 'red',top=q*.38 if i<t-1 else 0)
            if i<t-1: k.box('adobel',0,0,z+.3,q*.8,q*.8,1.2,1)
    if n>=4:
        with k.at(1.2,4.6): pag(4.4,3,4)
        with k.at(5.2,1.4): k.palm(4.6)
        with k.at(-3.8,4): k.palm(5)
    if n>=3:
        with k.at(-4,1): pag(2.1,2.3,3)
    if n>=2:
        with k.at(-.8,2): k.shed(4.2,2.7,2.2,1.9,'thatch',floor=True); k.push(0,0,.2); [k.dish(SP[i%5],(i%4-1.5)*1,-.6+1.2*(i//4),.45) for i in range(8)]; k.M.pop()
    with k.at(1.8,-.4): k.stilts(3,2.5,.7)
    with k.at(1.8,-.4,0,.8): k.cabin(2.7,2.2,1.6,1.8,'thatch','fresh',stack=False)
    with k.at(-1.5,-1.7,sc=1.2): spices(k,(0,3,3,5,6)[n])
    if n>=4:
        with k.at(4,-1.9): spices(k,3)
def N1(k,n): # меха: форт
    if n>=4:
        with k.at(.6,4.9): k.cabin(6.6,3.8,3.8,2.5,'tile',trim='gold'); k.cupola(6.6,.7)
        with k.at(4.7,2.4): blockhouse(k,'tile')
        with k.at(0,-4,-45): k.palisade([(-6,0),(-1,0)],1.5); k.palisade([(1,0),(6,0)],1.5); [k.rod('log',(x,0,0),(x,0,2.6),.2) for x in(-1,1)]; k.beam('log',(-1.4,0,2.5),(1.4,0,2.5),.26)
        with k.at(.6,4.9,0,7.6): k.flag(2.6)
    if n>=3:
        with k.at(-4.2,1.2): blockhouse(k,'tile')
    if n>=2:
        with k.at(-.8,2): k.cabin(4.2,2.9,2.1,1.9,'tile',trim='gold',gate='fur',stack=False)
    with k.at(1.9,-.5): k.cabin(3.2,2.6,1.9,1.6,'tile',trim='gold')
    with k.at(-1.5,-1.7,-45): k.rack('furl',2 if n<3 else 3)
    if n>=2:
        with k.at(3.6,-2.5): k.bale(0,0,0,'fur'); k.bale(0,.75,0,'furl'); k.bale(0,.35,.62,'fur')
def blockhouse(k,roof):
    k.cabin(2.1,2.1,3,.1,roof,stack=False,win=False) if 0 else None
    r=.14
    k.box('dark',0,0,0,2,2,5.6,1)
    for j in range(11):
        for q in(-1,1): k.rod('log',(-1.3,q*1.05,r+j*.28),(1.3,q*1.05,r+j*.28),.15,cap='cut'); k.rod('log',(q*1.05,-1.3,.28+j*.28),(q*1.05,1.3,.28+j*.28),.15,cap='cut')
    k.box('plank',0,0,3.15,3,3,.16)
    for j in range(8):
        for q in(-1,1): k.rod('log',(-1.6,q*1.32,3.45+j*.28),(1.6,q*1.32,3.45+j*.28),.15,cap='cut'); k.rod('log',(q*1.32,-1.6,3.59+j*.28),(q*1.32,1.6,3.59+j*.28),.15,cap='cut')
    for sd in 'xy':
        with k.face(sd,2.9,2.9): k.window(0,4.1,.5,.6,False,False,trim='beam')
        with k.face(sd,2.4,2.4): k.door(0,.6,1.3,trim='beam') if sd=='x' else k.window(0,1.2,.4,.5,False,False,trim='beam')
    k.hip(2.8,2.8,5.7,1.7,roof,trim='gold',top=0)
def N2(k,n): # зимовье на сваях, ели и сланец
    if n>=4:
        with k.at(.4,5): k.cabin(6.8,3.8,3.8,2.7,'slate',trim='iron')
        for u,v,h in((5.2,3.6,6),(6.2,2,4.6),(-4.6,4.6,6.4)):
            with k.at(u,v): k.fir(0,0,h)
        with k.at(.4,5,0,7.6): k.flag(2.4,'blue')
    if n>=3:
        with k.at(-4.2,1): k.stilts(2.6,2.2,2.6)
        with k.at(-4.2,1,0,2.8): k.cabin(2.2,1.9,1.5,1.5,'slate',stack=False,win=False)
        with k.at(-4.2,-.6): k.beam('fresh',(-.9,0,0),(0,0,2.8),.1); k.beam('fresh',(-.9,-.6,0),(0,-.6,2.8),.1)
    if n>=2:
        with k.at(-.8,2): k.cabin(4.2,2.9,2.1,1.9,'slate',gate='fur',stack=False)
    with k.at(1.9,-.5): k.cabin(3.1,2.6,1.9,1.6,'slate')
    with k.at(-1.5,-1.7,-45): k.rack('hide',2 if n<3 else 3)
    if n>=2:
        with k.at(3.6,-2.5): k.bale(0,0,0,'fur'); k.bale(0,.75,0,'furl'); k.bale(0,.35,.62,'fur')
def D1(k,n): # алмазы: белая миссия
    if n>=4:
        with k.at(1.2,5): k.hall(6.6,3.6,4.8,.9,'plaster','tile',n=5,dorm=False); k.push(0,0,5.4); k.lathe('plaster',[(1.4,-.4),(1.4,1.4)],20,1); k.lathe('blue',[(1.55,1.4),(1.55,1.7),(1.25,2.5),(.65,3),(.1,3.2)],20,1); k.finial(0,0,3.1,1.9); k.M.pop()
        with k.at(5,2): k.tower(1.7,6,1.6)
    if n>=3:
        with k.at(-4.2,1.2): k.headframe(5.6,1.8,roof='tile')
    if n>=2:
        with k.at(-.8,2): k.hall(4.2,2.8,2.5,1.4,'plaster','tile',1,4,dorm=False,fl=False)
    with k.at(1.9,-.5): k.cottage(3.4,2.7,1.9,1.2,roof='tile',shutter='blue')
    with k.at(-1.3,-1.5): k.crate(0,0,0,.95,'gem',10)
    with k.at(-2.6,-1.5): k.heap('gem',0,0,.5,.7,sz=.15)
    if n>=2:
        with k.at(-1.6,-2.9): k.crate(0,0,0,.95,'gem',30)
    if n>=3:
        with k.at(.9,-3.2): k.cart('gem')
    if n>=4:
        with k.at(3.6,-3): k.heap('gem',0,0,1,1.3,sz=.22)
def D2(k,n): # пустынный лагерь: шатры и глина
    def ad(w,d,h,m='adobe'):
        k.box(m,0,0,0,w,d,h,1,taper=.93)
        for i in range(int(w/.55)): k.rod('beam',(-w/2+.35+i*.55,-d/2-.28,h-.45),(-w/2+.35+i*.55,-d/2+.3,h-.45),.09)
        for q in(-1,1): k.box(m,0,q*(d/2*.93-.1),h,w*.93,.2,.28,1); k.box(m,q*(w/2*.93-.12),0,h-.01,.2,d*.93-.4,.27,1)
        with k.face('x',w,d): k.door(0,.6,1.2,trim='beam')
        with k.face('y',w,d): [k.window(a,h*.42,.42,.55,False,False,trim='blue') for a in(-w*.24,w*.24)]
    if n>=4:
        with k.at(1,4.8): ad(6.2,3.8,3.2); k.push(0,0,3.2); ad(4.2,2.8,2.4,'adobel'); k.push(0,0,2.4); ad(2.1,1.8,2.2); k.lathe('gold',[(.95,2.2),(.92,2.5),(.6,2.95),(.08,3.2)],18,1); k.finial(0,0,3.1,1.5); k.M.pop(); k.M.pop()
        with k.at(5.1,1.6): k.palm(4.8)
    if n>=3:
        with k.at(-4.2,1): k.box('adobe',0,0,0,2,2,5.4,1,taper=.8); k.push(0,0,5.4); k.hip(1.6,1.6,0,1.2,'tile',o=.3,top=0); k.M.pop(); [ (k.face(sd,1.9,1.9),k.window(0,3.6,.45,.7,False,False,trim='blue'),k.M.pop()) for sd in 'xy']
    if n>=2:
        with k.at(-.7,2): ad(4,2.9,2.7)
    with k.at(1.9,-.5): k.tent(3,2.6,2.3)
    with k.at(-1.3,-1.5): k.crate(0,0,0,.95,'gem',10)
    with k.at(-2.6,-1.5): k.heap('gem',0,0,.5,.7,sz=.15)
    if n>=2:
        with k.at(-1.6,-2.9): k.crate(0,0,0,.95,'gem',30)
    if n>=3:
        with k.at(.9,-3.2): k.cart('gem')
    if n>=4:
        with k.at(3.6,-3): k.heap('gem',0,0,1,1.3,sz=.22)
def churns(k,n):
    for i in range(n):
        q=i%4; x=(q-1.5)*.5-(i//4)*.45; y=-(q-1.5)*.5-(i//4)*.45
        k.lathe('milk',[(.24,0),(.26,.1),(.26,.55),(.14,.75),(.14,.88),(.2,.9),(.2,.98),(.05,1.02)],14,1,x,y,0); k.lathe('iron',[(.27,.42),(.27,.48)],14,1,x,y,0)
def stackhay(k,s): k.lathe('hay',[(.85*s,0),(1*s,.5*s),(.8*s,1.2*s),(.4*s,1.75*s),(.05,1.95*s)],18,1); k.rod('beam',(0,0,1.8*s),(0,0,2.4*s),.06)
ALL=dict(F=(F1,F2),p=(P1,P2),h=(H1,H2),b=(mine('orei'),mine2('coal')),w=(W1,W2),r=(R1,R2),s=(S1,S2),u=(U1,U2),t=(T1,T2),c=(C1,C2),i=(I1,I2),n=(N1,N2),d=(D1,D2))
