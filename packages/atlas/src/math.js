const {clamp,mix,smooth,randomField}=(()=>{
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
function randomField(seed){
 let hash=2166136261;
 for(const ch of String(seed))hash=Math.imul(hash^ch.codePointAt(0),16777619);
 function rand(i,j,k=0){
  let h=hash^Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(k,1274126177);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
 }
 function noise(x,y,size=1,k=0){
  x/=size;y/=size;
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
  return 2*mix(mix(rand(i,j,k),rand(i+1,j,k),u),mix(rand(i,j+1,k),rand(i+1,j+1,k),u),v)-1;
 }
 return {rand,noise};
}

return {clamp,mix,smooth,randomField};
})();
