# То же, что cut_grid.py, но строки листа могут быть разной высоты: их границы задаются переменной ROW_BOUNDS.
# Пример: ROW_BOUNDS=0,185,385,640,1024 python3 cut_grid_rows.py <лист.png> 6 4 0.6 <атлас.png> <meta.json> <группа> <номер атласа> 999
# запуск: python3 cut_grid.py <лист.png> <столбцы> <строки> <масштаб> <атлас.png> <meta.json> <группа> <номер атласа> [ширина полосы снятия отсвета, 999 = весь объект]
import cv2, numpy as np, json, sys
src,C,Rw,k,out,meta,name,atl=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]),sys.argv[5],sys.argv[6],sys.argv[7],int(sys.argv[8])
im=cv2.imread(src).astype(np.float32); B,G,R=im[...,0],im[...,1],im[...,2]
m=np.minimum(R,B)-G
a=np.clip(1-(m-25)/(150-25),0,1)
Mg=np.array([255,0,255],np.float32); aa=np.maximum(a,.05)[...,None]
rgb=np.clip((im-(1-aa)*Mg)/aa,0,255)
# прижать остаток пурпура только на полупрозрачной кромке (в городе есть розоватая черепица, её не трогаем)
edge=(a<.98)[...,None]; b,g,r=rgb[...,0],rgb[...,1],rgb[...,2]
fix=np.dstack([np.minimum(b,np.maximum(g,r*.8)),g,r]); rgb=np.where(edge,fix,rgb)
H,W=a.shape; items=[]
import os
# границы строк в точках листа: строки бывают разной высоты (мелкие деревья сверху, крупные снизу)
BOUNDS=[float(v) for v in os.environ['ROW_BOUNDS'].split(',')]; assert len(BOUNDS)==Rw+1
# каждый связный кусок относится к той ячейке, где его центр: объект может чуть заходить в соседнюю ячейку
nl,lab,st,cen=cv2.connectedComponentsWithStats(cv2.dilate((a>.5).astype(np.uint8),np.ones((9,9),np.uint8)))
cell=np.full(nl,-1); 
for q in range(1,nl): cell[q]=sum(cen[q][1]>=b for b in BOUNDS[1:-1])*C+min(C-1,int(cen[q][0]*C/W))
own=cell[lab]
# BY_CELL=1: точки относятся к ячейке по своему месту, а не по связному куску. Нужно, когда соседние объекты почти касаются.
if os.environ.get('BY_CELL'):
    yy,xx=np.mgrid[0:H,0:W]; own=sum((yy>=b) for b in BOUNDS[1:-1])*C+np.minimum(C-1,xx*C//W)
for j in range(Rw):
  for i in range(C):
    mine=(own==j*C+i); ys,xs=np.where(mine&(a>.5)); p=4
    yy0,yy1,xx0,xx1=max(0,ys.min()-p),min(H,ys.max()+p),max(0,xs.min()-p),min(W,xs.max()+p)
    al=(a*mine)[yy0:yy1,xx0:xx1]; c=rgb[yy0:yy1,xx0:xx1]
    if k!=1:
        w,h=round(al.shape[1]*k),round(al.shape[0]*k); pm=cv2.resize(c*al[...,None],(w,h),interpolation=cv2.INTER_AREA); al=cv2.resize(al,(w,h),interpolation=cv2.INTER_AREA); c=pm/np.maximum(al,1e-3)[...,None]
    solid=(al>.5).astype(np.uint8); cc=c.copy()
    for _ in range(6):
        d=cv2.dilate(cc*solid[...,None],np.ones((3,3),np.uint8)); ds=cv2.dilate(solid,np.ones((3,3),np.uint8)); cc=np.where(solid[...,None]>0,cc,d); solid=ds
    c=np.where((al>.5)[...,None],c,cc)
    # пурпурный отсвет на листве у наружного края (полоса 30 точек): перевести в зелёный
    dist=cv2.distanceTransform((al>.5).astype(np.uint8),cv2.DIST_L2,3)
    bb,gg,rr=c[...,0],c[...,1],c[...,2]; RIM=float(sys.argv[9]) if len(sys.argv)>9 else 30
    mg=(dist<RIM)&(bb>gg+8)&(rr>gg+8) if RIM<100 else (rr>gg+6)&(bb>gg*.9)
    lum=(.3*rr+.6*gg+.1*bb)
    c=np.where(mg[...,None],np.dstack([lum*.45,lum*.95,lum*.75]) if RIM<100 else np.dstack([gg*.72,gg,np.minimum(rr,gg*1.18+8)]),c)
    t=np.dstack([np.clip(c,0,255),al*255]).astype(np.uint8)
    # опора: середина нижней кромки (нижние 12% высоты)
    h=t.shape[0]; low=t[int(h*.88):,:,3]; xs=np.where(low.max(0)>128)[0]; rows=np.where(t[...,3].max(1)>128)[0]
    items.append((t,int((xs.min()+xs.max())/2),int(rows[-1]-3)))
Hm=max(t.shape[0] for t,_,_ in items); Wt=sum(t.shape[1]+2 for t,_,_ in items)
A=np.zeros((Hm,Wt,4),np.uint8); x=0; M=[]
for t,ax,ay in items:
    A[:t.shape[0],x:x+t.shape[1]]=t; M.append([atl,x,0,t.shape[1],t.shape[0],ax,ay]); x+=t.shape[1]+2
cv2.imwrite(out,A); json.dump({name:M},open(meta,'w')); print(A.shape,json.dumps(M))
chk=[]
for bg in [(60,105,95),(150,175,160),(40,40,40)]:
    al=A[...,3:4].astype(np.float32)/255; chk.append((A[...,:3]*al+np.array(bg)*(1-al)).astype(np.uint8))
cv2.imwrite('chk.jpg',cv2.resize(np.vstack(chk),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,90])
