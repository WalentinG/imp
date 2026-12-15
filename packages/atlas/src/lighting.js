// Coordinates grow east and south. Distances are in mesh steps.
const SUN=Object.freeze({x:-.85,y:-.55,z:.48})
function lightField(elevation,stride,nx,ny,step,casters=elevation){
 const light=new Float32Array((nx+1)*(ny+1)).fill(1)
 const horizon=new Float32Array(light.length),cavity=new Float32Array(light.length)
 const norm=Math.hypot(SUN.x,SUN.y,SUN.z)
 const directions=[1,-1,stride,-stride,stride+1,stride-1,1-stride,-1-stride]
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
  const i=(y+1)*stride+x+1,p=y*(nx+1)+x,h=elevation[i]
  if(h<=0)continue
  const dx=(elevation[i-1]-elevation[i+1])/(2*step)
  const dy=(elevation[i-stride]-elevation[i+stride])/(2*step)
  const incidence=(SUN.z+1.49*(SUN.x*dx+SUN.y*dy))/(norm*Math.hypot(1,dx*1.49,dy*1.49))
  let bowl=0
  // Opposite pairs cancel constant slopes, retaining concavity.
  for(let d=0;d<8;d+=2){
   const delta=directions[d],scale=d<4?1:Math.SQRT2
   for(const reach of [1,3,7]){
    if(Math.min(x,y,nx-x,ny-y)<reach)continue
    const rise=elevation[i+reach*delta]+elevation[i-reach*delta]-2*h
    bowl+=Math.max(0,rise)/(scale*step*reach)
   }
  }
  cavity[p]=clamp(bowl*.13)
  // Sample a subpixel ray to avoid hard steps where it crosses mesh rows.
  let obstruction=0
  for(let r=1;r<=Math.min(x,12);r++){
   const offset=r*SUN.y/SUN.x,j=Math.floor(offset)
   if(j>=y)break
   const a=i-r-j*stride
   const rise=mix(casters[a],casters[a-stride],offset-j)-h
   obstruction=Math.max(obstruction,rise/(step*r)-SUN.z/-SUN.x)
  }
  horizon[p]=smooth(clamp(obstruction/.42))
  light[p]=clamp((.65+1.06*incidence)*(1-.30*cavity[p])*(1-.38*horizon[p]),.49,1.62)
 }
 // A short separable penumbra on the cast component only.
 const penumbra=horizon.slice()
 for(const stride of [1,nx+1]){
  const src=penumbra.slice()
  for(let y=1;y<ny;y++)for(let x=1;x<nx;x++){
   const k=y*(nx+1)+x
   penumbra[k]=.25*(src[k-stride]+2*src[k]+src[k+stride])
  }
 }
 for(let k=0;k<light.length;k++)if(horizon[k]!==penumbra[k]){
  light[k]=clamp(light[k]*(1-.38*penumbra[k])/(1-.38*horizon[k]),.49,1.62)
 }
 return {light,horizon,cavity}
}
function lightAt(mesh,x,y){
 const {light,cols}=mesh
 const u=clamp((x+2)*8,0,cols-1.001),v=clamp((y+2)*8,0,light.length/cols-1.001)
 const i=Math.floor(u),j=Math.floor(v),k=j*cols+i
 return mix(mix(light[k],light[k+1],u-i),mix(light[k+cols],light[k+cols+1],u-i),v-j)
}
