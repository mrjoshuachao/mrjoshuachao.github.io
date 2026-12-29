import {ringLift} from './pose.js?v=3d34745437d8611f'

// The ring's local Z axis is the book's upward normal. The sheet of paper
// and the surrounding table share a plane. Distances use units of 105 mm.
const gravity=9.81/.105
const floor=-ringLift
const drag=1.9
export function launch(p,x,y,z,vx,vy,vz,brightness,random=Math.random){
  p.x=p.tailX=x
  p.y=p.tailY=y
  p.z=p.tailZ=z
  p.vx=vx;p.vy=vy;p.vz=vz
  p.life=0
  p.alpha=brightness
  p.limit=1+Number(random()<.73)+Number(random()<.42)
  p.bounces=0
  p.rest=-1
  p.contact=0
  p.elasticity=.52+random()*.13
  p.active=true
}

// Hit times are solved within each frame. A short hop can start and finish
// in one frame without passing through the floor or losing a collision.
export function advance(p,dt){
  if(!p.active)return
  p.life+=dt
  let remaining=dt
  while(remaining>0 && p.rest<0){
    const impactSpeed=Math.sqrt(p.vz*p.vz+2*gravity*Math.max(0,p.z-floor))
    const hit=Math.max(0,(p.vz+impactSpeed)/gravity)
    const t=Math.min(remaining,hit)
    const attenuation=Math.exp(-drag*t)
    const k=(1-attenuation)/drag
    const x=p.x,y=p.y,z=p.z
    p.x+=p.vx*k
    p.y+=p.vy*k
    p.z=Math.max(floor,z+p.vz*t-gravity*t*t*.5)
    p.vx*=attenuation;p.vy*=attenuation
    p.vz-=gravity*t
    const f=Math.min(1,.006/Math.max(.00001,t))
    p.tailX=p.x+(x-p.x)*f
    p.tailY=p.y+(y-p.y)*f
    p.tailZ=p.z+(z-p.z)*f
    remaining-=t
    p.contact=Math.max(0,p.contact-t)
    if(t<hit)break
    p.z=floor
    p.hitX=p.x;p.hitY=p.y
    p.contact=.062
    p.paper=Math.abs(p.x)<=.5 && Math.abs(p.y)<=74/105
    if(p.bounces===p.limit){
      p.rest=0
      p.vz=0
      p.tailX=p.x;p.tailY=p.y;p.tailZ=p.z
      break
    }
    p.bounces++
    p.vz=impactSpeed*p.elasticity*(p.paper?.91:1)
    p.vx*=p.paper?.66:.79
    p.vy*=p.paper?.66:.79
  }
  if(p.rest>=0){
    p.rest+=remaining
    p.contact=Math.max(0,p.contact-remaining)
    if(p.rest>=.12)p.active=false
  }
  p.power=p.active?p.alpha*Math.pow(.78,p.bounces)*Math.exp(-.49*p.life)*
    (p.rest<0?1:1-p.rest/.12):0
}
