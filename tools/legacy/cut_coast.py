import cv2, numpy as np, json
cv2.imwrite('in/coast.png',cv2.imread('/mnt/user-data/uploads/991ad4f5-image.jpg')); cv2.imwrite('in/coast2.png',cv2.imread('/mnt/user-data/uploads/9ed3c607-image.png'))
src=open('proc.py').read(); exec(src[:src.index('meta={}')])
SHEETS['coast']=(4,3,[1.7,1.7,1.7,1.7, 1.05,1.0,1.05,1.05, 1.5,1.5,1.2,1.2]); SHEETS['coast2']=(4,3,[1.7,1.7,1.7,1.7, 1.05,1.05,1.0,1.05, 1.4,1.4,1.2,1.2])
def clean(sm):
    t=sm.astype(np.float32); b,g,r=t[...,0],t[...,1],t[...,2]; ex=np.maximum(np.minimum(r,b)-g-3,0); t[...,0]=b-ex*.9; t[...,2]=r-ex*.9; t[...,3]*=np.clip(1-ex/40,0,1); return t.clip(0,255).astype(np.uint8)
A1=[(clean(o[0]),o[1],o[2]) for o in extract('coast')]; A2=[(clean(o[0]),o[1],o[2]) for o in extract('coast2')]
# второй лист приводим к цвету первого: сдвиг среднего в LAB, насыщенность чуть ниже
def stats(L): 
    px=np.concatenate([cv2.cvtColor(s[...,:3],cv2.COLOR_BGR2LAB)[s[...,3]>220] for s,_,_ in L]).astype(np.float32); return px.mean(0)
m1,m2=stats(A1),stats(A2); print(m1,m2); B=[]
for s,ax,ay in A2:
    lab=cv2.cvtColor(s[...,:3],cv2.COLOR_BGR2LAB).astype(np.float32); lab[...,0]+=(m1[0]-m2[0])*.8; lab[...,1]=128+(lab[...,1]-128)*.7+(m1[1]-128-(m2[1]-128)*.7)*.6; lab[...,2]=128+(lab[...,2]-128)*.7+(m1[2]-128-(m2[2]-128)*.7)*.6
    s=s.copy(); s[...,:3]=cv2.cvtColor(lab.clip(0,255).astype(np.uint8),cv2.COLOR_LAB2BGR); B.append((s,ax,ay))
items=A1+B; A,pos=pack(items,2048); cv2.imwrite('site/coast.webp',A,[cv2.IMWRITE_WEBP_QUALITY,90]); print(A.shape)
m=[[4,pos[j][0],pos[j][1],items[j][0].shape[1],items[j][0].shape[0],items[j][1],items[j][2]] for j in range(len(items))]
json.dump({'coast':m},open('coast-meta.json','w'),separators=(',',':'))
bgc=np.full(A.shape[:2]+(3,),(70,110,95),np.uint8); al=A[...,3:4].astype(np.uint16)
cv2.imwrite('chk_coast.jpg',cv2.resize(((A[...,:3].astype(np.uint16)*al+bgc.astype(np.uint16)*(255-al))//255).astype(np.uint8),None,fx=.5,fy=.5),[cv2.IMWRITE_JPEG_QUALITY,80])
