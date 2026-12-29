// Refine an identified A6 cover using its long, straight edges. MindAR
// matches the printed text. Its small template patches alone give a noisy
// tilt, magnified by the distance between the virtual ring and the paper.
// Coordinates here are camera pixels (Y down), prior to the WebGL transform.
const N=384, half=N/2, samples=23

// Normal equations for a six-parameter rigid pose or an eight-parameter
// image homography. Reject singular steps instead of extrapolating a tilt.
function solve(rows) {
  const n=rows.length
  for(let j=0;j<n;j++){
    let best=j
    for(let k=j+1;k<n;k++)if(Math.abs(rows[k][j])>Math.abs(rows[best][j]))best=k
    const pivot=rows[best]
    if(Math.abs(pivot[j])<1e-8)return false
    rows[best]=rows[j];rows[j]=pivot
    const scale=pivot[j]
    for(let k=j;k<=n;k++)pivot[k]/=scale
    for(let k=0;k<n;k++)if(k!==j){
      const row=rows[k],w=row[j]
      for(let i=j;i<=n;i++)row[i]-=pivot[i]*w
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

// Estimate each edge from *observed* transitions, before assuming a camera
// focal length. Work in the tangent/normal basis of the predicted side.
// A spaced-pair consensus rejects fingers, text and the edge of a display.
function edgeLine(points,a,b,cx,cy) {
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
  if(points.length<13||len<27)return null
  const u=dx/len,v=dy/len
  for(const p of points){
    p.s=(p.x-a[0])*u+(p.y-a[1])*v
    p.t=(p.y-a[1])*u-(p.x-a[0])*v
  }
  let slope=0,base=0,best=0
  for(let j=0;j<points.length-6;j+=3){
    const l=points[j]
    for(let k=points.length-1;k>j+5;k-=3){
      const r=points[k],m=(r.t-l.t)/(r.s-l.s),q=l.t-l.s*m
      if(Math.abs(m)>.45)continue
      let votes=0
      for(const p of points)votes+=Math.max(0,1-Math.abs(p.t-p.s*m-q)*.65)
      if(votes>best){slope=m;base=q;best=votes}
    }
  }
  if(best<10)return null
  for(let pass=0;pass<2;pass++){
    let n=0,s=0,t=0,ss=0,st=0
    for(const p of points){
      if(Math.abs(p.t-slope*p.s-base)>(pass?.77:1.45))continue
      n++;s+=p.s;t+=p.t;ss+=p.s*p.s;st+=p.s*p.t
    }
    const scatter=ss-s*s/n
    if(n<13||scatter<n*len*len*.023)return null
    slope=(st-s*t/n)/scatter
    base=(t-slope*s)/n
  }
  const nx=-v-u*slope,ny=u-v*slope
  return [nx,ny,nx*(a[0]-cx)+ny*(a[1]-cy)+base]
}

// Return a homography from physical page coordinates (one width per unit)
// to pixels relative to the principal point. Its denominator is 1 at the
// book centre. A perspective quadrilateral need not have right image angles.
function fromOutline(lines,ratio) {
  if(lines.some(l=>!l))return null
  const corners=[]
  for(let i=0;i<4;i++){
    const [a,b,c]=lines[i],[d,e,f]=lines[(i+3)%4],k=a*e-b*d
    if(!(k<-.20))return null
    corners.push([(c*e-f*b)/k,(a*f-d*c)/k])
  }
  const [[x,y],[u,v],[r,s],[p,q]]=corners
  const a=u-r,b=p-r,c=v-s,d=q-s,det=a*d-b*c
  if(Math.abs(det)<1)return null
  const ex=x-u+r-p,ey=y-v+s-q
  const g=(ex*d-ey*b)/det,h=(a*ey-c*ex)/det
  const ax=u*(1+g)-x,ay=v*(1+g)-y
  const bx=p*(1+h)-x,by=q*(1+h)-y
  const z=1+.5*(g+h)
  return [ax,ay,bx/ratio,by/ratio,x+.5*(ax+bx),y+.5*(ay+by),g,h/ratio].map(n=>n/z)
}

function fitLens(H,nominal){
  if(!H)return 0
  const [a,b,c,d,,,g,h]=H
  // Orthogonality and equal physical scale of the two page axes give
  // independent constraints on the same squared focal length.
  const l=a*a+b*b-c*c-d*d,k=2*(a*c+b*d)
  const m=g*g-h*h,n=2*g*h
  const f2=-(l*m+k*n)/(m*m+n*n)
  const f=Math.sqrt(f2)
  if(!(f>.56*nominal && f<1.70*nominal))return 0
  const norm=a*a+b*b+f2*g*g
  const tilt=f2*(g*g+h*h)/norm
  // A face-on view carries no focal information. Near grazing incidence
  // reject ill-conditioned intersections, but still use a calibrated lens.
  if(tilt<.065||tilt>.96||Math.hypot(l+m*f2,k+n*f2)>.028*norm)return 0
  return f
}

// Recover a right-handed Euclidean frame, correcting both plane axes
// symmetrically. This also resolves a mirrored tilt from a weak initial fit.
function seedPose(H,f,C,R){
  const [a,b,c,d,x,y,g,h]=H
  const u=[a,b,g*f],v=[c,d,h*f]
  const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2]
  const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]]
  const length=p=>Math.sqrt(dot(p,p))
  const normalize=p=>{const n=length(p);return p.map(e=>e/n)}
  const z=normalize(cross(u,v)),w=cross(v,z)
  const main=u.map((t,i)=>t+w[i])
  const unit=length(main)*.5,first=normalize(main)
  const centre=[x/unit,y/unit,f/unit]
  if(!(centre[2]>1.16 && centre[2]<27 && dot(z,centre)>.12 && dot(z,R[2])>.50))return false
  for(let i=0;i<3;i++)C[i]=centre[i]
  R[0]=first;R[1]=cross(z,first);R[2]=z
  return true
}

