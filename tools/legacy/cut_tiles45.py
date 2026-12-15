import cv2, numpy as np, json
T=136; FE=32   # tile px in atlas, feather band (top/left)
tiles=[]; desc=[]
def classify(t):
    s=cv2.resize(t,(64,64),interpolation=cv2.INTER_AREA).astype(np.float32)
    b,g,r=s[...,0],s[...,1],s[...,2]; v=s.max(axis=2); mn=s.min(axis=2); sat=(v-mn)/np.maximum(v,1)
    L=.3*r+.59*g+.11*b; bl=lambda x:cv2.blur(x,(9,9))
    Lm=bl(L); gr=bl(g-r); low=bl((sat<.25).astype(np.float32)); br=bl(b-r)
    W=(gr>20)&(br>10)
    M=(~W)&(low>.3)
    F=(~W)&(~M)&(Lm<68)&(gr>1)
    G=(~W)&(~M)&(~F)
    return np.stack([W,G,F,M]).astype(np.float32)   # order W,G,F,M
for si in range(1,6):
    img=cv2.imread(f'in/s{si}.png'); H,Wd=img.shape[:2]; cw,ch=Wd/5,H/4
    for r in range(4):
        for c in range(5):
            x0,y0,x1,y1=int(c*cw)+10,int(r*ch)+10,int((c+1)*cw)-10,int((r+1)*ch)-10
            t=cv2.resize(img[y0:y1,x0:x1],(T,T),interpolation=cv2.INTER_AREA)
            cl=classify(t); k=26   # 40% of 64
            reg=[cl[:,:k,:k],cl[:,:k,-k:],cl[:,-k:,-k:],cl[:,-k:,:k]]   # TL,TR,BR,BL
            fr=[[round(float(q[j].mean()),2) for j in range(4)] for q in reg]
            tot=[round(float(cl[j].mean()),2) for j in range(4)]
            tiles.append(t); desc.append({'c':fr,'t':tot})
# feather alpha top/left
a=np.ones((T,T),np.float32); ramp=np.clip(np.arange(T)/FE,0,1); ramp=ramp*ramp*(3-2*ramp)
a=a*ramp[None,:]*ramp[:,None]
atlas=np.zeros((10*T,10*T,4),np.uint8)
for i,t in enumerate(tiles):
    y,x=(i//10)*T,(i%10)*T; atlas[y:y+T,x:x+T,:3]=t; atlas[y:y+T,x:x+T,3]=(a*255).astype(np.uint8)
cv2.imwrite('site/tiles.webp',atlas,[cv2.IMWRITE_WEBP_QUALITY,90])
json.dump(desc,open('desc.json','w'))
L='WGFM'
for si in range(5):
    print('sheet',si+1)
    for r in range(4):
        print('  '+'  '.join(''.join(L[int(np.argmax(q))] for q in desc[si*20+r*5+c]['c']) for c in range(5)))
