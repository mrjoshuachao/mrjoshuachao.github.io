import {Matrix4,Quaternion,Vector3} from './vendor/three.module.min.js?v=3e690ac7d180b0aa'

// Units: centre in cover widths, time in seconds. A noisy plane normal
// moves an object 10 cm above the page much more than the page itself.
// Separate pan, depth and tilt rather than averaging the 16 matrix entries.
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const weight=(dt,seconds)=>1-Math.exp(-dt/seconds)

// Use the magnitude AND consistency of the motion. A single noisy reading
// (particularly a plane normal estimated from small text) is not velocity.
function channel(){
  let px=0,py=0,ux=0,uy=0,path=0
  return {
    lead:0,
    clear(){px=py=ux=uy=path=this.lead=0},
    update(x,y,dx,dy,dt,noise,precise,quiet=.14){
      const length=Math.hypot(x,y),past=Math.hypot(px,py)
      const direction=(x*px+y*py)/Math.max(1e-9,past*length)
      // A new position that persists is useful even if the subject has
      // just stopped. Only project it if the *raw* movement also agrees.
      const agreement=ease((direction-.18)/.75)*ease(past/noise)
      const travel=(dx*x+dy*y)/Math.max(1e-9,length)
      const movement=ease((length/noise-.55)/1.85)
      const single=precise?.27:.12
      // A sequence of small but aligned changes can also be a deliberate
      // slow pan/tilt. Compare displacement with total path over ~75 ms.
      const decay=Math.exp(-dt/.075)
      ux=ux*decay+dx;uy=uy*decay+dy
      path=path*decay+Math.hypot(dx,dy)
      const net=Math.hypot(ux,uy)
      const straight=ease((net/Math.max(1e-9,path)-.56)/.39)
      const trend=straight*ease((net/noise-.4)/1.15)*
        ease((direction-.28)/.65)*ease(past/(.5*noise))*ease(travel/(.25*noise))
      const strength=Math.max(trend,movement*(single+(1-single)*agreement))
      // Limit overshoot coming out of a slow solve, or on braking. The
      // correction to the filter can exceed the motion of the actual book.
      this.lead=Math.max(trend,strength*agreement*ease(travel/noise))*
        clamp(1.6*travel/Math.max(1e-9,length))
      px=x;py=y
      return weight(Math.min(dt,.055),(quiet+(precise?0:.034))*(1-strength)**2+.012)
    }
  }
}

