'use strict';
// Болота: лужи и камыш поверх земли.
function createMarshPainter({ctx,S,live}){
return function drawMarshes(marshes,visible){
 const {K,world}=live;
 for(const [u,v] of marshes)if(visible(u,v)){
  for(let n=0;n<10;n++){
   const t=n*2.4+v,r=4+Math.sqrt(n)*6;
   const x=u+Math.cos(t)*r,y=v+Math.sin(t)*r*.84;
   if(world.coast(x/S,y/(S*K))<.45)continue;
   const w=3+3*(1+Math.sin(t*3+u));
   ctx.beginPath();ctx.ellipse(x,y,w,w*.32,.21*Math.cos(t),0,Math.PI*2);
   ctx.fillStyle='#21362837';ctx.fill();
   ctx.beginPath();ctx.ellipse(x,y,w*.86,w*.25,.21*Math.cos(t),0,Math.PI*2);
   ctx.fillStyle='#36545844';ctx.fill();
   ctx.fillStyle='#b9cdbe77';ctx.fillRect(x-w*.5,y+.7,w*.5,.34);
   for(let m=0;m<10;m++){
    const f=Math.sin(136*m+t),a=x+w*.73+f*2.5,b=y+Math.cos(47*m+t)*1.1;
    ctx.strokeStyle=m%3===0?'#ab9d56ae':'#535320bb';ctx.lineWidth=.48;ctx.beginPath();
    ctx.moveTo(a,b);ctx.lineTo(a+f*1.28,b-2-2.5*Math.abs(Math.cos(m+t)));ctx.stroke()
   }
  }
 }
}
}