// Track the actual book typography when a white cover has little contrast
// against the desk, or a display bezel is a stronger edge than the page.
// The grayscale reference comes from the same .mind file as acquisition.
function printTracker(ref,ratio,grey){
  const {width:w,height:h,data}=ref
  const warp=Array.from({length:8},()=>new Float64Array(9))
  const derivatives=new Float64Array(8)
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
      const v=(y+.5)/(w*ratio)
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
  const detailed=pattern(4,1)
  const sparse=coarse.filter((_,i)=>i%5===0)
  function light(src,n,x,y){
    const i=x|0,j=y|0,t=j*n+i,u=x-i,v=y-j
    return (src[t]*(1-u)+src[t+1]*u)*(1-v)+(src[t+n]*(1-u)+src[t+n+1]*u)*v
  }
  return function track(C,R,cx,cy,f,span,verifyOnly=false,recover=false,measure=null){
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
    // When the white page blends into the desk, measure the lens using
    // the typography. Fit the type with eight free projective parameters,
    // including two perspective terms that the six-axis pose cannot supply.
    function printLens(){
      const k=f/C[2]
      const H=[k*R[0][0],k*R[0][1],k*R[1][0],k*R[1][1],k*C[0],k*C[1],R[0][2]/C[2],R[1][2]/C[2]]
      let peak=.65,solution=null
      for(let pass=0;pass<7;pass++){
        const full=pass>=3 && span>120
        const points=full?detailed:fine,n=full?N:N/2,src=full?grey:half,step=full?1:2
        if(pass===3 && full)peak=.56
        for(const p of points){
          const d=1/(1+H[6]*p.x+H[7]*p.y)
          p.px=(cx+.5+(H[0]*p.x+H[2]*p.y+H[4])*d)/step-.5
          p.py=(cy+.5+(H[1]*p.x+H[3]*p.y+H[5])*d)/step-.5
          p.a=d
        }
        const scoreHere=score(points,src,n,0,0)
        if(scoreHere<peak-.018)return solution
        if(pass>0 && scoreHere>peak){
          peak=scoreHere
          solution=H.slice()
        }
        if(pass===6)break
        for(const row of warp)row.fill(0)
        for(const p of points){
          if(p.live<8)continue
          const {x,y,px:u,py:v}=p
          const err=(p.live-bias-gain*p.ref)/40
          const gx=(light(src,n,u+1,v)-light(src,n,u-1,v))*p.a/(80*step)
          const gy=(light(src,n,u,v+1)-light(src,n,u,v-1))*p.a/(80*step)
          const z=-(gx*(step*(u+.5)-.5-cx)+gy*(step*(v+.5)-.5-cy))
          const D=derivatives
          D[0]=x*gx;D[1]=x*gy;D[2]=y*gx;D[3]=y*gy
          D[4]=gx;D[5]=gy;D[6]=x*z;D[7]=y*z
          const wt=1/(1+err*err*.36)
          for(let j=0;j<8;j++){
            const m=warp[j],w=wt*D[j]
            for(let i=j;i<8;i++)m[i]+=w*D[i]
            m[8]-=w*err
          }
        }
        for(let j=0;j<8;j++){
          for(let i=0;i<j;i++)warp[j][i]=warp[i][j]
          warp[j][j]+=j<6?.004:40
        }
        if(!solve(warp))return solution
        for(let i=0;i<8;i++)H[i]+=.74*warp[i][8]
      }
      return solution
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
      if(pass===coarsePasses+4){
        if(measure && match>.65 && span>106 && Math.abs(R[2][2])<.988)measure(printLens())
        return match
      }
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
  let inkFrame=0,accepted=0
  let estimate=0,proposed=lens,learned=false
  // Only observations accepted by recognition are committed. Use a median
  // across reliable views and ignore noisy or nearly frontal measurements.
  // Re-solve the pose with the proposed focal length on this very frame.
  function propose(value){
    if(!(value>0))return refine.focal
    estimate=value
    const sorted=[...lenses,value].sort((a,b)=>a-b)
    const n=sorted.length
    if(n<2)return refine.focal
    const mid=(sorted[(n-1)>>1]+sorted[n>>1])*.5
    if(sorted[Math.floor(.75*n)]-sorted[Math.floor(.25*n)]>mid*.083)return refine.focal
    // While acquiring, converge before the first visible pose. If the first
    // useful tilt comes later, ease into it rather than popping in depth.
    if(!learned && accepted<4)return mid
    const error=mid-refine.focal
    if(Math.abs(error)<mid*.003)return refine.focal
    return refine.focal+Math.max(-.021*lens,Math.min(.021*lens,error*.30))
  }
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
    proposed=refine.focal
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
    let f=refine.focal*scale
    const cx=half-.5+(src.width*.5-ox)*scale,cy=half-.5+(src.height*.5-oy)*scale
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
      const lines=[]
      for(let side=0;side<4;side++){
        const end=(side+1)%4
        const [ax,ay]=outline[side],[bx,by]=outline[end]
        const len=Math.hypot(bx-ax,by-ay)
        // The short side compresses into a narrow strip near grazing angles.
        // Keep enough image evidence for every edge and the same inlier tests.
        if(!(len>18))return false
        const nx=(by-ay)/len,ny=(ax-bx)/len
        const start=hits.length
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
        lines.push(edgeLine(hits.slice(start),outline[side],outline[end],cx,cy))
        if(count<samples*.55){
          // Continue across one clipped border only with three strong edges
          // and an independent match of the remaining printed text.
          if(!calibrated || clipped!==-1 || inFrame((ax+bx)*.5,(ay+by)*.5))return false
          clipped=side
        }
      }
      const H=fromOutline(lines,ratio)
      const measured=fitLens(H,lens*scale)
      if(measured){
        proposed=propose(measured/scale)
        C[2]*=proposed/refine.focal
        f=proposed*scale
        seedPose(H,f,C,R)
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
          // The location along a projected segment is not its physical
          // fraction. Interpolate inverse depth before differentiating.
          const q=((x-ax)*(-ny)+(y-ay)*nx)/len
          const za=C[2]+R[0][2]*corners[side][0]+R[1][2]*corners[side][1]
          const zb=C[2]+R[0][2]*corners[end][0]+R[1][2]*corners[end][1]
          const t=q*za/((1-q)*zb+q*za)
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
      return true
    }
    const contour=edges()
    // Check the absolute title and subtitle placement, not just the white
    // outline. A desk edge or wide printer margins can look rectangular.
    if(contour && (verify || !refine.matches)){
      refine.verified=ink(C,R,cx,cy,f,span*scale,true)>.68
    }
    if(!contour || (recover && !refine.matches) ||
        (!refine.verified && !refine.matches && Math.abs(R[2][2])>.45 && span*scale>105)){
      // A failed edge solve may already have taken partial steps. Restart
      // from the last accepted pose in exactly the same sampling window.
      for(let i=0;i<3;i++){
        for(let j=0;j<3;j++)R[i][j]=prior[j][i]
        C[i]=prior[i][3]/width+.5*(prior[i][0]+prior[i][1]*ratio)
      }
      C[2]*=correction
      refine.strong=false
      proposed=refine.focal
      f=refine.focal*scale
      // Keep this independent pass off the hot path once calibrated.
      // Do not calibrate from a rejected contour. A matching title can
      // still provide independent support on the very same video frame.
      estimate=0
      let Hprint
      const sampleLens=!recover && (++inkFrame<=3 || inkFrame%(learned?8:2)===0)
      const support=ink(C,R,cx,cy,f,span*scale,false,recover,sampleLens?H=>{
        const measured=fitLens(H,lens*scale)
        if(measured){estimate=measured/scale;Hprint=H}
      }:null)
      if(estimate && support>.65){
        proposed=propose(estimate)
        C[2]*=proposed/refine.focal
        if(Math.abs(proposed/refine.focal-1)>.035)seedPose(Hprint,proposed*scale,C,R)
      }
      if(!(support>.64))return null
      refine.verified=refine.matches=true
      // A short baseline makes a near-frontal normal ambiguous even
      // when every letter matches. Keep the conservative tilt filter.
      refine.strong=support>.76 && span>160
    }
    divisor=d
    // MindAR's templates retain their original intrinsics. Keep the
    // transported depth in that basis until exporting the display pose.
    C[2]*=lens/proposed
    return C.map((v,i)=>[R[0][i],R[1][i],R[2][i],width*(v-.5*(R[0][i]+ratio*R[1][i]))])
  }
  refine.focal=lens
  refine.calibrate=()=>{
    accepted++
    if(!estimate)return
    if(proposed!==refine.focal && Math.abs(proposed/estimate-1)<.045)learned=true
    refine.focal=proposed
    lenses.push(estimate)
    if(lenses.length>13)lenses.shift()
  }
  refine.reset=()=>{
    calibrated=false
    divisor=inkFrame=0
    if(!learned){accepted=0;lenses.length=0}
  }
  return refine
}
