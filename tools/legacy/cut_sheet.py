# Нарезка листа деревьев на пурпурном фоне: ключ, снятие пурпурной каймы, масштаб, атлас
# запуск: python3 cut_oaks.py <лист.png> <ширина самого широкого дерева в точках> <атлас.png> <meta.json> <имя группы> <номер атласа>
import cv2, numpy as np, json, sys
src,WMAX,out,meta,name,atl=sys.argv[1],int(sys.argv[2]),sys.argv[3],sys.argv[4],sys.argv[5],int(sys.argv[6])
im=cv2.imread(src).astype(np.float32); B,G,R=im[...,0],im[...,1],im[...,2]
m=np.minimum(R,B)-G                      # «пурпурность»: у фона около 255, у листвы меньше нуля
a=np.clip(1-(m-25)/(150-25),0,1)
# вычесть фон из полупрозрачных точек, потом прижать остаток пурпура
M=np.array([255,0,255],np.float32); aa=np.maximum(a,.05)[...,None]
rgb=np.clip((im-(1-aa)*M)/aa,0,255); b,g,r=rgb[...,0],rgb[...,1],rgb[...,2]
b=np.minimum(b,g*.75); r=np.minimum(r,g*1.12+6); rgb=np.dstack([b,g,r])
a8=(a*255).astype(np.uint8)
n,lab,st,_=cv2.connectedComponentsWithStats((a8>128).astype(np.uint8))
boxes=sorted([st[i] for i in range(1,n) if st[i][4]>20000],key=lambda s:(s[1]//(im.shape[0]//2),s[0]))
k=WMAX/max(s[2] for s in boxes); items=[]
for i,s in enumerate(boxes):
    x,y,w,h=s[:4]; p=6; x0,y0=max(0,x-p),max(0,y-p); x1,y1=min(im.shape[1],x+w+p),min(im.shape[0],y+h+p)
    al=(a[y0:y1,x0:x1]*(cv2.dilate((lab[y0:y1,x0:x1]==[j for j in range(1,n) if st[j][0]==s[0] and st[j][1]==s[1]][0]).astype(np.uint8),np.ones((9,9),np.uint8))>0))
    pm=rgb[y0:y1,x0:x1]*al[...,None]
    W,H=round((x1-x0)*k),round((y1-y0)*k)
    pm=cv2.resize(pm,(W,H),interpolation=cv2.INTER_AREA); al=cv2.resize(al,(W,H),interpolation=cv2.INTER_AREA)
    c=pm/np.maximum(al,1e-3)[...,None]
    # растянуть цвет края в прозрачные точки, чтобы при уменьшении в игре не было тёмной каймы
    solid=(al>.5).astype(np.uint8); cc=c.copy()
    for _ in range(6):
        d=cv2.dilate(cc*solid[...,None],np.ones((3,3),np.uint8)); ds=cv2.dilate(solid,np.ones((3,3),np.uint8))
        cc=np.where(solid[...,None]>0,cc,d); solid=ds
    c=np.where((al>.5)[...,None],c,cc)
    t=np.dstack([np.clip(c,0,255),al*255]).astype(np.uint8)
    # опора: низ ствола, ищем в средней половине ширины, чтобы свисающие ветви не мешали
    q0=W//4; mid=t[:,q0:W-q0,3]; rows=np.where(mid.max(1)>128)[0]; bot=rows[-1]; xs=np.where(mid[max(0,bot-4):bot+1].max(0)>128)[0]+q0
    items.append((t,int(xs.mean()),int(bot-2)))
Hm=max(t.shape[0] for t,_,_ in items); Wt=sum(t.shape[1]+2 for t,_,_ in items)
A=np.zeros((Hm,Wt,4),np.uint8); x=0; M=[]
for t,ax,ay in items:
    A[:t.shape[0],x:x+t.shape[1]]=t; M.append([atl,x,0,t.shape[1],t.shape[0],ax,ay]); x+=t.shape[1]+2
cv2.imwrite(out,A); json.dump({name:M},open(meta,'w')); print(A.shape,json.dumps(M))
chk=[]
for bg in [(60,105,95),(150,175,160),(40,40,40)]:
    al=A[...,3:4].astype(np.float32)/255; chk.append((A[...,:3]*al+np.array(bg)*(1-al)).astype(np.uint8))
cv2.imwrite('chk.jpg',cv2.resize(np.vstack(chk),None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC),[cv2.IMWRITE_JPEG_QUALITY,90])
