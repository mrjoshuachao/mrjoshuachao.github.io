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
  const sample=v(),centre=v(),aim=v(),last=v(),probe=v(),delta=v(),velocity=v()
  const rotation=q(),target=q(),shown=q(),previous=q(),check=q()
  const scratch=v()
  let valid=false,time=0,pending=0,fast=0

  function observe(matrix,now){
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
      centre.copy(sample);aim.copy(sample);last.copy(sample)
      shown.copy(rotation);target.copy(rotation);previous.copy(rotation)
      velocity.set(0,0,0);pending=fast=0
      time=now
      valid=true
      return true
    }
    const dt=Math.max(.005,Math.min(.12,now-time))
    const jump=Math.hypot(sample.x-last.x,sample.y-last.y)*depth
    // A single ambiguous planar match must never teleport or flip the ring.
    // Require corroboration before following a genuinely large camera move.
    if(jump>.23||Math.abs(sample.z-last.z)>.11||rotation.angleTo(previous)>.21){
      if(!pending||sample.distanceTo(probe)*depth>.32||check.angleTo(rotation)>.17)pending=0
      probe.copy(sample);check.copy(rotation)
      if(++pending<3)return false
      velocity.set(0,0,0)
    }
    pending=0
    const move=Math.hypot(sample.x-aim.x,sample.y-aim.y)*depth
    fast=Math.max(ease((move-.003)/.027),fast*Math.exp(-dt/.075))
    const zoom=ease((Math.abs(sample.z-aim.z)-.003)/.033)
    const tilt=ease((rotation.angleTo(target)-.022)/.115)
    const panGain=weight(dt,.064-.054*fast)
    delta.subVectors(sample,last).divideScalar(dt)
    delta.z=0
    delta.clampLength(0,1.9/depth)
    velocity.lerp(delta,weight(dt,.054))
    aim.x+=(sample.x-aim.x)*panGain
    aim.y+=(sample.y-aim.y)*panGain
    aim.z+=(sample.z-aim.z)*weight(dt,.085-.067*zoom)
    target.slerp(rotation,weight(dt,.155-.124*tilt))
    last.copy(sample);previous.copy(rotation)
    time=now
    return true
  }
  function draw(out,now,dt){
    if(!valid)return
    // Interpolate at display refresh rate. Lead only a short, observed pan,
    // and stop extrapolating if there is no new camera sample.
    const age=Math.max(0,now-time)
    const lead=fast*Math.min(.047,age+.023)*clamp(1-age/.105)
    scratch.copy(aim).addScaledVector(velocity,lead)
    const k=weight(dt,.032-.018*fast)
    centre.x+=(scratch.x-centre.x)*k
    centre.y+=(scratch.y-centre.y)*k
    centre.z+=(scratch.z-centre.z)*weight(dt,.028)
    shown.slerp(target,weight(dt,.032))
    const distance=width*Math.exp(centre.z)
    out.compose(scratch.set(centre.x*distance,centre.y*distance,-distance),shown,scale)
  }
  return {observe,draw,clear(){valid=false}}
}
