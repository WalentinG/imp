'use strict';
// Болота: лужи и камыш поверх земли.
function createMarshPainter({ctx,S,live}){
// Лужи болота считаются один раз на мир: берег не спрашиваем каждый кадр, а камыш лужи — два пути по цвету вместо десяти штрихов.
const laid=new WeakMap();
function pools(marshes){
 const {K,world}=live,list=[];
 for(const [u,v] of marshes){
  const marsh={u,v,pools:[]};
  for(let n=0;n<10;n++){
   const t=n*2.4+v,r=4+Math.sqrt(n)*6;
   const x=u+Math.cos(t)*r,y=v+Math.sin(t)*r*.84;
   if(world.coast(x/S,y/(S*K))<.45)continue;
   const w=3+3*(1+Math.sin(t*3+u));
   const rim=new Path2D(),pool=new Path2D(),reeds=[new Path2D(),new Path2D()];
   rim.ellipse(x,y,w,w*.32,.21*Math.cos(t),0,Math.PI*2);
   pool.ellipse(x,y,w*.86,w*.25,.21*Math.cos(t),0,Math.PI*2);
   for(let m=0;m<10;m++){
    const f=Math.sin(136*m+t),a=x+w*.73+f*2.5,b=y+Math.cos(47*m+t)*1.1,reed=reeds[m%3===0?0:1];
    reed.moveTo(a,b);reed.lineTo(a+f*1.28,b-2-2.5*Math.abs(Math.cos(m+t)))
   }
   marsh.pools.push({x,y,w,rim,pool,reeds})
  }
  list.push(marsh)
 }
 return list
}
return function drawMarshes(marshes,visible){
 let list=laid.get(marshes);
 if(!list||list.world!==live.world||list.K!==live.K){
  list=pools(marshes);list.world=live.world;list.K=live.K;laid.set(marshes,list)
 }
 for(const marsh of list)if(visible(marsh.u,marsh.v))for(const {x,y,w,rim,pool,reeds} of marsh.pools){
  ctx.fillStyle='#21362837';ctx.fill(rim);
  ctx.fillStyle='#36545844';ctx.fill(pool);
  ctx.fillStyle='#b9cdbe77';ctx.fillRect(x-w*.5,y+.7,w*.5,.34);
  ctx.lineWidth=.48;ctx.strokeStyle='#ab9d56ae';ctx.stroke(reeds[0]);
  ctx.strokeStyle='#535320bb';ctx.stroke(reeds[1])
 }
}
}
