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

// Track the actual book typography when a white cover has little contrast
// against the desk, or a display bezel is a stronger edge than the page.
// The grayscale reference comes from the same .mind file as acquisition.
function printTracker(ref,ratio,grey){
  const {width:w,height:h,data}=ref
  const half=new Float32Array(N*N/4),quarter=new Float32Array(N*N/16)
  const rows=Array.from({length:6},()=>new Float64Array(7))
  const J=new Float64Array(6)
  function down(src,dst,n){
    for(let y=0,k=0;y<n;y+=2)for(let x=0;x<n;x+=2){
      const i=y*n+x
      dst[k++]=(src[i]+src[i+1]+src[i+n]+src[i+n+1])*.25
    }
  }
  function pattern(step,r){
    const points=[]
    for(let y=r+3;y<h-r-3;y+=step){
      const v=(y+.5)/h
      // Exclude the colour bar and the large blank spaces.
      if(v<.045 || v>.94 || (v>.455&&v<.6))continue
      for(let x=r+4;x<w-r-4;x+=step){
        let lum=0
        for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)lum+=data[(y+j)*w+x+i]
        points.push({x:(x+.5)/w-.5,y:(v-.5)*ratio,ref:lum/((2*r+1)**2),
          px:0,py:0,live:0,a:0,b:0,c:0})
      }
    }
    return points
  }
  const coarse=pattern(11,4),fine=pattern(6,2)
  const sparse=coarse.filter((_,i)=>i%5===0)
  function light(src,n,x,y){
    const i=x|0,j=y|0,t=j*n+i,u=x-i,v=y-j
    return (src[t]*(1-u)+src[t+1]*u)*(1-v)+(src[t+n]*(1-u)+src[t+n+1]*u)*v
  }
  return function track(C,R,cx,cy,f,span,verifyOnly=false,recover=false){
    if(!(span>72 && span<280))return false
    down(grey,half,N)
    function project(points,s){
      for(const p of points){
        p.a=R[0][0]*p.x+R[1][0]*p.y
        p.b=R[0][1]*p.x+R[1][1]*p.y
        p.c=R[0][2]*p.x+R[1][2]*p.y
        const k=f/(C[2]+p.c)
        p.px=(cx+.5+k*(C[0]+p.a))/s-.5
        p.py=(cy+.5+k*(C[1]+p.b))/s-.5
      }
    }
    let gain,bias
    function score(points,src,n,dx,dy){
      let count=0,top=0,bot=0,a=0,b=0,ab=0,aa=0,bb=0
      for(const p of points){
        const x=p.px+dx,y=p.py+dy
        if(!(x>2&&x<n-3&&y>2&&y<n-3)){p.live=-1;continue}
        const t=p.ref,u=light(src,n,x,y)
        p.live=u
        if(u<8)continue
        count++
        if(p.y<0)top++
        else bot++
        a+=t;b+=u;ab+=t*u;aa+=t*t;bb+=u*u
      }
      if(count<points.length*.75||Math.min(top,bot)<count*.22)return -1
      const variance=bb-b*b/count,reference=aa-a*a/count
      if(variance<count*42||reference<count*42)return -1
      gain=Math.sqrt(variance/reference)
      bias=(b-gain*a)/count
      return (ab-a*b/count)/Math.sqrt(variance*reference)
    }
    if(verifyOnly){
      project(fine,2)
      return score(fine,half,N/2,0,0)
    }
    down(half,quarter,N/2)
    project(coarse,4)
    let best=score(coarse,quarter,N/4,0,0),bx=0,by=0
    if(best<.65){
      // A short translation search bridges a missed camera frame. Never
      // accept the result until the full 6-DOF fit agrees with the ink.
      const r=Math.min(7,Math.ceil(.12*span/4))
      function consider(i,j){
        const q=score(coarse,quarter,N/4,i,j)-.004*(Math.abs(i)+Math.abs(j))
        if(q>best){best=q;bx=i;by=j}
      }
      for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)consider(i,j)
      // At low camera cadence a pan can travel much farther between two
      // observations. Search the outer band at half resolution only when
      // the neighbourhood is inconclusive, then refine the best offset.
      if(best<.56 || Math.max(Math.abs(bx),Math.abs(by))===r){
        // A small, distant cover can move just as many screen pixels.
        const reach=Math.max(16,Math.min(20,2*Math.ceil(.33*span/8)))
        for(let j=-reach;j<=reach;j+=2)for(let i=-reach;i<=reach;i+=2)
          if(Math.abs(i)>r || Math.abs(j)>r)consider(i,j)
        const x=bx,y=by
        for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)consider(i,j)
      }
      // After losing the print, a pull-away can exceed the local depth
      // solver's range. Rank a few nearby scales about the page centre
      // with sparse samples, then check the denser pattern at each peak.
      if(recover && best>-1 && best<.60){
        const seed=C.slice()
        let zoom=1
        for(const factor of [.90,1.11,.80,1.23,.71,1.35]){
          if(span*factor<70 || span*factor>260)continue
          for(let i=0;i<3;i++)C[i]=seed[i]/factor
          project(coarse,4)
          let peak=-1,x=0,y=0
          for(let j=-10;j<=10;j+=2)for(let i=-10;i<=10;i+=2){
            const q=score(sparse,quarter,N/4,i,j)
            if(q>peak){peak=q;x=i;y=j}
          }
          const old=best
          for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)consider(i,j)
          if(best>old)zoom=factor
        }
        for(let i=0;i<3;i++)C[i]=seed[i]/zoom
      }
      if(best<.32)return false
      C[0]+=4*bx*C[2]/f
      C[1]+=4*by*C[2]/f
    }
    // Coarse to fine photometric alignment on the rigid cover plane.
    // Normalize for exposure, then solve the same six pose parameters as
    // the edge fit. Robust weights keep highlights and fingertips local.
    const coarsePasses=recover?5:3
    for(let pass=0;pass<coarsePasses+5;pass++){
      const s=pass<coarsePasses?4:2,n=N/s,src=s===4?quarter:half,points=s===4?coarse:fine
      project(points,s)
      const match=score(points,src,n,0,0)
      if(match<.27)return false
      if(pass===coarsePasses+4)return match
      for(const row of rows)row.fill(0)
      for(const p of points){
        if(p.live<8)continue
        const {px:x,py:y,a,b,c}=p
        const err=(p.live-bias-gain*p.ref)/40
        const z=C[2]+c
        const k=f/(s*z*80)
        J[0]=(light(src,n,x+1,y)-light(src,n,x-1,y))*k
        J[1]=(light(src,n,x,y+1)-light(src,n,x,y-1))*k
        J[2]=-((C[0]+a)*J[0]+(C[1]+b)*J[1])/z
        J[3]=b*J[2]-c*J[1];J[4]=c*J[0]-a*J[2];J[5]=a*J[1]-b*J[0]
        const wt=1/(1+err*err*.42)
        for(let j=0;j<6;j++){
          const v=wt*J[j]
          for(let i=0;i<6;i++)rows[j][i]+=v*J[i]
          rows[j][6]-=v*err
        }
      }
      // A frontal view constrains tilt poorly. During recovery, resist
      // changes to the normal until scale and translation have settled.
      const damping=recover?(s===4?40000:6000):250
      for(let j=0;j<6;j++)rows[j][j]+=j===3||j===4?damping:10
      if(!solve(rows))return false
      const [dx,dy,dz,rx,ry,rz]=rows.map(row=>row[6])
      if(Math.hypot(rx,ry,rz)>.19||Math.hypot(dx,dy)>.11||Math.abs(dz)>C[2]*.12)return false
      C[0]+=.8*dx;C[1]+=.8*dy;C[2]+=.8*dz
      for(const axis of R)turn(axis,.8*rx,.8*ry,.8*rz)
    }
  }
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
  let calibrated=false,divisor=0
  const ink=printTracker(controller.tracker.trackingDataList[0][0],ratio,grey)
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
  function refine(prior,source=src,rotated=false,verify=false,recover=false) {
    estimate=0
    refine.verified=refine.strong=refine.matches=false
    const R=[0,1,2].map(i=>prior.map(row=>row[i]))
    const C=prior.map(row=>row[3]/width+.5*(row[0]+row[1]*ratio))
    const correction=refine.focal/lens
    C[2]*=correction
    if(!Number.isFinite(C[2])||C[2]<1.25||C[2]>24)return null
    // Fix the sampling grid to camera pixels, not to the previous estimate.
    // Otherwise even a stationary page can oscillate at subpixel boundaries.
    const span=refine.focal/C[2]
    // Hysteresis prevents alternating between two pixel grids whenever
    // the projected width is close to a sampling boundary.
    const units=span/168
    const d=(!divisor || units>divisor+.5 || units<divisor-.64)?Math.max(1,Math.round(units)):divisor
    const scale=1/d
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
    function edges(){
      hits.length=0
      let clipped=-1
      for(let side=0;side<4;side++){
        const end=(side+1)%4
        const [ax,ay]=outline[side],[bx,by]=outline[end]
        const len=Math.hypot(bx-ax,by-ay)
        // The short side compresses into a narrow strip near grazing angles.
        // Keep enough image evidence for every edge and the same inlier tests.
        if(!(len>18))return false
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
          if(!calibrated || clipped!==-1 || inFrame((ax+bx)*.5,(ay+by)*.5))return false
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
              votes.reduce((a,b)=>a+b,0)<samples*(clipped<0?2.74:2.16))return false
          break
        }
        for(let i=0;i<6;i++)normal[i][i]+=i===3||i===4?280:5
        if(!solve(normal))return false
        const [dx,dy,dz,rx,ry,rz]=normal.map(row=>row[6])
        if(Math.hypot(rx,ry,rz)>.29||Math.hypot(dx,dy)>.23||Math.abs(dz)>C[2]*.2)return false
        C[0]+=dx;C[1]+=dy;C[2]+=dz
        for(const axis of R)turn(axis,rx,ry,rz)
      }
      refine.matches=samePrint(project,inFrame)
      if(clipped>=0 && !refine.matches)return false
      refine.strong=clipped<0
      if(refine.strong && refine.matches)estimate=measureLens(hits,corners.map(project),cx,cy,ratio)/scale
      return true
    }
    if(!edges() || (recover && !refine.matches)){
      // A failed edge solve may already have taken partial steps. Restart
      // from the last accepted pose in exactly the same sampling window.
      for(let i=0;i<3;i++){
        for(let j=0;j<3;j++)R[i][j]=prior[j][i]
        C[i]=prior[i][3]/width+.5*(prior[i][0]+prior[i][1]*ratio)
      }
      C[2]*=correction
      refine.strong=false
      const support=ink(C,R,cx,cy,f,span*scale,false,recover)
      if(!(support>.64))return null
      refine.verified=refine.matches=true
      // A short baseline makes a near-frontal normal ambiguous even
      // when every letter matches. Keep the conservative tilt filter.
      refine.strong=support>.76 && span>160
    }else if(verify){
      // After an interruption the sparse tracker sometimes gets most of
      // its points in just the title. Check the whole printed template at
      // the fitted position before discarding an otherwise valid match.
      refine.verified=ink(C,R,cx,cy,f,span*scale,true)>.68
    }
    divisor=d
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
  refine.reset=()=>{calibrated=false;divisor=0}
  return refine
}
