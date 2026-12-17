// Где написать имя страны: на её земле, мимо городов и отрядов. Чистый расчёт, рисует assets/names.js.
// land — владельцы четвертей клеток по рядам; unit — [ширина, высота] четверти; names — [{owner,sizes:[[w,h],…]}], размеры от крупного, последний — крайний случай.
// taken — занятые прямоугольники [x0,y0,x1,y1]; gap — [по ширине, по высоте]: ближе этого имя не повторяется.
// Ответ: [{owner,size,x,y}], size — номер размера, x и y — середина. Нет свободного места — имени нет.
function placeNames(land,unit,names,taken,gap){
 const [ux,uy]=unit,rows=land.length,cols=land[0].length,busy=taken.slice(),result=[]
 const free=(x,y,w,h)=>!busy.some(b=>x-w/2<b[2]&&x+w/2>b[0]&&y-h/2<b[3]&&y+h/2>b[1])
 // Сначала первое имя каждой страны, потом повторы: повтор не отнимает место у соседа.
 const plans=names.map(({owner,sizes})=>{
  const sums=new Int32Array((rows+1)*(cols+1));let mx=0,my=0,n=0,left=cols,right=0,top=rows,low=0
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const own=land[j][i]===owner?1:0
   if(own){mx+=i+.5;my+=j+.5;n++;left=Math.min(left,i);right=Math.max(right,i+1);top=Math.min(top,j);low=j+1}
   sums[(j+1)*(cols+1)+i+1]=own+sums[j*(cols+1)+i+1]+sums[(j+1)*(cols+1)+i]-sums[j*(cols+1)+i]
  }
  // Места, где под именем своей земли не меньше share, от середины страны к краям.
  function places([w,h],share){
   const list=[],a=w/ux/2,b=h/uy/2
   for(let y=Math.max(b,top);y<=Math.min(rows-b,low);y+=.5)for(let x=Math.max(a,left);x<=Math.min(cols-a,right);x+=.5){
    const x0=Math.floor(x-a),x1=Math.ceil(x+a),y0=Math.floor(y-b),y1=Math.ceil(y+b)
    const own=sums[y1*(cols+1)+x1]-sums[y0*(cols+1)+x1]-sums[y1*(cols+1)+x0]+sums[y0*(cols+1)+x0]
    if(own>=share*(x1-x0)*(y1-y0))list.push([Math.hypot((x-mx/n)*ux,(y-my/n)*uy),x*ux,y*uy])
   }
   return list.sort((p,q)=>p[0]-q[0])
  }
  return {owner,sizes,places,n}
 }).filter(p=>p.n).sort((a,b)=>a.n-b.n) // тесным странам выбирать первыми
 const put=(plan,size,x,y)=>{const [w,h]=plan.sizes[size];busy.push([x-w/2,y-h/2,x+w/2,y+h/2]);result.push({owner:plan.owner,size,x,y})}
 for(const plan of plans)search:for(const share of [1,.8,.5,.3,.2])for(let size=0;size<plan.sizes.length;size++){
  if(size&&size===plan.sizes.length-1&&share>.2)continue // самый мелкий — когда иначе имени нет
  const [w,h]=plan.sizes[size],list=plan.places(plan.sizes[size],share),spot=list.find(([,x,y])=>free(x,y,w,h))
  if(spot){put(plan,size,spot[1],spot[2]);if(share===1)plan.more=list;break search}
 }
 for(const plan of plans)for(const [,x,y] of plan.more||[]){
  const size=result.find(r=>r.owner===plan.owner).size,[w,h]=plan.sizes[size]
  if(result.every(r=>r.owner!==plan.owner||Math.abs(r.x-x)>=gap[0]||Math.abs(r.y-y)>=gap[1])&&free(x,y,w,h))put(plan,size,x,y)
 }
 return result
}
