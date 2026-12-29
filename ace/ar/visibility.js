import {Quaternion,Vector3} from './vendor/three.module.min.js'
import {centreHeight} from './pose.js?v=flat1'

// The tube and separate letters fit in this sphere, in cover widths.
// For a sphere to stay inside a frustum plane its centre must remain at
// least one radius away from that plane, including at oblique angles.
const radius=.52
const bound=(x,limit)=>Math.sign(x)*Math.min(Math.abs(x),Math.max(0,limit))
const ease=t=>t*t*(3-2*t)

export function createVisibility(){
  const centre=new Vector3(),scale=new Vector3(),screen=new Vector3()
  const held=new Vector3(),heldRotation=new Quaternion()
  const rotation=new Quaternion(),correction=new Quaternion()
  const normal=new Vector3(),eye=new Vector3(),identity=new Quaternion()
  let ready=false,pinned=false,progress=1,light=1

  function draw(out,source,focal,width,height,dt,lost){
    const short=Math.min(width,height)
    const right=width*.5-Math.min(12,short*.024)
    const top=height*.5-Math.min(92,height*.18)
    const rx=radius*Math.hypot(1,right/focal),ry=radius*Math.hypot(1,top/focal)
    const maxZoom=Math.min(right/rx,top/ry)

    // Store the projected centre and scale, not the book origin. The 10 cm
    // lift can put the ring well outside the frame even with the book centred.
    if(!lost || !ready){
      source.decompose(centre,rotation,scale)
      centre.set(0,0,centreHeight).applyMatrix4(source).divideScalar(scale.x)
      const zoom=focal/Math.max(.01,-centre.z)
      const x=centre.x*zoom,y=centre.y*zoom
      const natural=Math.min(maxZoom,Math.max(short*.24,zoom))
      // Leave the centre attached for small excursions beyond the edge.
      // Reduce size by at most 20% before limiting translation.
      const room=Math.min((right-Math.abs(x))/rx,(top-Math.abs(y))/ry)
      const size=Math.min(natural,Math.max(natural*.8,room))
      screen.set(bound(x,right-rx*size),bound(y,top-ry*size),size)
      if(pinned)progress=0
      if(progress<1){
        // Blend from the frozen pose only on reacquisition. Normal tracking
        // goes straight through, without a second low-pass filter.
        progress=Math.min(1,progress+Math.min(dt,.045)/.42)
        const remaining=1-ease(progress)
        screen.lerp(held,remaining)
        rotation.slerp(heldRotation,remaining)
      }
    }
    // Also fit the last displayed pose if the viewport rotates mid-loss.
    if(lost || progress<1){
      screen.z=Math.min(screen.z,maxZoom)
      screen.x=bound(screen.x,right-rx*screen.z)
      screen.y=bound(screen.y,top-ry*screen.z)
    }
    centre.set(screen.x,screen.y,-focal).divideScalar(screen.z)

    // Preserve roll. At grazing angles turn the front just enough towards
    // the eye to keep the lettering readable and touch rays usable.
    eye.copy(centre).normalize().negate()
    normal.set(0,0,1).applyQuaternion(rotation)
    const angle=normal.angleTo(eye)
    const limit=Math.PI/3
    if(angle>limit){
      correction.setFromUnitVectors(normal,eye)
      correction.slerp(identity,limit/angle)
      rotation.premultiply(correction)
    }
    if(lost){
      held.copy(screen)
      heldRotation.copy(rotation)
    }
    pinned=lost
    ready=true
    centre.addScaledVector(normal.set(0,0,1).applyQuaternion(rotation),-centreHeight)
    out.compose(centre.multiplyScalar(scale.x),rotation,scale)
    light+=((lost?0:progress)-light)*(1-Math.exp(-dt/.14))
    return light
  }
  return {draw,clear(){
    ready=pinned=false
    progress=light=1
    held.set(0,0,0)
  }}
}
