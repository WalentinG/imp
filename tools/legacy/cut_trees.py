import cv2, numpy as np, json
src=open('proc.py').read(); exec(src[:src.index('meta={}')])
SHEETS['trees']=(4,4,[.34,.44,.62,.68, .68,.68,.80,.86, .26,.32,.40,.46, .46,.46,.60,.66])
items=[o for o in extract('trees')]
A,pos=pack(items,1024); cv2.imwrite('site/trees.webp',A,[cv2.IMWRITE_WEBP_QUALITY,90]); print(A.shape)
m={j:[2,pos[j][0],pos[j][1],items[j][0].shape[1],items[j][0].shape[0],items[j][1],items[j][2]] for j in range(len(items))}
json.dump({'trees':m},open('trees-meta.json','w'))
out=[]
for bg in [(70,110,95),(150,170,160)]:
    bgc=np.full(A.shape[:2]+(3,),bg,np.uint8); al=A[...,3:4].astype(np.uint16)
    out.append(((A[...,:3].astype(np.uint16)*al+bgc.astype(np.uint16)*(255-al))//255).astype(np.uint8))
cv2.imwrite('trees_chk.jpg',np.hstack(out),[cv2.IMWRITE_JPEG_QUALITY,85])
