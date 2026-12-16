'use strict';
// Recover a standing sheep from the flock, and turn the second cow toward
// the opposite side. Both keep the same ground anchors and cast eastward.
function prepareLivestock(sprite){
 const sheep=document.createElement('canvas')
 sheep.width=90;sheep.height=87
 sheep.getContext('2d').drawImage(sprite['sheep-flock'].image,0,3,88,87,0,0,90,87)
 sprite['sheep-b'].image=sheep
 const src=sprite['cow-b'].image,cow=document.createElement('canvas')
 cow.width=src.width;cow.height=src.height
 const c=cow.getContext('2d')
 c.translate(cow.width,0);c.scale(-1,1);c.drawImage(src,0,0)
 const frame=c.getImageData(0,0,cow.width,cow.height)
 for(let j=0;j<cow.height;j++)for(let i=0;i<cow.width;i++){
  const k=(j*cow.width+i)*4
  const light=1.12-.24*i/cow.width-.14*j/cow.height
  for(let ch=0;ch<3;ch++)frame.data[k+ch]*=light
 }
 c.putImageData(frame,0,0)
 sprite['cow-b'].image=cow
}
