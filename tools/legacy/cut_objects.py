import cv2, numpy as np, json
PX=156  # atlas pixels per map cell
SHEETS={ # name: (cols, rows, widths in cells)
 'forest':(4,3,[1.0,1.4,1.6,1.8, 1.0,1.4,1.6,1.8, 1.2,1.6,0.75,0.9]),
 'mount':(3,3,[1.5,1.6,2.2, 1.5,2.2,2.4, 3.0,1.8,1.6]),
 'rocks':(3,3,[1.4,1.3,1.5, 1.6,1.1,2.5, 1.1,2.0,1.0]),
 'towns':(3,3,[2.6,2.0,1.6, 1.2,2.2,1.6, 0.9,1.8,1.6]),
 'econ':(4,4,[1.1,1.1,1.1,1.0, 1.1,0.9,0.9,0.9, 0.6,1.0,1.0,1.1, 0.8,0.8,0.9,0.7]),
 'ships':(4,3,[0.8,0.85,0.6,1.0, 0.8,1.0,0.95,1.1, 1.0,0.95,0.95,0.95]),
 'units':(3,3,[0.42,0.42,0.6, 0.6,0.42,0.62, 0.55,0.6,1.0]),
 'calib':(3,3,[1.0,1.0,1.5, 2.2,0.8,0.7, 1.4,0.9,1.1]),
 'gmount':(3,3,[2.2,2.2,2.2, 2.4,2.4,2.4, 3.0,2.0,2.2]),
 'cliffs':(4,2,[1.6]*8),
 'harbor':(4,3,[1.6,0.9,1.5,1.5, 1.0,1.0,0.85,0.95, 1.0,0.45,1.3,0.7]),
 'riverobj':(4,2,[0.9,0.9,0.8,0.8, 1.0,1.1,1.0,0.9]),
 'patches':(4,4,[1.6]*16),
}
def extract(name):
    cols,rows,wc=SHEETS[name]; img=cv2.imread(f'in/{name}.png').astype(np.float32); H,W=img.shape[:2]
    b,g,r=img[...,0],img[...,1],img[...,2]
    brd=np.concatenate([img[:8].reshape(-1,3),img[-8:].reshape(-1,3),img[:,:8].reshape(-1,3),img[:,-8:].reshape(-1,3)]); bg=np.median(brd,axis=0)
    bgmin=min(bg[0],bg[2]); mbg=bgmin-bg[1]; t1=min(110,mbg*.55); t0=t1-70
    mn=np.minimum(r,b); m=mn-g
    ao=np.clip((t1-m)/(t1-t0),0,1)
    solid=cv2.morphologyEx((ao>.5).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    nl,lab,st,cen=cv2.connectedComponentsWithStats(solid,8)
    groups={}
    for k in range(1,nl):
        if st[k,cv2.CC_STAT_AREA]<25: continue
        ci=min(cols-1,int(cen[k][0]/(W/cols))); ri=min(rows-1,int(cen[k][1]/(H/rows))); groups.setdefault(ri*cols+ci,[]).append(k)
    sh_all=np.clip((bgmin-mn)/90,0,1)*.5*(m>t1*.9)
    out=[]
    for idx in range(cols*rows):
        ks=groups.get(idx)
        if not ks: out.append(None); print(name,idx,'EMPTY'); continue
        U=np.isin(lab,ks).astype(np.uint8); ys,xs=np.where(U); pad=40
        x0,x1,y0,y1=max(0,xs.min()-pad),min(W,xs.max()+pad),max(0,ys.min()-pad),min(H,ys.max()+pad)
        Uw=U[y0:y1,x0:x1]; near=cv2.dilate(Uw,np.ones((13,13),np.uint8)).astype(np.float32); far=cv2.dilate(Uw,np.ones((61,61),np.uint8)).astype(np.float32)
        a_o=ao[y0:y1,x0:x1]*near; mw=np.maximum(m[y0:y1,x0:x1],0)
        sh=cv2.GaussianBlur((sh_all[y0:y1,x0:x1]*far).astype(np.float32),(0,0),2.5)
        gg=g[y0:y1,x0:x1]; r2=np.clip(r[y0:y1,x0:x1]-.85*mw,0,255); b2=np.clip(b[y0:y1,x0:x1]-.85*mw,0,255)
        obj=np.dstack([b2,gg,r2]); shc=np.zeros_like(obj); shc[:]=(22,30,24)
        a=np.maximum(a_o,sh*(1-a_o)); w=(a_o/np.maximum(a,1e-3))[...,None]
        rgba=np.dstack([obj*w+shc*(1-w),a*255]).clip(0,255).astype(np.uint8)
        if name in ('cliffs','patches'):  # приглушить слишком яркую зелень
            hsv=cv2.cvtColor(rgba[...,:3],cv2.COLOR_BGR2HSV).astype(np.float32); gm=((hsv[...,0]>32)&(hsv[...,0]<90)).astype(np.float32)
            hsv[...,0]-=7*gm; hsv[...,1]*=(1-.3*gm); hsv[...,2]*=(1-.12*gm); rgba[...,:3]=cv2.cvtColor(hsv.clip(0,255).astype(np.uint8),cv2.COLOR_HSV2BGR)
        sw=xs.max()-xs.min()+1; f=wc[idx]*PX/sw
        nw,nh=max(2,int(round(rgba.shape[1]*f))),max(2,int(round(rgba.shape[0]*f)))
        sm=cv2.resize(rgba,(nw,nh),interpolation=cv2.INTER_AREA if f<1 else cv2.INTER_LINEAR)
        ya,xa=np.where(sm[...,3]>10); sm=sm[ya.min():ya.max()+1,xa.min():xa.max()+1]
        ax=((xs.min()+xs.max())/2-x0)*f-xa.min(); ay=(ys.max()-y0)*f-ya.min()
        out.append((sm,int(round(ax)),int(round(ay))))
    return out
def pack(items,Wd=2048):
    order=sorted(range(len(items)),key=lambda i:-items[i][0].shape[0]); x=y=rowh=0; pos={}
    for i in order:
        h,w=items[i][0].shape[:2]
        if x+w+2>Wd: x=0; y+=rowh+2; rowh=0
        pos[i]=(x,y); x+=w+2; rowh=max(rowh,h)
    A=np.zeros((y+rowh,Wd,4),np.uint8)
    for i,(px,py) in pos.items():
        s=items[i][0]; A[py:py+s.shape[0],px:px+s.shape[1]]=s
    return A,pos
meta={}
for ai,(fname,names) in enumerate([('nature',['forest','mount','rocks','calib','gmount','cliffs','riverobj','patches']),('built',['towns','econ','ships','units','harbor'])]):
    items=[]; ref=[]
    for n in names:
        for j,o in enumerate(extract(n)):
            if o is None: continue
            ref.append((n,j)); items.append(o)
    A,pos=pack(items); cv2.imwrite(f'site/{fname}.webp',A,[cv2.IMWRITE_WEBP_QUALITY,88]); print(fname,A.shape)
    for i,(n,j) in enumerate(ref):
        s,ax,ay=items[i]; meta.setdefault(n,{})[j]=[ai,pos[i][0],pos[i][1],s.shape[1],s.shape[0],ax,ay]
    bgc=np.full(A.shape[:2]+(3,),(70,110,95),np.uint8); al=A[...,3:4].astype(np.uint16)
    chk=((A[...,:3].astype(np.uint16)*al+bgc.astype(np.uint16)*(255-al))//255).astype(np.uint8)
    cv2.imwrite(f'chk_{fname}.jpg',cv2.resize(chk,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,78])
# ground textures -> soft decals + patterns
gi=cv2.imread('in/ground.png'); H,W=gi.shape[:2]; D=192; dec=[]
rs=np.random.RandomState(5)
def blob(seed):
    r=np.random.RandomState(seed); n=cv2.resize(r.rand(5,5).astype(np.float32),(D,D),interpolation=cv2.INTER_CUBIC)
    yy,xx=np.mgrid[0:D,0:D].astype(np.float32); d=np.hypot((xx-D/2)/(D/2),(yy-D/2)/(D/2))+(n-.5)*.5
    a=np.clip((0.92-d)/.42,0,1); return a*a*(3-2*a)
cells=[]
for rr in range(4):
    for cc in range(4):
        x0,y0,x1,y1=int(cc*W/4)+6,int(rr*H/4)+6,int((cc+1)*W/4)-6,int((rr+1)*H/4)-6; cells.append(gi[y0:y1,x0:x1])
DA=np.zeros((3*D,4*D,4),np.uint8)
for i in range(12):
    c=cells[i]; h,w=c.shape[:2]; sq=cv2.resize(c[:, (w-h)//2:(w-h)//2+h],(D,D),interpolation=cv2.INTER_AREA)
    DA[(i//4)*D:(i//4+1)*D,(i%4)*D:(i%4+1)*D,:3]=sq; DA[(i//4)*D:(i//4+1)*D,(i%4)*D:(i%4+1)*D,3]=(blob(i+3)*255).astype(np.uint8)
cv2.imwrite('site/decals.webp',DA,[cv2.IMWRITE_WEBP_QUALITY,88])
road=cells[12]; h,w=road.shape[:2]; cv2.imwrite('site/road.webp',cv2.resize(road[:,int(w*.36):int(w*.62)],(96,192),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,88])
riv=cells[14]; h,w=riv.shape[:2]; cv2.imwrite('site/river.webp',cv2.resize(riv[:, (w-h)//2:(w-h)//2+h],(192,192),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,88])
json.dump(meta,open('meta.json','w')); print({k:len(v) for k,v in meta.items()})
a=cv2.imread('chk_nature.jpg'); b=cv2.imread('chk_built.jpg'); h=max(a.shape[0],b.shape[0])
pad=lambda z:np.vstack([z,np.zeros((h-z.shape[0],z.shape[1],3),np.uint8)])
cv2.imwrite('chk.jpg',np.hstack([pad(a),pad(b)]),[cv2.IMWRITE_JPEG_QUALITY,78])
