function buildRelief(world,{w,h,at,extendY,rand,noise,flowMap,mountains}){
 const base={'~':0,'.':.098,g:.095,p:.098,h:.29,r:.099,s:.145,F:.16,b:.39,M:.60,w:.05};
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i+shift(j)+.5,y=j+.5;
  const local=mountains.bins.get(j*w+i)
  const samples=[];
  for(let b=j-2;b<=j+2;b++)for(let a=i-2;a<=i+2;a++){
   const outside=extendY&&(b<0||b>=h),row=outside?clamp(b,0,h-1):b;
   const t=at(a,row),u=a+shift(row)+.5;
   if(Math.abs(u-x)<=2)samples.push({u,v:b+.5,t,z:base[t],cx:u+.28*(rand(a,row,611)-.5),cy:b+.5+.32*(rand(a,row,612)-.5),tilt:.44+.45*rand(a,row,613)})
  }
  for(let l=0;l<8;l++)for(let k=0;k<8;k++){
   const idx=(j*8+l)*w*8+i*8+k,u=x+(k-3.5)/8,v=y+(l-3.5)/8;
   const a=u+.21*noise(u,v,.59,3)+.095*noise(u,v,.22,9),b=v+.20*noise(u,v,.7,4)+.07*noise(u,v,.24,10);
   let mound=0,sum=0,land=0,z=0,f=0,rock=0,wet=0,dry=9,sea=9;
   for(const s of samples){
    const d=(a-s.u)**2+(b-s.v)**2;
    if(s.t==='~')sea=Math.min(sea,d);else dry=Math.min(dry,d);
    if(d>=1.56)continue;
    const t=(1.56-d)**3;sum+=t;
    if(s.t==='~')continue;
    land+=t;z+=s.z*t;
    if(s.t==='h'||s.t==='b'){
     const dx=u-s.cx+.065*noise(u,v,.32,120),dy=v-s.cy;
     const crest=dx*s.tilt+dy,axis=dx-dy*s.tilt;
     const mass=Math.max(0,1-1.42*axis*axis-4.6*crest*crest);
     mound+=smooth(clamp((1.56-d)/.45))*mass*mass*(s.t==='b'?.237:.184)*(.95+.26*noise(u,v,.23,123))
    }
    if(s.t==='F')f+=t;
    if(s.t==='M'||s.t==='b')rock+=t;
    if(s.t==='w')wet+=t
   }
   const signed=land/sum-.47;
   const offshore=clamp(Math.sqrt(signed>0?sea:dry)-.5,.45,1)
   const dist=mix(signed*1.05,Math.sign(signed)*offshore,smooth(clamp((Math.abs(signed)-.32)/.15)))
   // Wind-shaped folds vary continuously across cell boundaries.
   const rise=z/Math.max(.01,land);
   const warp=noise(u,v,.81,91),along=u*.82+v*.56,across=v*.82-u*.56+.14*warp;
   const crest=1-Math.abs(noise(along*1.42,across*.71,.48,93));
   const undulation=noise(u,v,.68,11)*.078+noise(u,v,1.22,16)*.044;
   const roughness=clamp(rise*2.8+.35*rock/sum);
   const spine=rock/sum*clamp((rise-.27)*2)*(.16*crest-.06+.083*noise(along,across,.7,92));
   const folds=.068*noise(along,across,.99,230)+.045*noise(along*1.36,across*.57,.64,231)
   const relief=(spine+folds*(.32+.68*roughness)+undulation+(crest-.55)*(.09+.12*roughness)+noise(along,across,.215,12)*(.034+.04*roughness))*(1-.6*wet/sum);

   const riverD=flowMap.distance(u,v),bank=smooth(clamp(riverD/(.36+.29*rock/sum)));
   const range=local?mountains.profile(local,u+.038*warp,v+.046*noise(u,v,.38,730)):0
   world.height[idx]=dist<0?dist*.25:clamp((rise+relief+mound+range)*(.065+.935*bank)*smooth(clamp(dist*3.4)),0,1);
   world.coastDist[idx]=dist;world.forest[idx]=clamp(f/sum*bank+.31*bank*(1-bank)*3);world.stone[idx]=clamp(rock/sum+.22*range);world.wet[idx]=wet/sum;
   world.moisture[idx]=clamp(.58+.47*(1-bank)-z/sum*.46+wet/sum+.29*(1-Math.abs(dist))+.12*noise(u,v,1.2,18))
  }
 }
}
