# Убирает рыжий остаток пурпурного фона в листве после cut_grid.py с ключом 999: такие точки становятся оливковыми.
# Рыжие стволы (у них мало синего) не трогает. Запуск: python3 tools/fix_foliage_spill.py assets/atlases/treeages.png
import cv2, numpy as np, sys
p=sys.argv[1]; im=cv2.imread(p,cv2.IMREAD_UNCHANGED).astype(np.float32); b,g,r,a=im[...,0],im[...,1],im[...,2],im[...,3]
m=(r>g*0.95)&(np.abs(b-0.72*g)<0.07*g+3)&(a>0)
im[...,2]=np.where(m,g*0.8,r); im[...,0]=np.where(m,g*0.52,b)
cv2.imwrite(p,np.clip(im,0,255).astype(np.uint8)); print('исправлено точек',int(m.sum()),'из',int((a>0).sum()))
