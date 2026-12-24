function placeNature(world,{w,h,at,cropAt,extendY,rand,noise,flowMap,farmland,S,mountains}){
 const terrain=terrainSampler(world)
 const overlays=[]
 const longFlanks=new Set(),interior=new Set()
 for(const {p,q,dx,dy,len2} of mountains.edges){
  const u=p.u+dx*.5,v=p.v+dy*.5
  const z=terrain.height(u,v)/21
  const narrow=[p,q].some(t=>neighbors(t.i,t.j).filter(([a,b])=>at(a,b)==='M').length<=2)
  if(narrow&&Math.abs(dy)>.48){
   // A low shoulder fills the exposed section between consecutive summits.
   world.objects.push({kind:'saddle',variant:10,x:u*S,y:(v+.78)*S,scale:1.78,
    ratio:1.39,cell:[p.i,p.j],layer:.48,anchor:[u,v]})
  }
  const diagonal=dx*dy<-.14
  if(diagonal){longFlanks.add(p);longFlanks.add(q)}
  // Only a summit with a neighbour on its eastern side can hide a secondary crest.
  if(Math.abs(dx)>.72 && Math.abs(dy)<.4)interior.add(dx>0?p:q)
  world.objects.push({kind:'ridge',variant:diagonal?10:55,x:u*S,y:(v+.46)*S,scale:clamp(Math.sqrt(len2)+.74,1.2,2.05),
   ratio:(diagonal?1.27:narrow?1.31:.76)+.32*z,cell:[p.i,p.j],layer:.52,anchor:[u,v]})
 }
 // One-cell buckets also cover crowns placed across a staggered cell edge.
 const firs=new Map()
 function chooseFir(u,v,random,n){
  const scores=[0,1,2].map(k=>.32+.08*random(1400+3*n+k))
  const key=Math.floor(v)*(w+4)+Math.floor(u)
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const group=firs.get(key+dy*(w+4)+dx)
   if(!group)continue
   for(const t of group){
    const d=(u-t.u)**2+(v-t.v)**2
    scores[t.k]=Math.min(scores[t.k],d)
   }
  }
  const k=scores.indexOf(Math.max(...scores))
  if(!firs.has(key))firs.set(key,[])
  firs.get(key).push({u,v,k})
  return 80+k
 }
 const summits=new Map()
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i+shift(j)+.5,y=j+.5;
  const crop=cropAt(i,j),cell=[i,j],c=at(i,j),r=n=>rand(i,j,n),adj=neighbors(i,j),near=adj.map(a=>at(...a)),count=t=>near.filter(v=>v===t).length,m=count('M');
  function add(kind,variant,u,v,size,ratio=1,layer=1,axes){

   if(['spur','rock'].includes(kind)){
    const d=flowMap.distance(u,v-.55)
    if(d<.33)return
    if(d<.68){
     const angle=Array.from({length:12},(_,k)=>k*Math.PI/6).sort((a,b)=>flowMap.distance(u+.38*Math.cos(b),v-.55+.38*Math.sin(b))-flowMap.distance(u+.38*Math.cos(a),v-.55+.38*Math.sin(a)))[0]
     u+=.38*Math.cos(angle);v+=.38*Math.sin(angle);size*=.56+.42*d
    }
   }
   const item={kind,variant,x:u*S,y:v*S,scale:size,cell,ratio,layer};
   if(axes)item.axes=axes;
   if(kind==='field'&&crop!=='g')overlays.push(item)
   else world.objects.push(item)
  }
  for(let n=0;n<9;n++){
   const u=x+(n%3-1)*.31,v=y+(Math.floor(n/3)-1)*.31
   const idx=(j*8+Math.floor((v-j)*8))*w*8+i*8+Math.floor((u-i-shift(j))*8)
   const d=flowMap.distance(u,v)
   if(d>.12&&d<.36&&world.coastDist[idx]>.05&&world.moisture[idx]>.62&&r(801+n)<world.moisture[idx]*.64)add('willow',7,u,v+.09,.19+.13*r(911+n),.84)
  }
  if(c==='~')continue;
  const safe=(u,v)=>{let b=Math.floor(v),a=Math.floor(u-shift(b));return at(a,b)!=='~'};
  if(c==='M'){
   const peakSite=mountains.nodes.get(j*w+i)
   const {u,v}=peakSite
   const elevation=terrain.height(u,v)/21

   const shoulder=peakSite.power<.846&&m>=2
   // Preserve the ridge profile, avoiding identical adjacent silhouettes.
   // Extended flanks run southwest from the crest of variants 66 and 67.
   const along=longFlanks.has(peakSite)
   // Keep the exposed end of a range single. Reserve compound silhouettes
   // for its interior, where the next flank overlaps the smaller peak.
   const variants=interior.has(peakSite)&&along?[66,62,67,68,61]:[62,68,61]
   // Match visible silhouettes across a two-cell gap, including staggered rows.
   // Keep snow on strong nodes and lower the shoulders between them.
   const costs=variants.map(id=>{
    let cost=r(1701+id)*.72
    if(shoulder&&id>=65)cost+=1.4
    if(!shoulder&&id<65)cost+=.42
    if(!m&&id===61)cost+=.8
    for(let b=j-2;b<=j;b++)for(let a=i-3;a<=i+3;a++){
     const other=summits.get(a+','+b)
     if(other===undefined)continue
     const d=Math.hypot(x-a-shift(b)-.5,j-b)
     if(d>2.65)continue
     if(other===id)cost+=d<1.2?4:(2.7-d)*.98
     else if(other>=65&&id>=65)cost+=.28/d
    }
    return cost
   })
   const peak=variants[costs.indexOf(Math.min(...costs))]
   summits.set(i+','+j,peak)
   const low=peak<65;
   const width=(low?1.76:m<=2?2.25:2.06+m*.068)*(.71+.33*elevation)*(.96+.08*r(1702))
   const ratio=(low?1.14:1.01)*(.88+.23*elevation)*(.56+.5*peakSite.power)*(shoulder?.89:1)*(.86+.23*r(1703))
   // A long western spur and a shorter eastern face leave a shaded saddle.
   // Offset the artwork so the main summit stays above its terrain node.
   const stretch=along?(low?1.32:1.12):low?1.13:1.05
   const inset=peak===62?.073:peak===66?.106:peak===67?.064:0
   add('peak',peak,u-inset*width*stretch,v+(low?.57:.62)+.12*elevation,width*stretch,ratio*(low?1.16:1)/stretch)
   world.objects.at(-1).anchor=[u,v]
  }
  if(c==='b'||c==='h'&&m){
   const foot=c==='h';
   const dx=foot?((near[1]==='M')-(near[0]==='M'))*.39:0;
   add('rock',55,x+dx,y+(foot?.64:.54),foot?.64+.16*m:1.05+.22*m,.89,.6)
  }
  if(c==='M'&&m>=2){
   // Short rocky spurs point down the nearest exposed flank.
   for(let q=0;q<6;q++)if(near[q]==='b'||near[q]==='h'){
    const [a,b]=adj[q],dx=a+.5+shift(b)-x,dy=b-j;
    add('spur',r(764+q)>.5?55:64,x+dx*.54,y+.55+dy*.51,.83+.57*r(770+q),.82,.83)
   }
  }
  if(c==='b'&&m>=2)add('spur',64,x+.18*(r(77)-.5),y+.71,1.68,.96,.77);
  if(c==='h'||c==='b'||c==='.'){
   for(let n=0;n<5;n++){
    const u=x+r(204+n)-.5,v=y+r(214+n)-.4;
    const cover=clamp((c==='.'?.16:.38)+.34*noise(u,v,.83,213)+.08*count('F'));
    if(safe(u,v)&&r(250+n)<cover&&flowMap.distance(u,v)>.16)add('scrub',7,u,v,.14+.23*r(240+n),.77,.8)
   }
  }
  if(c==='s'||c==='F'||c==='.'&&r(9)<.17){
   const forest=c==='F';
   const center=(8*j+4)*8*w+8*i+4;
   // Stand density controls canopy cover, not species. Broad, continuous
   // patches follow altitude and moisture, with cool conifers on rock.
   const mixPine=clamp(.32+world.height[center]*1.42-.67*world.moisture[center]
     +.18*m+.12*count('b')+.54*noise(x,y,1.72,914),.08,.89);
   // Scrub yields timber at level one only. Keep open grass between low trees.
   const scrub=c==='s'
   // Lean adjoining stands toward shared edges. The two crowns form a loose
   // pair, with small bushes clustered around their feet and an open flank.
   let gx=x,gy=y
   if(scrub){
    const links=adj.filter(([a,b])=>at(a,b)==='s')
    for(const [a,b] of links){
     gx+=(a+shift(b)+.5-x)*.26/links.length
     gy+=(b+.5-y)*.26/links.length
    }
   }
   const angle=6.28*r(1531)
   // On exposed headlands keep low scrub on the rim and taller crowns inland.
   const coastalScrub=c==='s'&&near.includes('~');
   const amount=forest?16+count('F'):scrub?7:1;
   for(let n=0;n<amount;n++){
    let u=x+(n%2-.5)*.5+(r(20+n)-.5)*(forest?.72:.27),v=y+(Math.floor(n/2)%2-.5)*.5+(r(40+n)-.5)*(forest?.7:.2);
    if(scrub){
     const a=angle+(n%2)*Math.PI
     const radius=n%2?.22:.14
     const spread=n<2?0:.095+.18*r(1540+n)
     const arc=angle+2.4*n
     u=clamp(gx+Math.cos(a)*radius+Math.cos(arc)*spread,x-.46,x+.46)
     v=clamp(gy+Math.sin(a)*radius+Math.sin(arc)*spread,y-.46,y+.46)
    }
    if(coastalScrub){
     const dx=terrain.coast(u+.12,v)-terrain.coast(u-.12,v)
     const dy=terrain.coast(u,v+.12)-terrain.coast(u,v-.12)
     u=mix(u,x,.09)+.13*clamp(dx,-1,1);v=mix(v,y,.06)+.12*clamp(dy,-1,1)
    }
    if(!safe(u,v)||flowMap.distance(u,v)<.145||forest&&count('F')>=5&&noise(u,v,.85,77)>.43)continue;
    const row=Math.floor(v),col=Math.floor(u-shift(row)),hit=at(col,row);
    if(hit==='g'||hit==='p'||hit==='M')continue;
    if(scrub){
     const shelter=smooth(clamp((terrain.coast(u,v)-.10)/1.15))
     const tall=n===0||n===1&&shelter>.42
     const size=(tall?(n===0?.57:.43)+.15*r(1320+n):.23+.18*r(1350+n))*(coastalScrub?1.34:1)
     add(tall?'tree':'shrub',tall?6:7,u,v+size*.32,size,tall?.88+.18*r(1360+n):.74)
     continue
    }
    if(!forest){
     add('shrub',7,u,v+.23,.57+.24*r(80+n))
     continue
    }
    const idx=(Math.floor(v*8)*w*8+Math.floor((u-shift(row))*8));
    const bank=flowMap.distance(u,v)
    const riparian=1-smooth(clamp((bank-.15)/.57))
    const fir=r(65+n)<clamp(mixPine-.43*riparian+.68*(world.height[idx]-world.height[center])-.72*(world.moisture[idx]-world.moisture[center])+.18*noise(u,v,.87,381),.03,.97),clump=n<4;
    // Use oblique groups for the canopy and individual silhouettes along its rim.
    const vigor=clamp(.49+.87*noise(u,v,.75,898)+.22*(r(1800+n)-.5));
    let width=clump?.78+.22*vigor:(fir?.27:.39)+.13*vigor+.12*r(1250+n);
    // Taper the canopy at exposed edges without filling adjoining scrub.
    if(hit!=='F'){
     const fringe=clamp((Math.hypot(u-x,v-y)-.44)*3)
     width*=hit==='s'?.4:mix(.84,.38,fringe)
    }
    else if(!clump)width*=.79+.29*world.forest[idx];
    if(hit==='h'||hit==='b')width*=.78;
    width=Math.min(width,bank*2.7);
    const variant=clump?(fir?3:4):fir?chooseFir(u,v+width*.38,r,n):5
    const aspect=fir&&!clump ? .85+.42*r(412+n) : .96+.18*r(412+n)
    add('tree',variant,u,v+width*.38,width,aspect)

   }
  }

  // A few small copses in open meadows between wheat plots. These go
  // through the normal nature pass so roads can clear them.
  if(c==='.'&&count('g')&&r(9)>=.17&&r(1750)<.46){
   const u=x+(r(1751)-.5)*.42,v=y+(r(1752)-.5)*.32
   if(flowMap.distance(u,v)>.32&&terrain.coast(u,v)>.22){
    const size=.39+.19*r(1753)
    add('tree',r(1755)<.48?6:5,u,v+size*.32,size,.98)
    add('shrub',7,u+.19,v+.19,.28,.78)
    if(r(1754)>.5)add('tree',5,u-.2,v+.18,.29,.93)
   }
  }
  if(isCrop(crop)){
   // Keep decorative fields separate so the base land is identical to landLook.
   farmland.plan({i,j,x,y,r,crop,near:adj.map(a=>cropAt(...a)),add})
  }
  if(c==='p'||c==='h'&&(!count('h')||r(54)>.55||count('~'))){
   const phase=r(634)*Math.PI*2;
   const cx=x+((near[0]==='~')-(near[1]==='~'))*.09+(r(601)-.5)*.12,cy=y+.12+(r(602)-.5)*.13;
   // A foreground summit can project across the pasture two rows behind it.
   const peaks=[]
   for(let b=j;b<=Math.min(j+2,h-1);b++)for(let a=Math.max(0,i-1);a<=Math.min(w-1,i+1);a++){
    const peak=mountains.nodes.get(b*w+a)
    if(peak)peaks.push(peak)
   }
   const herdSize=peaks.length?5:7+Math.floor(3*r(24)); // под вершиной места меньше
   const lookout=Math.floor(r(635)*herdSize)
   const taken=[];
   for(let n=0;n<herdSize;n++){
    let best=-Infinity,choice;
    for(let q=0;q<(peaks.length?30:12);q++){
     const k=n*32+q,angle=phase+k*2.39996,radius=.08+.31*r(831+k);
     const u=clamp(cx+Math.cos(angle)*radius,x-.365,x+.365),v=clamp(cy+Math.sin(angle)*radius*.79,y-.21,y+.448);
     const idx=(j*8+Math.floor((v-y+.5)*8))*8*w+i*8+Math.floor((u-x+.5)*8);
     let space=.24;
     for(const [a,b] of taken)space=Math.min(space,Math.hypot(u-a,(v-b)*1.39));
     let overlap=0
     for(const peak of peaks){
      const dy=peak.v-v
      const radius=.84-.31*Math.max(0,dy-.46)
      const intrusion=Math.min(radius-Math.abs(peak.u-u),1.98-dy,dy+.48)
      overlap=Math.max(overlap,intrusion)
     }
     const shoreClearance=meshSample(world.mesh,u,v,3)
     const score=space-2.35*Math.max(0,1.28-shoreClearance)-overlap*2.45-(peaks.length?6*Math.max(0,.2-space):0)-.46*world.stone[idx]+.24*flowMap.distance(u,v)-Math.max(0,.17-world.coastDist[idx])*3-(c==='p'&&u<x-.11&&v>y+.04?.44:0);
     if(score>best){best=score;choice=[u,v]}
    }
    taken.push(choice);
    // One raised head per flock. Most cattle face their herd's main direction.
    const pose=c==='p'?50+Number((n===lookout)!==(r(636)>.5)):48+Number(n===lookout)
    add(c==='p'?'cow':'sheep',pose,...choice,(c==='p'?.43:.33)*(.92+.15*r(333+n)),1,2)
   }
  }
  if(c==='r')add('horse',15,x,y+.3,.82,1,2);
  if(c==='w')add('marsh',-1,x,y,.65);
 }
 world.objects=farmland.fitPlots(world,S);
 if(overlays.length)world.overlayPlots=farmland.fitPlots(world,S,overlays)
}
