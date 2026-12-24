// Полотно дороги и что под него попадает: прямая, поиск по клеткам, контуры картинок.
const ROAD_WIDTH=3.2,CLEAR_WIDTH=6
// Частые точки нужны поиску мостов и именам стран.
function roadLine(a,b){
 const n=16,points=Array.from({length:n+1},(_,i)=>[mix(a[0],b[0],i/n),mix(a[1],b[1],i/n)]),path=new Path2D()
 path.moveTo(...a);path.lineTo(...b)
 path.points=points
 path.bounds=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]
 return path
}
function roadKey(a,b){return Math.floor(a/S)+','+Math.floor(b/S)}
function indexRoad(bins,path,pad=S){
  const [a,b,c,d]=path.bounds
  for(let j=Math.floor((b-pad)/S);j<=Math.floor((d+pad)/S);j++)
   for(let i=Math.floor((a-pad)/S);i<=Math.floor((c+pad)/S);i++){
    const k=i+','+j
    if(!bins.has(k))bins.set(k,[])
    bins.get(k).push(path)
   }
}
function corridor(paths){
 const bins=new Map()
 for(const path of paths)indexRoad(bins,path)
 return (u,v)=>bins.get(roadKey(u,v))||[]
}
// Use the same anchor, size and town corrections as the painter. Alpha
// contours are cached per artwork, not per object or road.
const roadMasks=new WeakMap()
function roadSpriteBox(o){
 const s=o.sprite,t=towns.TOWN[s.name],w=o.w*(t?t.widen:1)
 const h=w*s.image.height/s.image.width*o.h*(t?1.065:1)
 return {x:o.u-w*s.anchor[0],y:o.v+(t?t.drop*S:0)-h*s.anchor[1],w,h}
}
function roadMask(s){
 if(roadMasks.has(s.image))return roadMasks.get(s.image)
 const tile=document.createElement('canvas'),n=24
 tile.width=tile.height=n
 const c=tile.getContext('2d');c.drawImage(s.image,0,0,n,n)
 const pixels=c.getImageData(0,0,n,n).data,rows=[]
 for(let j=0;j<n;j++){
  let start=-1
  for(let i=0;i<=n;i++){
   const opaque=i<n&&pixels[(j*n+i)*4+3]>55
   if(opaque&&start<0)start=i
   if(!opaque&&start>=0){rows.push([start/n,j/n,i/n,(j+1)/n]);start=-1}
  }
 }
 if(!rows.length)rows.push([0,0,1,1])
 roadMasks.set(s.image,rows);return rows
}
function roadObstacle(o){
 const {x,y,w,h}=roadSpriteBox(o)
 return {o,x,y,w,h,rows:roadMask(o.sprite).map(([a,b,c,d])=>[x+a*w,y+b*h,x+c*w,y+d*h])}
}
// Expanded occupied strips vs. segments: conservative clearance, including
// pixel-sized branches, with bounds checks before the narrow phase.
function segmentHitsBox(a,b,x,y,u,v){
 let lo=0,hi=1
 for(const [start,delta,min,max] of [[a[0],b[0]-a[0],x,u],[a[1],b[1]-a[1],y,v]]){
  if(!delta){if(start<min||start>max)return false;continue}
  const l=(min-start)/delta,h=(max-start)/delta
  lo=Math.max(lo,Math.min(l,h));hi=Math.min(hi,Math.max(l,h))
  if(lo>hi)return false
 }
 return true
}
function overlapsRoad(paths,o){
 const box=roadObstacle(o),r=CLEAR_WIDTH/2
 return paths.some(({points})=>{
  const a=points[0],b=points.at(-1)
  return segmentHitsBox(a,b,box.x-r,box.y-r,box.x+box.w+r,box.y+box.h+r)&&
   box.rows.some(([x,y,u,v])=>segmentHitsBox(a,b,x-r,y-r,u+r,v+r))
 })
}
