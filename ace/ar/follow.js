import {Matrix4,Quaternion,Vector3} from './vendor/three.module.min.js'

// Units: centre in cover widths, time in seconds. A noisy plane normal
// moves an object 10 cm above the page much more than the page itself.
// Separate pan, depth and tilt rather than averaging the 16 matrix entries.
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const weight=(dt,seconds)=>1-Math.exp(-dt/seconds)

export function createFollower(width,height){
  const offset=new Matrix4().makeScale(width,width,width).setPosition(width*.5,height*.5,0)
  const measured=new Matrix4(),scale=new Vector3(width,width,width)
  const v=()=>new Vector3(),q=()=>new Quaternion()
  const sample=v(),centre=v(),last=v(),probe=v(),delta=v(),velocity=v()
  const rotation=q(),target=q(),shown=q(),previous=q(),check=q()
  const scratch=v(),step=q(),spin=q(),identity=q(),leadTurn=q()
  let valid=false,time=0,pending=0,fast=0,turning=0,zoom=0,period=1/60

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
      velocity.set(0,0,0);spin.identity();pending=fast=turning=zoom=0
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
    const travel=Math.hypot(sample.x-centre.x,sample.y-centre.y)*depth
    const depthChange=Math.abs(sample.z-centre.z)
    const tilt=rotation.angleTo(target)
    const memory=Math.exp(-dt/.055)
    fast=Math.max(ease((travel-.001)/.0045),fast*memory)
    zoom=Math.max(ease((depthChange-.0014)/.008),zoom*memory)
    turning=Math.max(ease((tilt-(precise?.003:.011))/(precise?.012:.045)),turning*memory)
    // One adaptive pose filter. A moving cover drives the next draw directly.
    // Keep the stronger noise rejection only within the stationary band.
    const gain=(quiet,motion)=>weight(dt,quiet*(1-motion)+(precise?.003:.010)*motion)
    const xy=gain(.065,fast)
    centre.x+=(sample.x-centre.x)*xy
    centre.y+=(sample.y-centre.y)*xy
    centre.z+=(sample.z-centre.z)*gain(.08,zoom)
    target.slerp(rotation,gain(precise?.085:.145,turning))

    if(cut||dt>.09){
      velocity.set(0,0,0)
      spin.identity()
    }else{
      delta.subVectors(sample,last).divideScalar(dt)
      delta.z=Math.max(-.86,Math.min(.86,delta.z))
      const limit=Math.max(1,Math.hypot(delta.x,delta.y)*depth/3)
      delta.x/=limit;delta.y/=limit
      // Stop or reverse promptly, without carrying the preceding motion.
      velocity.lerp(delta,delta.dot(velocity)<=0?1:weight(dt,.014))
      step.copy(previous).invert().multiply(rotation).normalize()
      // Store an angular increment for a fixed 10 ms, independent of
      // variable camera cadence. Keep quaternion interpolation on SO(3).
      step.slerp(identity,1-Math.min(.01/dt,.032/Math.max(1e-7,turn)))
      spin.slerp(step,weight(dt,.013))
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
    const lead=Math.min(age,.036,period*1.5)*clamp((.088-age)/.046)
    const distance=width*Math.exp(centre.z+velocity.z*lead*zoom)
    scratch.set((centre.x+velocity.x*lead*fast)*distance,
                (centre.y+velocity.y*lead*fast)*distance,-distance)
    leadTurn.copy(identity).slerp(spin,lead*100*turning)
    shown.copy(target).multiply(leadTurn).normalize()
    out.compose(scratch,shown,scale)
  }
  return {observe,draw,clear(){valid=false}}
}
