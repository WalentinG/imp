# Убирает розовый отсвет пурпурного фона на камне и снеге: точки, где красного и синего больше, чем зелёного,
# становятся нейтрально-серыми. Запуск: python3 tools/fix_rock_spill.py assets/atlases/mountains.png
import cv2, numpy as np, sys
p=sys.argv[1]; im=cv2.imread(p,cv2.IMREAD_UNCHANGED).astype(np.float32); b,g,r,a=im[...,0],im[...,1],im[...,2],im[...,3]
m=(r>g*1.03)&(b>g*0.97)&(a>0)
im[...,2]=np.where(m,g*1.03,r); im[...,0]=np.where(m,g*0.94,b)
cv2.imwrite(p,np.clip(im,0,255).astype(np.uint8)); print(p,'исправлено точек',int(m.sum()),'из',int((a>0).sum()))
