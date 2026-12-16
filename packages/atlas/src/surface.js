// Match the two triangles used by the GPU, including the diagonal.
function projectedHeight(mesh,x,y){return meshSample(mesh,x,y,2)}
function meshSample(mesh,x,y,channel){
 const {cols,verts}=mesh
 const u=clamp((x+2)*8,0,cols-1.00001),v=clamp((y+2)*8,0,verts.length/(10*cols)-1.00001)
 const i=Math.floor(u),j=Math.floor(v),k=10*(i+j*cols)+channel,du=u-i,dv=v-j
 const a=verts[k],b=verts[k+10],c=verts[k+cols*10],d=verts[k+cols*10+10]
 return du+dv<=1?a*(1-du-dv)+b*du+c*dv:d*(du+dv-1)+b*(1-dv)+c*(1-du)
}
function terrainSampler(data){
 const W=data.grid.w,H=data.grid.h
 function sample(arr,x,y,out=0){
  const v=y*8-.5,b=Math.floor(v);
  function row(j){
   if(data.extendY)j=clamp(j,0,H*8-1);else if(j<0||j>=H*8)return out;
   let u=(x-shift(j>>3))*8-.5,a=Math.floor(u),k=j*W*8+a;
   if(data.extendY&&j>=H*8-8&&a<0&&x>=0&&arr[j*W*8]!==undefined)return arr[j*W*8];
   return mix(a<0||a>=8*W?out:arr[k],a+1<0||a+1>=8*W?out:arr[k+1],u-a)
  }
  return mix(row(b),row(b+1),v-b)
 }
 const layers={marsh:data.wet,canopy:data.forest,scree:data.stone};
 return {height:(x,y)=>data.mesh?projectedHeight(data.mesh,x,y):Math.max(0,sample(data.height,x,y,-.12))*21,field:(x,y,k)=>sample(layers[k],x,y),
 coast:(x,y)=>sample(data.coastDist,x,y,-.5)*3.5};
}
function surfaceMesh(data,riverDistance=()=>.8){
 const W=data.grid.w,H=data.grid.h,K=1,S=64,rocks=[],strand=[];
 const world=terrainSampler(data)
 const {noise:coastNoise,rand:joint}=randomField(data.grid.seed)
 // Staggered rows have a half-cell offset. Break up long coasts with
 // alternating spurs and recesses, shifting their phase along the strike.
 function spur(x,y){
  const phase=coastNoise(x,y,2.1,1021)
  const a=Math.cos(5.15*y-.93*x+1.96+phase*1.4)
  const b=Math.sin(4.31*x+1.05*y+phase)
  return .73*a+.42*b+.29*coastNoise(x,y,.54,1022)
 }
 // Keep a rounded shoulder around cultivated cells. Neighbouring
 // plots share the same margin without cutting across the sea cell centre.
 function apron(x,y){
  let d=1
  for(let row=Math.floor(y)-1;row<=Math.floor(y)+1;row++){
   const cells=data.grid.cells[row]
   if(!cells)continue
   const u=x-shift(row)-.5
   for(let col=Math.floor(u);col<=Math.ceil(u);col++){
    if(cells[col]==='g')d=Math.min(d,Math.hypot(u-col,y-row-.5))
   }
  }
  return smooth(clamp((1.02-d)/.40))
 }
 // Shared coastal profile. Sample the hinterland even when the contour
 // falls outside its cell. Broad noise keeps adjacent beaches connected.
 function hardness(x,y,drive=spur(x,y),margin=apron(x,y)){
  const f=world.coast
  const bend=clamp((4*f(x,y)-f(x-.61,y)-f(x+.61,y)-f(x,y-.61)-f(x,y+.61))*.31,-1,1)
  const dx=f(x+.23,y)-f(x-.23,y),dy=f(x,y+.23)-f(x,y-.23)
  const t=.32/Math.max(.01,Math.hypot(dx,dy)),u=x+t*dx,v=y+t*dy
  const stone=world.field(u,v,'scree'),wet=world.field(u,v,'marsh')
  const geology=.47+.33*bend+.51*stone+.39*coastNoise(x,y,1.36,681)+.21*coastNoise(x,y,.65,689)
  const cape=smooth(clamp((drive+.02)*1.4))
  return clamp(geology-.19*wet+.49*cape+.43*margin)*smooth(clamp((riverDistance(x,y)-.13)/.30))
 }
 // Piecewise planar rock joints. Rotated triangles give the shore straight
 // runs and abrupt changes of direction without following grid rows.
 function fracture(u,v){
  const i=Math.floor(u),j=Math.floor(v),x=u-i,y=v-j
  const a=joint(i,j,981),b=joint(i+1,j,981),c=joint(i,j+1,981),d=joint(i+1,j+1,981)
  const f=x+y<1?a*(1-x-y)+b*x+c*y:d*(x+y-1)+b*(1-y)+c*(1-x)
  return clamp((f-.5)*3.6,-1,1)
 }
// Zero crossings of the terrain mesh, in cell coordinates.
function shoreline(nx,ny,steps){
 const stride=nx+1,N=stride*(ny+1),hardnessMap=new Uint8Array(N),values=new Float32Array(N),distance=new Float32Array(N).fill(1),occupied=new Set();
 // Oblique fracture lines interrupt the smooth cell envelope. The rock
 // anchors and the water shader must see the same displaced contour.
 function contour(x,y){
  const base=world.coast(x,y)
  if(Math.abs(base)>=1.75)return base
  const u=.8*x+.6*y,v=.8*y-.6*x
  const ledge=coastNoise(u*.72,v*1.35,.49,941)
  const cut=coastNoise(v,u*1.51,.243,942)
  const tooth=coastNoise(u,v,.146,943)
  const headland=clamp((4*base-world.coast(x-.52,y)-world.coast(x+.52,y)-world.coast(x,y-.52)-world.coast(x,y+.52))*.42)
  const fault=fracture((u+.32*v)/.61,v/.47)
  // Preserve narrow capes and cut deeper notches on long straight runs.
  const block=fracture(v/.89,(u-.24*v)/.75)
  const shape=spur(x,y),margin=apron(x,y)
  const hard=hardness(x,y,shape,margin)
  const outcrop=.25*ledge+.17*cut+.095*tooth+.32*fault+.24*block
  // Push across the broad slope, so a spur can continue beyond
  // the steep transition in the original distance field.
  const dx=world.coast(x+.34,y)-world.coast(x-.34,y)
  const dy=world.coast(x,y+.34)-world.coast(x,y-.34)
  const axis=dx*dx/(dx*dx+dy*dy+.001)
  const phase=.65*coastNoise(x,y,1.72,1100)
  const arc=mix(Math.cos(4.2*x+phase),Math.cos(4.55*y+1.72+phase),axis)
  const drive=shape*.66+.95*arc
  const wave=(drive>0?2.16:1.42)*drive+.37*headland
  const change=clamp(mix(wave,1.69+1.36*arc,margin)+mix(.16*ledge+.065*cut,outcrop,hard),-.82,1.95)
  const taper=1-smooth(clamp((Math.abs(base)-1.16)/.59))
  const delta=change*taper*smooth(clamp((riverDistance(x,y)-.11)/.29))
  // Preserve the sign at the centre of every playable cell.
  const row=Math.floor(y),col=Math.floor(x-shift(row))
  const radius=Math.hypot(x-shift(row)-col-.5,y-row-.5)
  return base+delta*smooth(clamp(radius/.32))
 }
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)values[j*stride+i]=contour(i/steps-2,j/steps-2);
 // Relax the signed contour before extracting crossings. Lock cell centres
 // and leave the fine edge of exposed granite rougher than sheltered sand.
 const raw=values.slice()
 for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){
  const k=j*stride+i
  if(Math.abs(raw[k])>1.58)continue
  const centre=j%steps===steps/2 && (i-steps*shift(Math.floor(j/steps)))%steps===steps/2
  if(centre)continue
  const lateral=raw[k-1]+raw[k+1]+raw[k-stride]+raw[k+stride]
  const diagonal=raw[k-stride-1]+raw[k-stride+1]+raw[k+stride-1]+raw[k+stride+1]
  const weight=.88-.29*hardness(i/steps-2,j/steps-2)
  values[k]=mix(raw[k],(2*lateral+diagonal)/12,weight)
 }
 function sample(a,b){
  const i=clamp(Math.floor(a),0,nx-1),j=clamp(Math.floor(b),0,ny-1)
  const k=j*stride+i,u=clamp(a-i)
  return mix(mix(values[k],values[k+1],u),mix(values[k+stride],values[k+stride+1],u),clamp(b-j))
 }
 function crossing(i,j,d,e,t){
  const a=i+d*t,b=j+e*t,x=a/steps-2,y=b/steps-2;
  for(let l=Math.max(0,j-7);l<=Math.min(ny,j+8);l++)for(let k=Math.max(0,i-7);k<=Math.min(nx,i+8);k++){
   const pos=l*stride+k;
   distance[pos]=Math.min(distance[pos],((a-k)**2+(b-l)**2)/64)
  }
  const key=Math.floor(a/.95)+','+Math.floor(b/.95);
  if(occupied.has(key))return;
  occupied.add(key);
  const dx=sample(a+1,b)-sample(a-1,b),dy=sample(a,b+1)-sample(a,b-1);
  const theta=Math.atan2(dy/K,dx);
  const rock=world.field(x,y,'scree');
  const hash=Math.sin(x*34+y*73);

  const depth=Math.max(0,-world.coast(x-.24*Math.cos(theta),y-.24*Math.sin(theta)));
  // Adjacent cuts share geology, and distant edits never renumber the coast.
  const hard=hardness(x,y)
  if(hard<.48){
   if(riverDistance(x,y)<.14||joint(i,j,710)>.58)return
   const wet=world.field(x+.24*Math.cos(theta),y+.24*Math.sin(theta),'marsh')
   const kind=wet>.22||riverDistance(x,y)<.35?2:hard>.36||joint(i,j,711)<.24?3:joint(i,j,712)<.53?0:1
   const inset=kind===2?.052:kind===3?.038:.13+.12*joint(i,j,713)
   const u=x+inset*Math.cos(theta),v=y+inset*Math.sin(theta)
   if(sample((u+2)*steps,(v+2)*steps)>.035&&riverDistance(u,v)>.11)
    strand.push([u,v,kind,(kind===3?.09:.16)*(.65+joint(i,j,714))])
   return
  }
  // Use coherent runs of stone with shorter turf breaks in between.
  const ledge=coastNoise(x,y,.41,1048)
  if(hard<.70&&ledge<-.39)return
  const family=hard+.14*ledge>.64?0:4
  const id=family+Math.min(3,Math.floor(2+2*coastNoise(x,y,.29,682)))
  const len=S*(family===4?.73:.94)*(.57+.112*hash+.10*rock+.045*depth+.114*coastNoise(x,y,.42,947));
  // Keep the finer shoreline samples for the water even where a single
  // large face spans several crossings. Preserve corners with opposed normals.
  for(let n=rocks.length-1;n>=0;n--){
   const [u,v,angle,other]=rocks[n]
   if(y*S-v>S*.6)break
   if(Math.cos(angle-theta)>.56&&Math.hypot(x*S-u,y*S-v)<S*(id<4&&other<4?.19:.15))return
  }
  rocks.push([x*S,y*S,theta,id,len,rock,depth,joint(i,j,741),ledge])
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const k=j*stride+i,v=values[k];
  if((v>0)!==(values[k+1]>0))crossing(i,j,1,0,v/(v-values[k+1]));
  if((v>0)!==(values[k+stride]>0))crossing(i,j,0,1,v/(v-values[k+stride]))
 }
 // Preserve physical distance separately from optical depth and beach width.
 const inland=new Float32Array(N)
 // In the water the signed value is optical depth. Sample land around
 // each point to distinguish enclosed shallows from exposed rock faces.
 for(let k=0;k<N;k++){
  const d=Math.sqrt(distance[k])*3.5
  if(values[k]>0)inland[k]=d/3.5
  if(d>=3.5){distance[k]=values[k]>0?d:-d;continue}
  const i=k%stride,j=Math.floor(k/stride)
  const x=i/steps-2,y=j/steps-2
  const hard=hardness(x,y)
  hardnessMap[k]=Math.round(255*hard)
  // Compress positive distances to widen dry sand on sheltered strands.
  if(values[k]>0){
   distance[k]=d*mix(.56,1.34,smooth(clamp((hard-.09)/.46)))*(1+.29*coastNoise(x,y,.52,958))
   continue
  }
  let land=0
  for(const [a,b] of bearings){
   const u=i+a,v=j+b
   if(u>=0&&u<=nx&&v>=0&&v<=ny)land+=smooth(clamp(.5+values[v*stride+u]*.85))
  }
  const bank=coastNoise(x,y,1.23,948)+.52*coastNoise(x,y,.43,949)
  const slope=clamp(1.02-.116*land+1.06*hard+.49*bank,.56,2.26)
  distance[k]=-d*mix(slope,1,smooth(clamp((d-2.25)/1.25)))
 }
 // Continue the exact one-cell coastal band with an eight-neighbour
 // distance transform. Two sweeps keep the cost linear on large maps.
 const reach=new Float32Array(N),diag=Math.SQRT2
 for(let k=0;k<N;k++)reach[k]=values[k]>0?0:steps*18
 for(const dir of [1,-1]){
  for(let j=dir===1?0:ny;j>=0&&j<=ny;j+=dir){
   for(let i=dir===1?0:nx;i>=0&&i<=nx;i+=dir){
    const k=j*stride+i,prev=k-stride*dir
    let r=reach[k]
    if(!r)continue
    if(i-dir>=0&&i-dir<=nx)r=Math.min(r,reach[k-dir]+1)
    if(prev>=0&&prev<N){
     r=Math.min(r,reach[prev]+1)
     if(i>0)r=Math.min(r,reach[prev-1]+diag)
     if(i<nx)r=Math.min(r,reach[prev+1]+diag)
    }
    reach[k]=r
   }
  }
 }
 // Bend the offshore contours into banks and basins. Seeded relief
 // stays fixed to the map as the camera moves, also in all-water worlds.
 for(let k=0;k<N;k++){
  if(distance[k]!==-3.5)continue
  const x=(k%stride)/steps-2,y=Math.floor(k/stride)/steps-2
  const warp=coastNoise(x,y,6.5,2011)*2.8
  const u=.86*x+.51*y+warp,v=.86*y-.51*x
  const basin=coastNoise(u,v+warp,9,2012)
  const bank=coastNoise(u,v*1.86+warp,4.6,2013)
  const offshore=Math.max(0,reach[k]/steps-1)
  const depth=offshore*(.92+.38*basin+.29*bank)
  distance[k]=-3.5-Math.min(depth,11+4*basin+1.5*bank)
 }
 return {coastSamples:distance,hardnessMap,inland}
}
 const steps=8,nx=(W+5)*steps,ny=(H+4)*steps;
 const bearings=[[6,0],[-6,0],[0,6],[0,-6],[4,4],[4,-4],[-4,4],[-4,-4]]
 const {coastSamples,hardnessMap,inland}=shoreline(nx,ny,steps);
 const verts=new Float32Array((nx+1)*(ny+1)*10),ids=new Uint32Array(nx*ny*6);
 // Sample the shared mesh once, including a one-vertex skirt for centered differences.
 const stride=nx+3;
 const elevations=new Float32Array(stride*(ny+3));
 for(let j=-1;j<=ny+1;j++)for(let i=-1;i<=nx+1;i++){
  const x=i/steps-2,y=j/steps-2
  const col=clamp(i,0,nx),k=clamp(j,0,ny)*(nx+1)+col
  const d=inland[k]
  if(d<=0)continue
  const base=world.height(x,y)
  let height=base
  if(d<1){
   // Average the geology over a quarter cell. Roll the crest back from
   // the water, then fade into the existing upland without a second ridge.
   let weight=0,total=0
   for(let t=-2;t<=2;t++)for(let r=-2;r<=2;r++){
    const q=k+t*(nx+1)+r
    if(q<0||q>=inland.length||inland[q]>=1||col+r<0||col+r>nx)continue
    const w=(3-Math.abs(t))*(3-Math.abs(r))
    weight+=w
    total+=w*hardnessMap[q]
   }
   const hard=smooth(clamp((total/(255*Math.max(1,weight))-.20)/.58))
   const terrace=coastNoise(x,y,.81,1041)
   const ramp=smooth(clamp(d/mix(.45,.235,hard)))
   const shoulder=1-smooth(clamp((d-.22-.08*terrace)/.69))
   const fold=coastNoise(x+.33*terrace,y,.38,1048)
   const lift=mix(.7,13.8,hard)*(1+.24*terrace+.14*fold)*shoulder
   const bank=smooth(clamp((riverDistance(x,y)-.10)/.32))
   height=base*smooth(clamp(d/.14))+ramp*lift*bank*(1-.62*clamp(base/15))
  }
  elevations[(j+1)*stride+i+1]=height*K
 }
 // The summit silhouette casts beyond the mesh without folding its projection.
 const casters=elevations.slice()
 for(const {u,v,power} of data.ranges.summits){
  const x=(u+2)*steps+1,y=(v+2)*steps+1
  const summit=world.height(u,v)
  for(let j=Math.floor(y)-5;j<=y+5;j++)for(let i=Math.floor(x)-5;i<=x+5;i++){
   const k=j*stride+i
   if(elevations[k]<=0)continue
   const cone=Math.max(0,1-Math.hypot(i-x,j-y)/5)
   casters[k]=Math.max(casters[k],summit*power*2.24*cone)
  }
 }
 const lighting=lightField(elevations,stride,nx,ny,S/steps,casters)
 let v=0,k=0;
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const x=i/steps-2,y=j/steps-2,index=(j+1)*stride+i+1,h=elevations[index];
  const l=elevations[index-1],r=elevations[index+1],a=elevations[index-stride],b=elevations[index+stride];
  // Leave a positive screen-space interval on every steep face.
  const projected=j?Math.min(h,verts[v-(nx+1)*10+2]+.84*S/steps):h
  verts.set([x,y*K,projected,coastSamples[j*(nx+1)+i],(l-r)*steps/128,(a-b)*steps/128,lighting.light[j*(nx+1)+i],
   world.field(x,y,'scree'),world.field(x,y,'canopy'),world.field(x,y,'marsh')],v);
  v+=10;
  if(i<nx&&j<ny){
   const p=i+j*(nx+1),q=p+nx+1;
   ids.set([p,q,p+1,q,q+1,p+1],k);k+=6;
  }
 }

 return {verts,ids,rocks,strand,hardnessMap,cols:nx+1,...lighting}
}
