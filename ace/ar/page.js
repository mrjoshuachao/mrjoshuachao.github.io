// Refine an identified A6 cover using its long, straight edges. MindAR
// matches the printed text. Its small template patches alone give a noisy
// tilt, magnified by the distance between the virtual ring and the paper.
// Coordinates here are camera pixels (Y down), prior to the WebGL transform.
const N=384, half=N/2, samples=23

// Solve six normal equations with partial pivoting. Columns 0..2 are
// translation in cover widths, 3..5 rotate about the centre of the page.
function solve(rows) {
  for(let j=0;j<6;j++){
    let best=j
    for(let k=j+1;k<6;k++)if(Math.abs(rows[k][j])>Math.abs(rows[best][j]))best=k
    const pivot=rows[best]
    if(Math.abs(pivot[j])<1e-8)return false
    rows[best]=rows[j];rows[j]=pivot
    const scale=pivot[j]
    for(let k=j;k<7;k++)pivot[k]/=scale
    for(let k=0;k<6;k++)if(k!==j){
      const row=rows[k],w=row[j]
      for(let i=j;i<7;i++)row[i]-=pivot[i]*w
    }
  }
  return true
}

function turn(v,x,y,z) {
  // Rodrigues rotation of one column of the camera-space basis.
  const a=Math.hypot(x,y,z)
  if(a<1e-8)return
  const s=Math.sin(a)/a,c=Math.cos(a)
  const [i,j,k]=v,d=(i*x+j*y+k*z)*(1-c)/(a*a)
  v[0]=c*i+d*x+s*(y*k-z*j)
  v[1]=c*j+d*y+s*(z*i-x*k)
  v[2]=c*k+d*z+s*(x*j-y*i)
}

// Fit four independent straight lines to actual edge samples. Fitting a
// homography to corners projected by the pose itself would just reproduce
// the focal length assumed by that pose.
function measureLens(hits,outline,cx,cy,ratio) {
  const lines=[]
  for(let i=0;i<4;i++){
    const [x,y]=outline[i],[u,v]=outline[(i+1)%4]
    const length=Math.hypot(u-x,v-y)
    if(length<56)return 0
    const a=(u-x)/length,b=(v-y)/length
    let n=0,s=0,t=0,ss=0,st=0
    for(const p of hits){
      if(p.side!==i)continue
      const dx=p.x-x,dy=p.y-y
      const along=a*dx+b*dy,off=a*dy-b*dx
      if(Math.abs(off)>1.55)continue
      n++;s+=along;t+=off;ss+=along*along;st+=along*off
    }
    const scatter=ss-s*s/n
    if(n<15||scatter<n*length*length*.027)return 0
    const slope=(st-s*t/n)/scatter
    const nx=-b-a*slope,ny=a-b*slope
    lines.push([nx,ny,nx*(x-cx)+ny*(y-cy)+(t-slope*s)/n])
  }
  const corners=[]
  for(let i=0;i<4;i++){
    const [a,b,c]=lines[i],[d,e,f]=lines[(i+3)%4],k=a*e-b*d
    if(Math.abs(k)<.4)return 0
    corners.push([(c*e-f*b)/k,(a*f-d*c)/k])
  }
  const [[x,y],[u,v],[r,s],[p,q]]=corners
  const a=u-r,b=p-r,c=v-s,d=q-s,det=a*d-b*c
  if(Math.abs(det)<1)return 0
  const ex=x-u+r-p,ey=y-v+s-q
  const g=(ex*d-ey*b)/det,h=(a*ey-c*ex)/det
  // The two physical axes of the A6 cover must be perpendicular with
  // equal scale per mm. Solve both constraints for the same f squared.
  const ax=u*(1+g)-x,ay=v*(1+g)-y
  const bx=(p*(1+h)-x)/ratio,by=(q*(1+h)-y)/ratio,bz=h/ratio
  const m=g*g-bz*bz,n=2*g*bz
  const l=ax*ax+ay*ay-bx*bx-by*by,k=2*(ax*bx+ay*by)
  const f2=-(l*m+k*n)/(m*m+n*n)
  if(!(f2>0))return 0
  const norm=ax*ax+ay*ay+f2*g*g
  const tilt=f2*(g*g+bz*bz)/norm
  // Nearly parallel views have no reliable perspective baseline. Extreme
  // edge-on views amplify subpixel noise. Keep the existing lens in both.
  if(tilt<.14 || tilt>.82 || Math.hypot(l+m*f2,k+n*f2)>.023*norm)return 0
  return Math.sqrt(f2)
}