export function createFollower(width,height){
  const offset=new Matrix4().makeScale(width,width,width).setPosition(width*.5,height*.5,0)
  const measured=new Matrix4(),scale=new Vector3(width,width,width)
  const v=()=>new Vector3(),q=()=>new Quaternion()
  const sample=v(),centre=v(),last=v(),probe=v(),delta=v(),velocity=v()
  const rotation=q(),target=q(),shown=q(),previous=q(),check=q()
  const scratch=v(),step=q(),increment=q(),spin=v(),leadTurn=q()
  const display=v(),predicted=v(),orientation=q(),raw=q()
  let painting=false,lensScale=1
  const pan=channel(),depthAxis=channel(),tilt=channel(),roll=channel()
  let valid=false,time=0,pending=0,period=1/60,good=false
  function brake(){
    velocity.set(0,0,0);spin.set(0,0,0)
    pan.clear();depthAxis.clear();tilt.clear();roll.clear()
  }

  function observe(matrix,now,precise=false,focalRatio=1){
    if(!matrix||matrix.length!==16||!matrix.every(Number.isFinite))return false
    measured.fromArray(matrix).multiply(offset)
    measured.decompose(sample,rotation,scratch)
    sample.divideScalar(width)
    rotation.normalize()
    const depth=-sample.z
    if(depth<1.16||depth>50||Math.abs(sample.x)>depth*1.8||Math.abs(sample.y)>depth*1.8||
      scratch.x<.85*width||scratch.y<.85*width||scratch.z<.85*width)return false
    if(scratch.set(0,0,1).applyQuaternion(rotation).dot(sample)>-.15)return false
    // Filter in a common image basis. When the lens estimate changes,
    // the book should not seem to pan or pull away from the camera.
    if(!(focalRatio>0 && Number.isFinite(focalRatio)))return false
    const z=depth/focalRatio
    sample.set(sample.x/z,sample.y/z,Math.log(z))
    if(!valid||now-time>.58){
      lensScale=focalRatio
      centre.copy(sample);last.copy(sample)
      target.copy(rotation);previous.copy(rotation)
      brake();pending=0;good=precise;painting=false;period=1/60
      time=now
      valid=true
      return true
    }
    if(now<=time)return false
    const dt=Math.max(.004,Math.min(.15,now-time))
    const jump=Math.hypot(sample.x-last.x,sample.y-last.y)*z
    const turn=rotation.angleTo(previous)
    const cut=jump>Math.max(.14,dt*3.6) || Math.abs(sample.z-last.z)>Math.max(.075,dt*1.5) ||
      turn>Math.max(.105,dt*2.35)
    // An implausible pose still needs independent confirmation. A consistent
    // four-edge measurement recovers sooner than a noisy template match.
    if(cut){
      if(pending && (sample.distanceTo(probe)*z>.42||check.angleTo(rotation)>.25))pending=0
      probe.copy(sample);check.copy(rotation)
      if(++pending<(precise?2:3))return false
    }
    lensScale=focalRatio
    pending=0
    const interrupted=cut || now-time>.145
    if(interrupted)brake()
    good=precise
    delta.subVectors(sample,centre)
    const xy=pan.update(delta.x*z,delta.y*z,
      (sample.x-last.x)*z,(sample.y-last.y)*z,dt,precise?.005:.009,precise,.077)
    const dz=depthAxis.update(delta.z,0,sample.z-last.z,0,dt,precise?.006:.013,precise)
    centre.x+=delta.x*xy
    centre.y+=delta.y*xy
    centre.z+=delta.z*dz

    // The local Z component is in-plane roll. Isolate it from the two
    // axes which swing the elevated ring through a much larger arc.
    step.copy(target).invert().multiply(rotation).normalize()
    const sign=step.w<0?-1:1
    raw.copy(previous).invert().multiply(rotation).normalize()
    const k=raw.w<0?-2:2
    const swing=tilt.update(2*sign*step.x,2*sign*step.y,k*raw.x,k*raw.y,dt,
      precise?.023:.056,precise,.17)
    const twist=roll.update(2*sign*step.z,0,k*raw.z,0,dt,precise?.006:.013,precise)
    increment.set(sign*step.x*swing,sign*step.y*swing,sign*step.z*twist,
      1-(1-Math.abs(step.w))*Math.max(swing,twist)).normalize()
    target.multiply(increment).normalize()

    if(!interrupted){
      // Estimate motion from the filtered increments, not the difference
      // between two raw normals. Never project an unverified reversal.
      delta.set(xy*delta.x/dt,xy*delta.y/dt,dz*delta.z/dt)
      delta.z=Math.max(-.8,Math.min(.8,delta.z))
      const limit=Math.max(1,Math.hypot(delta.x,delta.y)*z/2.8)
      delta.x/=limit;delta.y/=limit
      if(delta.x*velocity.x+delta.y*velocity.y<=0)pan.lead=0
      if(delta.z*velocity.z<=0)depthAxis.lead=0
      velocity.lerp(delta,weight(dt,.024))
      scratch.set(increment.x,increment.y,increment.z).multiplyScalar(2/dt).clampLength(0,2.7)
      if(scratch.x*spin.x+scratch.y*spin.y<=0)tilt.lead=0
      if(scratch.z*spin.z<=0)roll.lead=0
      spin.lerp(scratch,weight(dt,.023))
    }
    period+=.32*(Math.min(.09,dt)-period)
    last.copy(sample)
    previous.copy(rotation)
    time=now
    return true
  }
  // Observations arrive irregularly. Render a continuous pose on the display
  // clock, even between camera frames, without buffering another camera image.
  function draw(out,pictureTime,dt=1/60,renderTime=pictureTime){
    if(!valid)return
    const age=Math.max(0,Math.min(renderTime,pictureTime+.033)-time)
    const tau=.017+period*.39
    // Fade velocity towards zero across a missed observation. Hold that
    // endpoint when the camera stops rather than moving back to the sample.
    const horizon=Math.min(.094,period*1.55+.018)
    const beyond=Math.max(0,age-horizon)
    const lead=(Math.min(age,horizon)+.016*weight(beyond,.016)+tau*.62)*(good?1:.76)
    predicted.set(centre.x+velocity.x*lead*pan.lead,
                  centre.y+velocity.y*lead*pan.lead,
                  centre.z+velocity.z*lead*depthAxis.lead)
    leadTurn.set(spin.x*tilt.lead*lead*.5,spin.y*tilt.lead*lead*.5,
      spin.z*roll.lead*lead*.5,1).normalize()
    orientation.copy(target).multiply(leadTurn).normalize()
    const mix=painting?weight(Math.max(0,Math.min(dt,.042)),tau):1
    display.lerp(predicted,mix)
    shown.slerp(orientation,mix)
    painting=true
    const distance=width*Math.exp(display.z)
    scratch.set(display.x*distance,display.y*distance,-distance*lensScale)
    out.compose(scratch,shown,scale)
  }
  return {observe,draw,clear(){valid=false}}
}
