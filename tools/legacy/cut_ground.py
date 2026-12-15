import cv2, numpy as np, json
T=136; FE=32
def lines(f):
    on=f>0.45; runs=[]; s=None
    for i,v in enumerate(on):
        if v and s is None: s=i
        if not v and s is not None: runs.append((s,i-1)); s=None
    if s is not None: runs.append((s,len(on)-1))
    return runs
def cells(img,n):
    b,g,r=[img[...,i].astype(np.int16) for i in range(3)]
    pur=((np.minimum(r,b)-g)>50)
    res=[]
    for ax in (0,1):
        f=pur.mean(axis=ax); L=len(f); runs=lines(f); cuts=[]
        for k in range(n+1):
            e=k*L/n; near=[ru for ru in runs if abs((ru[0]+ru[1])/2-e)<L/n*0.25]
            cuts.append(min(near,key=lambda q:abs((q[0]+q[1])/2-e)) if near else (int(e)-1,int(e)))
        res.append([(max(0,cuts[k][1]+1+3),min(L,cuts[k+1][0]-3)) for k in range(n)])
    return res
def slice_(name,n):
    img=cv2.imread(f'in/{name}.png'); xs,ys=cells(img,n)
    return [cv2.resize(img[y0:y1,x0:x1],(T,T),interpolation=cv2.INTER_AREA) for (y0,y1) in ys for (x0,x1) in xs]
def water(t):
    s=t.astype(np.int16); return ((s[...,0]-s[...,2])>12)&((s[...,1]-s[...,2])>8)
coast=slice_('coastA',8)+slice_('coastB',8)
k=int(T*.16)
pat=[]; landcol=[]; seacol=[]
for t in coast:
    w=water(t); cs=[w[:k,:k].mean(),w[:k,-k:].mean(),w[-k:,-k:].mean(),w[-k:,:k].mean()]
    ok=all(c>.6 or c<.4 for c in cs); p=sum((1<<i) for i,c in enumerate(cs) if c<.5)
    pat.append(p if ok else -1)
    if (~w).sum()>200: landcol.append(t[~w].mean(axis=0))
    if w.sum()>200: seacol.append(t[w].mean(axis=0))
def mir(p): return ((p&1)<<1)|((p&2)>>1)|((p&4)<<1)|((p&8)>>1)
from collections import Counter as _C
cnt=_C(pat); base=list(zip(list(coast),list(pat)))
for want in (8,5,7,14,11,13,1,2,4):
    need=max(0,6-cnt[want]); src=[t for t,p in base if p==mir(want)][:need]
    for t in src: coast.append(t[:,::-1].copy()); pat.append(want); cnt[want]+=1
LT=np.median(np.array(landcol),axis=0); ST=np.median(np.array(seacol),axis=0)
print('land target',LT.round(),'sea target',ST.round())
from collections import Counter
print('coast patterns',sorted(Counter(pat).items()))
# edge-mid check: is boundary near midpoints? sample edge halves
def norm(t,target,mask=None):
    m=t.reshape(-1,3).mean(axis=0) if mask is None else t[mask].mean(axis=0)
    g=np.clip(target/np.maximum(m,1),.75,1.35); return np.clip(t.astype(np.float32)*g,0,255).astype(np.uint8)
oc=slice_('ocean4',4)[:12]+slice_('ocean6',6)[:24]
# deep-sea tone at coast tile sea edges: use pattern-0 coast tiles
deep=[t for t,p in zip(coast,pat) if p==0]; DT=np.mean([t.reshape(-1,3).mean(axis=0) for t in deep],axis=0) if deep else ST
print('deep target',DT.round(),'n deep',len(deep))
oc=[norm(t,DT) for t in oc]
gr=[norm(t,LT) for t in slice_('grass6',6)+slice_('grass4',4)]
# old land tiles
import sys
def classify(t):
    s=cv2.resize(t,(64,64),interpolation=cv2.INTER_AREA).astype(np.float32)
    b,g,r=s[...,0],s[...,1],s[...,2]; v=s.max(axis=2); mn=s.min(axis=2); sat=(v-mn)/np.maximum(v,1)
    L=.3*r+.59*g+.11*b; bl=lambda x:cv2.blur(x,(9,9))
    Lm=bl(L); gr_=bl(g-r); low=bl((sat<.25).astype(np.float32)); br=bl(b-r)
    W=(gr_>20)&(br>10); M=(~W)&(low>.3); F=(~W)&(~M)&(Lm<68)&(gr_>1); G=(~W)&(~M)&(~F)
    return np.stack([W,G,F,M]).astype(np.float32)