export function pageFit(controller,width,height) {
  const src=controller.inputLoader.context.canvas
  const lens=controller.projectionTransform[0][0]
  const ratio=height/width
  const lenses=[]
  let estimate=0
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=N
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const normal=Array.from({length:6},()=>new Float64Array(7))
  const J=new Float64Array(6)
  const corners=[[-.5,-ratio/2],[.5,-ratio/2],[.5,ratio/2],[-.5,ratio/2]]
  const hits=[]
  const grey=new Uint8Array(N*N)
  // A small reference of the successfully matched print. Compare the
  // rectified title and subtitle even when the light level has changed.
  const pattern=new Float32Array(20*24),current=new Float32Array(pattern.length)
  let calibrated=false
  function samePrint(project,inFrame){
    let sum=0,squares=0,cross=0,i=0,visible=0,ref=0,ref2=0
    for(let row=0;row<24;row++){
      const y=(row<14?.125+row*.025:.61+(row-14)*.024)-.5
      for(let col=0;col<20;col++){
        const [x,v]=project([(col-9.5)*.044,y*ratio])
        if(!inFrame(x,v)){i++;continue}
        const l=pixel(x,v)
        visible++
        ref+=pattern[i]
        ref2+=pattern[i]*pattern[i]
        current[i]=l
        sum+=l
        squares+=l*l
        cross+=l*pattern[i++]
      }
    }
    if(visible<.6*i)return false
    const norm=Math.sqrt(Math.max(0,squares-sum*sum/visible))
    if(norm<12*Math.sqrt(visible))return false
    if(!calibrated){
      if(visible===i){
        for(let j=0;j<i;j++)pattern[j]=(current[j]-sum/i)/norm
        calibrated=true
      }
      return false
    }
    const reference=Math.sqrt(Math.max(0,ref2-ref*ref/visible))
    return reference>.42 && (cross-sum*ref/visible)>.55*norm*reference
  }
  function pixel(x,y){
    const i=Math.floor(x),j=Math.floor(y),p=j*N+i,u=x-i,v=y-j
    return grey[p]*(1-u)*(1-v)+grey[p+1]*u*(1-v)+grey[p+N]*(1-u)*v+grey[p+N+1]*u*v
  }
  // Return null when the surrounding surface and paper have no clear
  // boundary. In that case use the ordinary image-feature pose.
  function refine(prior,source=src,rotated=false) {
    estimate=0
    const R=[0,1,2].map(i=>prior.map(row=>row[i]))
    const C=prior.map(row=>row[3]/width+.5*(row[0]+row[1]*ratio))
    const correction=refine.focal/lens
    C[2]*=correction
    if(!Number.isFinite(C[2])||C[2]<1.25||C[2]>24)return null
    // Fix the sampling grid to camera pixels, not to the previous estimate.
    // Otherwise even a stationary page can oscillate at subpixel boundaries.
    const span=refine.focal/C[2],scale=1/Math.max(1,Math.round(span/175))
    const ox=Math.round((src.width*.5+span*C[0])*scale)/scale
    const oy=Math.round((src.height*.5+span*C[1])*scale)/scale
    const f=refine.focal*scale,cx=half-.5+(src.width*.5-ox)*scale,cy=half-.5+(src.height*.5-oy)*scale
    const project=([x,y])=>{
      const k=f/(C[2]+R[0][2]*x+R[1][2]*y)
      return [cx+k*(C[0]+R[0][0]*x+R[1][0]*y),cy+k*(C[1]+R[0][1]*x+R[1][1]*y)]
    }
    const outline=corners.map(project)
    const box=half/scale
    ctx.clearRect(0,0,N,N)
    if(rotated && source!==src){
      ctx.save()
      ctx.translate(N,0)
      ctx.rotate(Math.PI/2)
      ctx.drawImage(source,oy-box,src.width-ox-box,2*box,2*box,0,0,N,N)
      ctx.restore()
    }else ctx.drawImage(source,ox-box,oy-box,2*box,2*box,0,0,N,N)
    const data=ctx.getImageData(0,0,N,N).data
    // Ignore clipped border pixels instead of treating frame edges as paper.
    for(let i=0;i<grey.length;i++)grey[i]=data[i*4+1]
    const maxDelta=Math.round(.142*span*scale)
    const inFrame=(x,y)=>x>2&&y>2&&x<N-3&&y<N-3&&
      Math.abs((x-half)/scale+ox-src.width*.5)<src.width*.5-3&&
      Math.abs((y-half)/scale+oy-src.height*.5)<src.height*.5-3
    hits.length=0
    let clipped=-1
    for(let side=0;side<4;side++){
      const end=(side+1)%4
      const [ax,ay]=outline[side],[bx,by]=outline[end]
      const len=Math.hypot(bx-ax,by-ay)
      // The short side compresses into a narrow strip near grazing angles.
      // Keep enough image evidence for every edge and the same inlier tests.
      if(!(len>18))return null
      const nx=(by-ay)/len,ny=(ax-bx)/len
      let count=0
      for(let j=0;j<samples;j++){
        const t=.08+.84*(j+.5)/samples
        const x=ax+(bx-ax)*t,y=ay+(by-ay)*t
        let score=34,edge
        for(let d=-maxDelta;d<=maxDelta;d++){
          const u=x+d*nx,v=y+d*ny
          if(!inFrame(u,v))continue
          const inside=pixel(u-nx,v-ny),outside=pixel(u+nx,v+ny)
          const diff=inside-outside
          if(diff<score||inside<84)continue
          const rank=diff*(1-.36*Math.abs(d)/maxDelta)
          if(rank<=score)continue
          // Centroid of the falling edge over a five-sample strip.
          const a=pixel(u-2*nx,v-2*ny),b=pixel(u+2*nx,v+2*ny)
          if(a-b<.65*diff)continue
          const shift=(inside+pixel(u,v)+outside-1.5*(a+b))/(a-b)
          edge=d+Math.max(-1,Math.min(1,shift))
          score=rank
        }
        if(edge===undefined)continue
        count++
        hits.push({side,x:x+nx*edge,y:y+ny*edge})
      }
      if(count<samples*.55){
        // Continue across one clipped border only with three strong edges
        // and an independent match of the remaining printed text.
        if(!calibrated || clipped!==-1 || inFrame((ax+bx)*.5,(ay+by)*.5))return null
        clipped=side
      }
    }
    // Minimise point-to-line reprojection distance on the rigid rectangle.
    // Use a robust loss to ignore fingers, print and nearby background edges.
    for(let pass=0;pass<6;pass++){
      const points=corners.map(project)
      for(const row of normal)row.fill(0)
      const votes=[0,0,0,0]
      for(const {side,x,y} of hits){
        const end=(side+1)%4
        const [ax,ay]=points[side],[bx,by]=points[end]
        const len=Math.hypot(bx-ax,by-ay),nx=(by-ay)/len,ny=(ax-bx)/len
        const err=(x-ax)*nx+(y-ay)*ny
        if(Math.abs(err)<1.65)votes[side]++
        if(pass===5)continue
        const t=((x-ax)*(-ny)+(y-ay)*nx)/len
        const u=corners[side][0]*(1-t)+corners[end][0]*t
        const v=corners[side][1]*(1-t)+corners[end][1]*t
        const a=u*R[0][0]+v*R[1][0],b=u*R[0][1]+v*R[1][1],c=u*R[0][2]+v*R[1][2]
        const z=C[2]+c
        J[0]=nx*f/z;J[1]=ny*f/z;J[2]=-(J[0]*(C[0]+a)+J[1]*(C[1]+b))/z
        J[3]=b*J[2]-c*J[1];J[4]=c*J[0]-a*J[2];J[5]=a*J[1]-b*J[0]
        const weight=1/(1+(err/(pass<2?6:1.55))**2)
        for(let i=0;i<6;i++){
          for(let k=0;k<6;k++)normal[i][k]+=weight*J[i]*J[k]
          normal[i][6]+=weight*J[i]*err
        }
      }
      if(pass===5){
        if(votes.some((n,i)=>i!==clipped && n<samples*.53) ||
            votes.reduce((a,b)=>a+b,0)<samples*(clipped<0?2.74:2.16))return null
        break
      }
      for(let i=0;i<6;i++)normal[i][i]+=i===3||i===4?280:5
      if(!solve(normal))return null
      const [dx,dy,dz,rx,ry,rz]=normal.map(row=>row[6])
      if(Math.hypot(rx,ry,rz)>.29||Math.hypot(dx,dy)>.23||Math.abs(dz)>C[2]*.2)return null
      C[0]+=dx;C[1]+=dy;C[2]+=dz
      for(const axis of R)turn(axis,rx,ry,rz)
    }
    refine.matches=samePrint(project,inFrame)
    if(clipped>=0 && !refine.matches)return null
    if(clipped<0 && refine.matches)estimate=measureLens(hits,corners.map(project),cx,cy,ratio)/scale
    // MindAR's templates retain their original intrinsics. Keep the
    // transported depth in that basis until exporting the display pose.
    C[2]/=correction
    return C.map((v,i)=>[R[0][i],R[1][i],R[2][i],width*(v-.5*(R[0][i]+ratio*R[1][i]))])
  }
  refine.focal=lens
  refine.calibrate=()=>{
    if(!(estimate>lens*.74 && estimate<lens*1.42))return
    lenses.push(estimate)
    if(lenses.length>19)lenses.shift()
    if(lenses.length<8)return
    const sorted=lenses.slice().sort((a,b)=>a-b)
    const mid=sorted[sorted.length>>1]
    if(sorted[Math.floor(.75*sorted.length)]-sorted[Math.floor(.25*sorted.length)]>.08*mid)return
    const error=mid-refine.focal
    if(Math.abs(error)>.012*mid)refine.focal+=Math.max(-.0035*lens,Math.min(.0035*lens,error*.1))
  }
  refine.reset=()=>{calibrated=false}
  return refine
}
