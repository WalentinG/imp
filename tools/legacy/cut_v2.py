import cv2, numpy as np, json, sys
U='/mnt/user-data/uploads/'
def unmix(src,dst):
    im=cv2.imread(src).astype(np.float32); b,g,r=im[...,0],im[...,1],im[...,2]
    t=np.clip((b-.7*g)/(255-.7*g+1e-3),0,1); fix=(g>45)&(t<.6)&(t>.02); out=im.copy()
    for c,bgv in ((0,255),(1,0),(2,255)): out[...,c]=np.where(fix,(im[...,c]-t*bgv)/np.maximum(1-t,.2),im[...,c])
    cv2.imwrite(dst,out.clip(0,255).astype(np.uint8))
unmix(U+'40576cfb-image.png','in/trees2.png'); unmix(U+'012e059c-image.png','in/groups.png'); unmix(U+'7d735640-image.png','in/under.png')
cv2.imwrite('in/massifs.png',cv2.imread(U+'46f8a8a6-image.jpg')); cv2.imwrite('in/ridge.png',cv2.imread(U+'04d68cc3-image.jpg'))
src=open('proc.py').read(); exec(src[:src.index('meta={}')])
SHEETS.update({'trees':(4,4,[.34,.44,.62,.68, .68,.68,.80,.86, .26,.32,.40,.46, .46,.46,.60,.66]),
 'trees2':(4,4,[.82,.76,.58,.72, .74,.72,.40,.84, .34,.44,.50,.62, .62,.72,.66,.66]),
 'groups':(3,3,[1.3,1.25,1.3, 1.25,1.15,1.2, 1.15,1.25,1.35]),
 'under':(4,3,[.34,.36,.38,.36, .28,.26,.30,.38, .38,.26,.40,.28]),
 'massifs':(2,2,[4.5,4.5,4.3,4.5]),'ridge':(3,3,[2.3,2.3,2.3, 1.9,1.9,1.9, 1.5,1.5,1.5])})
def green(sm,dh,dv):
    hsv=cv2.cvtColor(sm[...,:3],cv2.COLOR_BGR2HSV).astype(np.float32); gm=((hsv[...,0]>18)&(hsv[...,0]<70)&(hsv[...,1]>60)).astype(np.float32)
    hsv[...,0]+=dh*gm; hsv[...,1]*=(1-.1*gm); hsv[...,2]*=(1-dv*gm); sm[...,:3]=cv2.cvtColor(hsv.clip(0,255).astype(np.uint8),cv2.COLOR_HSV2BGR); return sm
def fade(sm,frac,seed):
    h,w=sm.shape[:2]; n=cv2.resize(np.random.RandomState(seed).rand(1,12).astype(np.float32),(w,1),interpolation=cv2.INTER_CUBIC)[0]
    yy=np.arange(h,dtype=np.float32)[:,None]; d=(h-1-yy)/(h*frac*(.6+.8*n[None,:])); a=np.clip(d,0,1); a=a*a*(3-2*a)
    sm[...,3]=(sm[...,3]*a).astype(np.uint8); return sm
meta={}
for ai,fname,names in ((2,'veg',['trees','trees2','groups','under']),(3,'rock',['massifs','ridge'])):
    items=[];ref=[]
    for n in names:
        for j,o in enumerate(extract(n)):
            if o is None: continue
            sm,ax,ay=o
            if n=='trees': sm=green(sm,7,.14)
            elif ai==2: sm=green(sm,3,.08)
            if n=='massifs': sm=fade(sm,.2,j+1)
            if n=='ridge': sm=fade(sm,.16,j+9)
            ref.append((n,j)); items.append((sm,ax,ay))
    A,pos=pack(items); cv2.imwrite(f'site/{fname}.webp',A,[cv2.IMWRITE_WEBP_QUALITY,90]); print(fname,A.shape)
    for i,(n,j) in enumerate(ref):
        s,ax,ay=items[i]; meta.setdefault(n,{})[j]=[ai,pos[i][0],pos[i][1],s.shape[1],s.shape[0],ax,ay]
    bgc=np.full(A.shape[:2]+(3,),(70,110,95),np.uint8); al=A[...,3:4].astype(np.uint16)
    chk=((A[...,:3].astype(np.uint16)*al+bgc.astype(np.uint16)*(255-al))//255).astype(np.uint8)
    cv2.imwrite(f'chk_{fname}.jpg',cv2.resize(chk,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,80])
json.dump({k:[v[j] for j in sorted(v)] for k,v in meta.items()},open('v2-meta.json','w'),separators=(',',':')); print({k:len(v) for k,v in meta.items()})