gains=[]; old=[]; oldd=[]; skip={10,11,12,13,14,15,16,17,57,58}
for si in range(1,6):
    img=cv2.imread(f'/home/claude/puzzle/in/s{si}.png'); H,Wd=img.shape[:2]; cw,ch=Wd/5,H/4
    for r in range(4):
        for c in range(5):
            i=(si-1)*20+r*5+c
            t=cv2.resize(img[int(r*ch)+10:int((r+1)*ch)-10,int(c*cw)+10:int((c+1)*cw)-10],(T,T),interpolation=cv2.INTER_AREA)
            cl=classify(t)
            if i in skip or cl[0].mean()>.04: continue
            G=cv2.resize(cl[1],(T,T),interpolation=cv2.INTER_NEAREST)>.5
            if G.mean()>.3: gains.append(np.clip(LT/np.maximum(t[G].mean(axis=0),1),.85,1.2))
            q=26; reg=[cl[:,:q,:q],cl[:,:q,-q:],cl[:,-q:,-q:],cl[:,-q:,:q]]
            oldd.append([int(round(float(x[j].mean())*100)) for x in reg for j in (1,2,3)]+[int(round(float(cl[j].mean())*100)) for j in (1,2,3)]+[i])
            old.append(t)
GM=1+(np.median(np.array(gains),axis=0)-1)*.8; print('old gain',GM.round(2)); old=[np.clip(t.astype(np.float32)*GM,0,255).astype(np.uint8) for t in old]
print('ocean',len(oc),'grass',len(gr),'coast',len(coast),'old land',len(old))
a=np.ones((T,T),np.float32); ramp=np.clip(np.arange(T)/FE,0,1); ramp=ramp*ramp*(3-2*ramp); a=a*ramp[None,:]*ramp[:,None]
def atlas(ts,cols,name):
    rows=(len(ts)+cols-1)//cols; A=np.zeros((rows*T,cols*T,4),np.uint8)
    for i,t in enumerate(ts):
        y,x=(i//cols)*T,(i%cols)*T; A[y:y+T,x:x+T,:3]=t; A[y:y+T,x:x+T,3]=(a*255).astype(np.uint8)
    cv2.imwrite(name,A,[cv2.IMWRITE_WEBP_QUALITY,88]); return rows
hi_img=cv2.imread('in/hills.png'); Lh=hi_img.shape[0]; hills=[]
for r in range(8):
    for c in range(8):
        hills.append(cv2.resize(hi_img[int(r*Lh/8)+5:int((r+1)*Lh/8)-5,int(c*Lh/8)+5:int((c+1)*Lh/8)-5],(T,T),interpolation=cv2.INTER_AREA))
hg=np.clip(LT/np.maximum(np.mean([hills[i].reshape(-1,3).mean(axis=0) for i in (0,1,48)],axis=0),1),.85,1.2); print('hills gain',hg.round(2))
hills=[np.clip(t.astype(np.float32)*hg,0,255).astype(np.uint8) for t in hills]
new=coast+oc+gr+hills
print('new rows',atlas(new,16,'site/sea_land.webp'),'old rows',atlas(old,10,'site/land.webp'))
json.dump({'pat':pat,'nc':len(coast),'no':len(oc),'ng':len(gr),'nh':len(hills),'old':oldd},open('meta.json','w'))
