import {ringLift} from './pose.js?v=3d34745437d8611f'

// The ring's local Z axis is the book's upward normal. The sheet of paper
// and the surrounding table share a plane. Distances use units of 105 mm.
const gravity=9.81/.105
const floor=-ringLift
const drag=1.9
export const flashTime=.048

// Drawing without replacement keeps the 1/2 : 1/3 : 1/4 relative weights
// exact even in short bursts. Each entry is the lower end of its range.
export function createBouncePlan() {
  const groups=[1,1,1,1,1,1,2,2,2,2,3,3,3]
  let left=0
  return (random=Math.random)=>{
    if(!left)left=groups.length
    const i=Math.floor(random()*left)
    const first=groups[i]
    groups[i]=groups[--left]
    groups[left]=first
    return first
  }
}

const defaultPlan=createBouncePlan()
export function launch(p,x,y,z,vx,vy,vz,brightness,random=Math.random,plan=defaultPlan,exposure=.006){
  p.x=p.tailX=x
  p.y=p.tailY=y
  p.z=p.tailZ=z
  p.vx=vx;p.vy=vy;p.vz=vz
  p.life=p.flight=0
  p.exposure=exposure
  p.alpha=brightness
  p.group=plan(random)
  p.limit=p.group+Number(random()<.5)
  p.bounces=0
  p.rest=-1
  p.contact=0
  // Keep the last hop of a long series visible, even on softer paper.
  p.elasticity=.53+.042*(p.limit-1)+random()*.064
  p.active=true
}

// Hit times are solved within each frame. A short hop can start and finish
// in one frame without passing through the floor or losing a collision.
export function advance(p,dt,onImpact){
  if(!p.active)return
  p.life+=dt
  let remaining=dt
  while(remaining>0 && p.rest<0){
    const impactSpeed=Math.sqrt(p.vz*p.vz+2*gravity*Math.max(0,p.z-floor))
    const hit=Math.max(0,(p.vz+impactSpeed)/gravity)
    const t=Math.min(remaining,hit)
    const attenuation=Math.exp(-drag*t)
    const k=(1-attenuation)/drag
    p.x+=p.vx*k
    p.y+=p.vy*k
    p.z=Math.max(floor,p.z+p.vz*t-gravity*t*t*.5)
    p.vx*=attenuation;p.vy*=attenuation
    p.vz-=gravity*t
    p.flight+=t
    remaining-=t
    p.contact=Math.max(0,p.contact-t)
    if(t<hit)break
    p.z=floor
    p.hitX=p.x;p.hitY=p.y
    p.contact=flashTime
    p.flight=0
    p.paper=Math.abs(p.x)<=.5 && Math.abs(p.y)<=74/105
    // Fire once per actual contact (including the last landing), never
    // once per frame of the longer visual flash.
    onImpact?.(p,impactSpeed,remaining)
    if(p.bounces===p.limit){
      p.rest=0
      p.vz=0
      break
    }
    p.bounces++
    p.vz=impactSpeed*p.elasticity*(p.paper?.955:1)
    p.vx*=p.paper?.66:.79
    p.vy*=p.paper?.66:.79
  }
  if(p.rest>=0){
    p.rest+=remaining
    p.contact=Math.max(0,p.contact-remaining)
    if(p.rest>=.12)p.active=false
  }
  // Rewind the analytic arc for a shutter-length trail, independent of
  // frame rate. Never cut across a collision or draw below the surface.
  const lag=Math.min(p.flight,p.exposure,.12/Math.max(1,Math.abs(p.vz)))
  const glide=Math.expm1(drag*lag)/drag
  p.tailX=p.x-p.vx*glide
  p.tailY=p.y-p.vy*glide
  p.tailZ=Math.max(floor,p.z-p.vz*lag-gravity*lag*lag*.5)
  p.power=p.active?p.alpha*Math.pow(.82,p.bounces)*Math.exp(-.58*p.life)*
    (p.rest<0?1:1-p.rest/.12):0
}
