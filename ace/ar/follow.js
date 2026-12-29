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
  let px=0,py=0,speed=0
  return {
    lead:0,
    clear(){px=py=speed=this.lead=0},
    update(x,y,dt,noise,precise,quiet=.125){
      const length=Math.hypot(x,y),past=Math.hypot(px,py)
      const direction=(x*px+y*py)/Math.max(1e-9,past*length)
      const agreement=ease((direction-.25)/.65)*ease(past/noise)
      const movement=ease((length/noise-.65)/1.9)
      // Fast movements with reliable edges can start within one image.
      // Low-confidence measurements need a second consistent observation.
      const single=precise?.78:.21
      const strength=movement*(single+(1-single)*agreement)
      speed=Math.max(strength,speed*Math.exp(-dt/.032)*agreement)
      this.lead=speed*agreement
      px=x;py=y
      return weight(Math.min(dt,.05),(quiet+(precise?0:.045))*(1-speed)**2+.009)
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
  const pan=channel(),depthAxis=channel(),tilt=channel(),roll=channel()
  let valid=false,time=0,pending=0,period=1/60,good=false
  function brake(){
    velocity.set(0,0,0);spin.set(0,0,0)
    pan.clear();depthAxis.clear();tilt.clear();roll.clear()
  }

  function observe(matrix,now,precise=false){
    if(!matrix||matrix.length!==16||!matrix.every(Number.isFinite))return false
    measured.fromArray(matrix).multiply(offset)
    measured.decompose(sample,rotation,scratch)
    sample.divideScalar(width)
    rotation.normalize()
    const depth=-sample.z
    if(depth<1.16||depth>50||Math.abs(sample.x)>depth*1.8||Math.abs(sample.y)>depth*1.8||
      scratch.x<.85*width||scratch.y<.85*width||scratch.z<.85*width)return false
    if(scratch.set(0,0,1).applyQuaternion(rotation).dot(sample)>-.15)return false
    // Log depth is independent of viewing distance; X/Y are image rays.
    sample.set(sample.x/depth,sample.y/depth,Math.log(depth))
    if(!valid||now-time>.58){
      centre.copy(sample);last.copy(sample)
      target.copy(rotation);previous.copy(rotation)
      brake();pending=0;good=precise
      time=now
      valid=true
      return true
    }
    if(now<=time)return false
    const dt=Math.max(.004,Math.min(.15,now-time))
    const jump=Math.hypot(sample.x-last.x,sample.y-last.y)*depth
    const turn=rotation.angleTo(previous)
    const cut=jump>.23 || Math.abs(sample.z-last.z)>.11 || turn>.21
    // An implausible pose still needs independent confirmation. A consistent
    // four-edge measurement recovers sooner than a noisy template match.
    if(cut){
      if(pending && (sample.distanceTo(probe)*depth>.42||check.angleTo(rotation)>.25))pending=0
      probe.copy(sample);check.copy(rotation)
      if(++pending<(precise?2:3))return false
    }
    pending=0
    const interrupted=cut || dt>.095 || good!==precise
    if(interrupted)brake()
    good=precise
    delta.subVectors(sample,centre)
    const xy=pan.update(delta.x*depth,delta.y*depth,dt,precise?.0035:.007,precise,.086)
    const dz=depthAxis.update(delta.z,0,dt,precise?.004:.009,precise)
    centre.x+=delta.x*xy
    centre.y+=delta.y*xy
    centre.z+=delta.z*dz

    // The local Z component is in-plane roll. Isolate it from the two
    // axes which swing the elevated ring through a much larger arc.
    step.copy(target).invert().multiply(rotation).normalize()
    const sign=step.w<0?-1:1
    const swing=tilt.update(2*sign*step.x,2*sign*step.y,dt,precise?.008:.054,precise,.148)
    const twist=roll.update(2*sign*step.z,0,dt,precise?.0045:.012,precise)
    increment.set(sign*step.x*swing,sign*step.y*swing,sign*step.z*twist,
      1-(1-Math.abs(step.w))*Math.max(swing,twist)).normalize()
    target.multiply(increment).normalize()

    if(!interrupted){
      // Estimate motion from the filtered increments, not the difference
      // between two raw normals. Never project an unverified reversal.
      delta.set(xy*delta.x/dt,xy*delta.y/dt,dz*delta.z/dt)
      delta.z=Math.max(-.8,Math.min(.8,delta.z))
      const limit=Math.max(1,Math.hypot(delta.x,delta.y)*depth/2.8)
      delta.x/=limit;delta.y/=limit
      if(delta.x*velocity.x+delta.y*velocity.y<=0)pan.lead=0
      if(delta.z*velocity.z<=0)depthAxis.lead=0
      velocity.lerp(delta,weight(dt,.024))
      scratch.set(increment.x,increment.y,increment.z).multiplyScalar(2/dt).clampLength(0,2.7)
      if(scratch.x*spin.x+scratch.y*spin.y<=0)tilt.lead=0
      if(scratch.z*spin.z<=0)roll.lead=0
      spin.lerp(scratch,weight(dt,.023))
    }
    period=dt
    last.copy(sample)
    previous.copy(rotation)
    time=now
    return true
  }
  function draw(out,pictureTime){
    if(!valid)return
    // Predict only up to the latest camera image already on screen. Never
    // move past a stopped video or coast indefinitely after covering the lens.
    const age=Math.max(0,pictureTime-time)
    // Saturate and hold. Reducing a prediction just because a frame is
    // late used to move the ring backwards between two measurements.
    const lead=Math.min(age,good?.026:.012,period)
    const distance=width*Math.exp(centre.z+velocity.z*lead*depthAxis.lead)
    scratch.set((centre.x+velocity.x*lead*pan.lead)*distance,
                (centre.y+velocity.y*lead*pan.lead)*distance,-distance)
    leadTurn.set(spin.x*tilt.lead*lead*.5,spin.y*tilt.lead*lead*.5,
      spin.z*roll.lead*lead*.5,1).normalize()
    shown.copy(target).multiply(leadTurn).normalize()
    out.compose(scratch,shown,scale)
  }
  return {observe,draw,clear(){valid=false}}
}
